import { randomUUID } from "crypto";
import { PoolClient } from "pg";
import { applyConfirmationAttempt } from "../domain/confirmation";
import { evaluateCoupon, findCoupon, Coupon, CouponCategory } from "../domain/coupon";
import { lineNetMinor, OrderTotals, priceLine, sumPayable, vatRatePercent } from "../domain/money";
import { assessPayment, deadlineFor } from "../domain/payment";
import { DraftLine, normalizeEmail, validateCustomer, validateDraft, validateStock } from "../domain/place-order";
import {
  asConfirmationStatus,
  asCurrency,
  asDeliveryCountry,
  asOrderStatus,
  asPaymentOutcome,
  asPaymentStatus,
  asProductCategory,
  Currency,
  DeliveryCountry,
  Order,
  OrderConfirmation,
  OrderLine,
  PaymentAttempt,
  PaymentOutcome,
} from "../domain/types";
import { HttpError } from "../http/errors";
import { pool } from "../db/pool";
import { defaultSender, EmailSender } from "../worker/email-sender";

type CustomerRow = {
  id: string;
  name: string;
  email: string;
  delivery_country: string;
  order_currency: string;
};

type ProductRow = {
  id: string;
  name: string;
  short_description: string;
  in_stock: number;
  allow_selling_when_out_of_stock: boolean;
  category: string | null;
};

type CouponRow = {
  code: string;
  expired: boolean;
  discount_percentage: number;
  category: CouponCategory;
};

type PriceRow = {
  product_id: string;
  currency: string;
  amount_minor: number;
};

export type OrderInput = {
  email: string;
  lines: DraftLine[];
  couponCode?: string;
};

type UnpricedLine = Omit<OrderLine, "lineNetMinor" | "discountMinor" | "taxMinor">;

type BuiltOrder = {
  customer: CustomerRow;
  currency: Currency;
  deliveryCountry: DeliveryCountry;
  rate: number;
  coupon: Coupon | null;
  lines: OrderLine[];
  totals: OrderTotals;
};

type OrderRow = {
  id: string;
  reference: string;
  email: string;
  customer_name: string;
  delivery_country: string;
  currency: string;
  order_status: string;
  payment_status: string;
  coupon_code: string | null;
  coupon_category: string | null;
  coupon_percentage: number | null;
  merchandise_minor: number;
  discount_minor: number;
  tax_minor: number;
  payable_minor: number;
  created_at: Date;
  paid_at: Date | null;
  expired_at: Date | null;
  refunded_at: Date | null;
};

type OrderListRow = {
  id: string;
  reference: string;
  email: string;
  created_at: Date;
  order_status: string;
  payment_status: string;
  payable_minor: number;
  currency: string;
};

type LineRow = {
  product_id: string;
  product_name: string;
  category: string | null;
  quantity: number;
  unit_price_minor: number;
  line_net_minor: number;
  discount_minor: number;
  tax_minor: number;
};

type AttemptRow = {
  outcome: string;
  attempted_at: Date;
};

type ConfirmationRow = {
  status: string;
  attempt_count: number;
  next_attempt_at: Date | null;
  body: string;
};

type DueConfirmation = {
  order_id: string;
  body: string;
  recipient_email: string;
};

function fail(status: number, code: string, message: string): never {
  throw new HttpError(status, code, message);
}

async function loadCustomer(client: PoolClient, email: string): Promise<CustomerRow | undefined> {
  const result = await client.query<CustomerRow>(
    `SELECT id, name, email, delivery_country, order_currency
     FROM customers WHERE lower(trim(email)) = $1`,
    [normalizeEmail(email)],
  );
  return result.rows[0];
}

async function loadCoupons(client: PoolClient, customerId: string): Promise<Coupon[]> {
  const result = await client.query<CouponRow>(
    `SELECT code, expired, discount_percentage, category FROM discount_coupons WHERE customer_id = $1`,
    [customerId],
  );

  return result.rows.map((row) => ({
    code: row.code,
    expired: row.expired,
    discountPercentage: row.discount_percentage,
    category: row.category,
  }));
}

function pricesByCurrency(productId: string, prices: PriceRow[]): Partial<Record<Currency, number>> {
  const result: Partial<Record<Currency, number>> = {};

  for (const price of prices) {
    if (price.product_id !== productId) continue;
    result[asCurrency(price.currency)] = price.amount_minor;
  }

  return result;
}

function presentProduct(product: ProductRow, prices: PriceRow[]) {
  return {
    id: product.id,
    name: product.name,
    shortDescription: product.short_description,
    category: asProductCategory(product.category),
    inStock: product.in_stock,
    allowSellingWhenOutOfStock: product.allow_selling_when_out_of_stock,
    prices: pricesByCurrency(product.id, prices),
  };
}

export async function listProducts() {
  const products = await pool.query<ProductRow>(
    `SELECT id, name, short_description, in_stock, allow_selling_when_out_of_stock, category
     FROM products ORDER BY name`,
  );
  const prices = await pool.query<PriceRow>(`SELECT product_id, currency, amount_minor FROM product_prices`);

  return products.rows.map((product) => presentProduct(product, prices.rows));
}

function presentCustomer(customer: CustomerRow, coupons: Coupon[]) {
  return {
    name: customer.name,
    email: customer.email,
    deliveryCountry: asDeliveryCountry(customer.delivery_country),
    orderCurrency: asCurrency(customer.order_currency),
    coupons,
  };
}

export async function lookupCustomer(email: string) {
  const client = await pool.connect();

  try {
    const customer = await loadCustomer(client, email);
    const problem = validateCustomer(customer);

    if (!customer || problem) {
      fail(404, "CUSTOMER_NOT_FOUND", problem?.message ?? "No customer uses that email. Check the address and try again.");
    }

    const coupons = await loadCoupons(client, customer.id);
    return presentCustomer(customer, coupons);
  } finally {
    client.release();
  }
}

function assertCustomer(customer: CustomerRow | undefined): asserts customer is CustomerRow {
  const problem = validateCustomer(customer);

  if (!customer || problem) {
    const status = problem?.code === "COUNTRY_NOT_SUPPORTED" ? 400 : 404;
    fail(status, problem?.code ?? "CUSTOMER_NOT_FOUND", problem?.message ?? "No customer uses that email.");
  }
}

function indexProducts(rows: ProductRow[]): Map<string, ProductRow> {
  const entries = rows.map((product) => [product.id, product] as const);

  return new Map(entries);
}

async function unitPrice(client: PoolClient, productId: string, currency: string): Promise<number> {
  const price = await client.query<{ amount_minor: number }>(
    `SELECT amount_minor FROM product_prices WHERE product_id = $1 AND currency = $2`,
    [productId, currency],
  );

  if (!price.rows[0]) {
    fail(400, "PRICE_MISSING", "That product has no price in this customer's currency. Remove it and choose another product.");
  }

  return price.rows[0].amount_minor;
}

async function priceRequestedLine(
  client: PoolClient,
  customer: CustomerRow,
  product: ProductRow,
  quantity: number,
): Promise<UnpricedLine> {
  const stockError = validateStock({
    quantity,
    inStock: product.in_stock,
    allowSellingWhenOutOfStock: product.allow_selling_when_out_of_stock,
  });

  if (stockError) fail(400, stockError.code, stockError.message);

  return {
    productId: product.id,
    productName: product.name,
    category: asProductCategory(product.category),
    quantity,
    unitPriceMinor: await unitPrice(client, product.id, customer.order_currency),
  };
}

function requestedProductIds(lines: DraftLine[]): string[] {
  const ids = lines.map((line) => line.productId);

  return ids;
}

async function priceRequestedLines(client: PoolClient, customer: CustomerRow, lines: DraftLine[]): Promise<UnpricedLine[]> {
  const products = await client.query<ProductRow>(`SELECT * FROM products WHERE id = ANY($1::text[])`, [
    requestedProductIds(lines),
  ]);
  const productById = indexProducts(products.rows);
  const priced: UnpricedLine[] = [];

  for (const line of lines) {
    const product = productById.get(line.productId);

    if (!product) {
      fail(400, "PRICE_MISSING", "A chosen product is not available. Return to the catalog and choose another.");
    }

    priced.push(await priceRequestedLine(client, customer, product, line.quantity));
  }

  return priced;
}

function resolveCoupon(coupons: Coupon[], couponCode: string | undefined, priced: UnpricedLine[]) {
  if (!couponCode || !couponCode.trim()) {
    return { coupon: null as Coupon | null, percentageFor: (_line: UnpricedLine) => 0 };
  }

  const found = findCoupon(coupons, couponCode);

  if (!found) {
    fail(400, "COUPON_NOT_FOUND", "That discount code is not on this customer. Check the code and try again.");
  }

  const decision = evaluateCoupon(found, priced);

  if (!decision.ok) fail(400, decision.code, decision.message);

  return { coupon: found, percentageFor: (line: UnpricedLine) => decision.percentageFor(line) };
}

function quoteLines(priced: UnpricedLine[], percentageFor: (line: UnpricedLine) => number, rate: number): OrderLine[] {
  const lines = priced.map((line) => {
    const net = lineNetMinor(line.unitPriceMinor, line.quantity);
    return { ...line, ...priceLine(net, percentageFor(line), rate) };
  });

  return lines;
}

async function buildOrder(client: PoolClient, input: OrderInput): Promise<BuiltOrder> {
  const draftError = validateDraft(input.lines);

  if (draftError) fail(400, draftError.code, draftError.message);

  const customer = await loadCustomer(client, input.email);
  assertCustomer(customer);
  const coupons = await loadCoupons(client, customer.id);
  const priced = await priceRequestedLines(client, customer, input.lines);
  const applied = resolveCoupon(coupons, input.couponCode, priced);
  const deliveryCountry = asDeliveryCountry(customer.delivery_country);
  const rate = vatRatePercent(deliveryCountry);
  const lines = quoteLines(priced, applied.percentageFor, rate);

  return {
    customer,
    currency: asCurrency(customer.order_currency),
    deliveryCountry,
    rate,
    coupon: applied.coupon,
    lines,
    totals: sumPayable(lines),
  };
}

function presentQuote(built: BuiltOrder) {
  return {
    currency: built.currency,
    deliveryCountry: built.deliveryCountry,
    vatRatePercent: built.rate,
    couponCode: built.coupon?.code ?? null,
    lines: built.lines,
    ...built.totals,
  };
}

export async function previewOrder(input: OrderInput) {
  const client = await pool.connect();

  try {
    return presentQuote(await buildOrder(client, input));
  } finally {
    client.release();
  }
}

async function nextReference(client: PoolClient): Promise<string> {
  const reference = await client.query<{ ref: string }>(`SELECT 'ORD-' || nextval('order_reference_seq') AS ref`);
  return reference.rows[0].ref;
}

async function insertOrder(client: PoolClient, built: BuiltOrder): Promise<string> {
  const inserted = await client.query<{ id: string }>(
    `INSERT INTO orders (
       id, reference, customer_id, customer_name, email, delivery_country, currency,
       order_status, payment_status, coupon_code, coupon_category, coupon_percentage,
       merchandise_minor, discount_minor, tax_minor, payable_minor
     ) VALUES ($14, $1,$2,$3,$4,$5,$6,'awaiting_payment','unpaid',$7,$8,$9,$10,$11,$12,$13)
     RETURNING id`,
    [
      await nextReference(client),
      built.customer.id,
      built.customer.name,
      built.customer.email,
      built.deliveryCountry,
      built.currency,
      built.coupon?.code ?? null,
      built.coupon?.category ?? null,
      built.coupon?.discountPercentage ?? null,
      built.totals.merchandiseMinor,
      built.totals.discountMinor,
      built.totals.taxMinor,
      built.totals.payableMinor,
      randomUUID(),
    ],
  );
  return inserted.rows[0].id;
}

async function insertLines(client: PoolClient, orderId: string, lines: OrderLine[]): Promise<void> {

  for (const line of lines) {
    await client.query(
      `INSERT INTO order_lines (
         order_id, product_id, product_name, category, quantity, unit_price_minor, line_net_minor, discount_minor, tax_minor
       ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9)`,
      [
        orderId,
        line.productId,
        line.productName,
        line.category,
        line.quantity,
        line.unitPriceMinor,
        line.lineNetMinor,
        line.discountMinor,
        line.taxMinor,
      ],
    );
  }

}

async function persistOrder(client: PoolClient, input: OrderInput): Promise<string> {
  const built = await buildOrder(client, input);
  const id = await insertOrder(client, built);
  await insertLines(client, id, built.lines);
  return id;
}

export async function placeOrder(input: OrderInput) {
  const client = await pool.connect();

  try {
    await client.query("BEGIN");
    const id = await persistOrder(client, input);
    await client.query("COMMIT");
    return getOrder(id);
  } catch (error) {
    await client.query("ROLLBACK");
    throw error;
  } finally {
    client.release();
  }
}

async function loadOrderRow(client: PoolClient, id: string): Promise<OrderRow> {
  const order = await client.query<OrderRow>(`SELECT * FROM orders WHERE id = $1`, [id]);

  if (!order.rows[0]) fail(404, "ORDER_NOT_FOUND", "That order was not found. Return to the order list.");

  return order.rows[0];
}

function presentLine(line: LineRow): OrderLine {
  return {
    productId: line.product_id,
    productName: line.product_name,
    category: asProductCategory(line.category),
    quantity: line.quantity,
    unitPriceMinor: line.unit_price_minor,
    lineNetMinor: line.line_net_minor,
    discountMinor: line.discount_minor,
    taxMinor: line.tax_minor,
  };
}

function presentAttempt(attempt: AttemptRow): PaymentAttempt {
  return {
    outcome: asPaymentOutcome(attempt.outcome),
    attemptedAt: attempt.attempted_at.toISOString(),
  };
}

function presentConfirmation(row: ConfirmationRow | undefined): OrderConfirmation | null {
  if (!row) return null;

  return {
    status: asConfirmationStatus(row.status),
    attemptCount: row.attempt_count,
    nextAttemptAt: row.next_attempt_at?.toISOString() ?? null,
    body: row.body,
  };
}

function orderTimestamps(row: OrderRow) {
  return {
    createdAt: row.created_at.toISOString(),
    deadline: deadlineFor(row.created_at).toISOString(),
    paidAt: row.paid_at?.toISOString() ?? null,
    expiredAt: row.expired_at?.toISOString() ?? null,
    refundedAt: row.refunded_at?.toISOString() ?? null,
  };
}

function presentOrder(row: OrderRow, lines: OrderLine[], paymentAttempts: PaymentAttempt[], confirmation: OrderConfirmation | null): Order {
  const deliveryCountry = asDeliveryCountry(row.delivery_country);

  return {
    id: row.id,
    reference: row.reference,
    email: row.email,
    customerName: row.customer_name,
    deliveryCountry,
    currency: asCurrency(row.currency),
    orderStatus: asOrderStatus(row.order_status),
    paymentStatus: asPaymentStatus(row.payment_status),
    couponCode: row.coupon_code,
    couponCategory: asProductCategory(row.coupon_category),
    couponPercentage: row.coupon_percentage,
    merchandiseMinor: row.merchandise_minor,
    discountMinor: row.discount_minor,
    taxMinor: row.tax_minor,
    payableMinor: row.payable_minor,
    ...orderTimestamps(row),
    vatRatePercent: vatRatePercent(deliveryCountry),
    lines,
    paymentAttempts,
    confirmation,
  };
}

async function loadLines(client: PoolClient, id: string): Promise<OrderLine[]> {
  const lines = await client.query<LineRow>(
    `SELECT product_id, product_name, category, quantity, unit_price_minor, line_net_minor, discount_minor, tax_minor
     FROM order_lines WHERE order_id = $1 ORDER BY id`,
    [id],
  );

  return lines.rows.map(presentLine);
}

async function loadAttempts(client: PoolClient, id: string): Promise<PaymentAttempt[]> {
  const attempts = await client.query<AttemptRow>(
    `SELECT outcome, attempted_at FROM payment_attempts WHERE order_id = $1 ORDER BY id`,
    [id],
  );

  return attempts.rows.map(presentAttempt);
}

async function loadConfirmation(client: PoolClient, id: string): Promise<OrderConfirmation | null> {
  const confirmation = await client.query<ConfirmationRow>(
    `SELECT status, attempt_count, next_attempt_at, body FROM confirmations WHERE order_id = $1`,
    [id],
  );
  return presentConfirmation(confirmation.rows[0]);
}

async function readOrder(client: PoolClient, id: string): Promise<Order> {
  const row = await loadOrderRow(client, id);
  const lines = await loadLines(client, id);
  const paymentAttempts = await loadAttempts(client, id);
  const confirmation = await loadConfirmation(client, id);
  return presentOrder(row, lines, paymentAttempts, confirmation);
}

export async function getOrder(id: string) {
  const client = await pool.connect();

  try {
    return await readOrder(client, id);
  } finally {
    client.release();
  }
}

export async function listOrders() {
  const result = await pool.query<OrderListRow>(
    `SELECT id, reference, email, created_at, order_status, payment_status, payable_minor, currency
     FROM orders ORDER BY created_at DESC`,
  );

  return result.rows.map((row) => ({
    id: row.id,
    reference: row.reference,
    email: row.email,
    createdAt: row.created_at.toISOString(),
    orderStatus: asOrderStatus(row.order_status),
    paymentStatus: asPaymentStatus(row.payment_status),
    payableMinor: row.payable_minor,
    currency: asCurrency(row.currency),
  }));
}

function confirmationBody(order: Order): string {
  const lines = order.lines
    .map(
      (line) =>
        `${line.productName} x${line.quantity} at ${line.unitPriceMinor} ${order.currency}; discount ${line.discountMinor}; tax ${line.taxMinor}`,
    )
    .join("\n");

  return [
    `Order ${order.reference}`,
    order.customerName,
    order.email,
    order.deliveryCountry,
    order.currency,
    lines,
    `Discount ${order.discountMinor}`,
    `Tax ${order.taxMinor}`,
    `Total ${order.payableMinor}`,
  ].join("\n");
}

async function lockOrder(client: PoolClient, id: string): Promise<OrderRow> {
  const locked = await client.query<OrderRow>(`SELECT * FROM orders WHERE id = $1 FOR UPDATE`, [id]);

  if (!locked.rows[0]) fail(404, "ORDER_NOT_FOUND", "That order was not found. Return to the order list.");

  return locked.rows[0];
}

async function recordFailedPayment(client: PoolClient, id: string, asOf: Date): Promise<void> {
  await client.query(`UPDATE orders SET payment_status = 'failed' WHERE id = $1`, [id]);
  await client.query(`INSERT INTO payment_attempts (order_id, outcome, attempted_at) VALUES ($1, 'failure', $2)`, [id, asOf]);
}

async function recordPaidOrder(client: PoolClient, id: string, asOf: Date): Promise<void> {
  await client.query(`UPDATE orders SET order_status = 'paid', payment_status = 'paid', paid_at = $2 WHERE id = $1`, [id, asOf]);
  await client.query(`INSERT INTO payment_attempts (order_id, outcome, attempted_at) VALUES ($1, 'success', $2)`, [id, asOf]);
  const current = await readOrder(client, id);
  await client.query(
    `INSERT INTO confirmations (order_id, status, attempt_count, next_attempt_at, recipient_email, body)
     VALUES ($1, 'waiting', 0, $2, $3, $4)`,
    [id, asOf, current.email, confirmationBody(current)],
  );
}

async function writePayment(client: PoolClient, id: string, asOf: Date, outcome: PaymentOutcome): Promise<void> {
  if (outcome === "failure") {
    await recordFailedPayment(client, id, asOf);
    return;
  }

  await recordPaidOrder(client, id, asOf);
}

export async function payOrder(id: string, outcome: PaymentOutcome, asOf = new Date()) {
  const client = await pool.connect();

  try {
    await client.query("BEGIN");
    const order = await lockOrder(client, id);
    const assessment = assessPayment({
      orderStatus: asOrderStatus(order.order_status),
      createdAt: order.created_at,
      asOf,
      outcome,
    });

    if (!assessment.allowed) {
      await client.query("ROLLBACK");
      fail(409, assessment.code, assessment.message);
    }

    await writePayment(client, id, asOf, outcome);
    await client.query("COMMIT");
    return getOrder(id);
  } catch (error) {
    await client.query("ROLLBACK").catch(() => undefined);
    throw error;
  } finally {
    client.release();
  }
}

export async function expireUnpaid(asOf: Date): Promise<number> {
  const result = await pool.query(
    `WITH due AS (
       SELECT id FROM orders
       WHERE order_status = 'awaiting_payment'
         AND created_at + interval '10 minutes' <= $1
       FOR UPDATE SKIP LOCKED
     )
     UPDATE orders AS o
     SET order_status = 'expired',
         payment_status = 'expired',
         expired_at = o.created_at + interval '10 minutes'
     FROM due
     WHERE o.id = due.id`,
    [asOf],
  );
  return result.rowCount ?? 0;
}

async function rejectRefund(id: string): Promise<never> {
  const existing = await pool.query(`SELECT id FROM orders WHERE id = $1`, [id]);

  if (!existing.rowCount) {
    fail(404, "ORDER_NOT_FOUND", "That order was not found. Return to the order list.");
  }

  fail(409, "REFUND_NOT_ALLOWED", "Only a paid order can be refunded, and only once. Return to the order list.");
}

export async function refundOrder(id: string, asOf = new Date()) {
  const result = await pool.query(
    `UPDATE orders
     SET order_status = 'refunded', payment_status = 'refunded', refunded_at = $2
     WHERE id = $1 AND order_status = 'paid' AND payment_status = 'paid'`,
    [id, asOf],
  );

  if (!result.rowCount) {
    await rejectRefund(id);
  }

  return getOrder(id);
}

async function recordConfirmation(
  client: PoolClient,
  id: string,
  asOf: Date,
  mode: "automatic" | "automatic-failure" | "simulated-success" | "simulated-failure",
) {
  const current = await client.query<{ status: string; attempt_count: number }>(
    `SELECT status, attempt_count FROM confirmations WHERE order_id = $1 FOR UPDATE`,
    [id],
  );

  if (!current.rows[0] || current.rows[0].status !== "waiting") {
    fail(409, "CONFIRMATION_NOT_WAITING", "Delivery can only be simulated while the confirmation is waiting.");
  }

  const next = applyConfirmationAttempt({
    status: asConfirmationStatus(current.rows[0].status),
    attemptCount: current.rows[0].attempt_count,
    asOf,
    mode,
  });
  await client.query(
    `UPDATE confirmations SET status = $2, attempt_count = $3, next_attempt_at = $4 WHERE order_id = $1`,
    [id, next.status, next.attemptCount, next.nextAttemptAt],
  );
  await client.query(
    `INSERT INTO confirmation_attempts (order_id, attempt_number, outcome, source, created_at)
     VALUES ($1,$2,$3,$4,$5)`,
    [id, next.attemptCount, next.outcome, next.source, asOf],
  );
}

export async function simulateConfirmation(id: string, outcome: PaymentOutcome, asOf = new Date()) {
  const client = await pool.connect();

  try {
    await client.query("BEGIN");
    await recordConfirmation(client, id, asOf, outcome === "success" ? "simulated-success" : "simulated-failure");
    await client.query("COMMIT");
    return getOrder(id);
  } catch (error) {
    await client.query("ROLLBACK").catch(() => undefined);
    throw error;
  } finally {
    client.release();
  }
}

async function deliverOne(client: PoolClient, row: DueConfirmation, asOf: Date, sender: EmailSender): Promise<void> {
  let mode: "automatic" | "automatic-failure" = "automatic";

  try {
    await sender.send({ to: row.recipient_email, body: row.body });
  } catch {
    mode = "automatic-failure";
  }

  await recordConfirmation(client, row.order_id, asOf, mode);
}

export async function deliverDueConfirmations(asOf: Date, sender: EmailSender = defaultSender): Promise<number> {
  const client = await pool.connect();
  let delivered = 0;

  try {
    await client.query("BEGIN");
    const due = await client.query<DueConfirmation>(
      `SELECT order_id, body, recipient_email FROM confirmations
       WHERE status = 'waiting' AND next_attempt_at <= $1
       FOR UPDATE SKIP LOCKED`,
      [asOf],
    );

    for (const row of due.rows) {
      await deliverOne(client, row, asOf, sender);
      delivered += 1;
    }

    await client.query("COMMIT");
    return delivered;
  } catch (error) {
    await client.query("ROLLBACK").catch(() => undefined);
    throw error;
  } finally {
    client.release();
  }
}
