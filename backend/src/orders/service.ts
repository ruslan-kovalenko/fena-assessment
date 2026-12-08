import { randomUUID } from "crypto";
import { PoolClient } from "pg";
import { applyConfirmationAttempt } from "../domain/confirmation";
import { evaluateCoupon, findCoupon, Coupon } from "../domain/coupon";
import { deadlineFor } from "../domain/payment";
import { lineNetMinor, priceLine, sumPayable, vatRatePercent } from "../domain/money";
import { normalizeEmail, validateCustomer, validateDraft, validateStock } from "../domain/place-order";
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

export type OrderInput = {
  email: string;
  lines: { productId: string; quantity: number }[];
  couponCode?: string;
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
  const result = await client.query<{ code: string; expired: boolean; discount_percentage: number; category: Coupon["category"] }>(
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

export async function listProducts() {
  const products = await pool.query<ProductRow>(
    `SELECT id, name, short_description, in_stock, allow_selling_when_out_of_stock, category
     FROM products ORDER BY name`,
  );
  const prices = await pool.query<{ product_id: string; currency: string; amount_minor: number }>(
    `SELECT product_id, currency, amount_minor FROM product_prices`,
  );
  return products.rows.map((product) => ({
    id: product.id,
    name: product.name,
    shortDescription: product.short_description,
    category: product.category,
    inStock: product.in_stock,
    allowSellingWhenOutOfStock: product.allow_selling_when_out_of_stock,
    prices: Object.fromEntries(
      prices.rows.filter((price) => price.product_id === product.id).map((price) => [price.currency, price.amount_minor]),
    ),
  }));
}

export async function lookupCustomer(email: string) {
  const client = await pool.connect();
  try {
    const customer = await loadCustomer(client, email);
    const problem = validateCustomer(customer);
    if (!customer || problem) fail(404, "CUSTOMER_NOT_FOUND", problem?.message ?? "No customer uses that email. Check the address and try again.");
    const coupons = await loadCoupons(client, customer.id);
    return {
      name: customer.name,
      email: customer.email,
      deliveryCountry: customer.delivery_country,
      orderCurrency: customer.order_currency,
      coupons: coupons.map((coupon) => ({
        code: coupon.code,
        expired: coupon.expired,
        discountPercentage: coupon.discountPercentage,
        category: coupon.category,
      })),
    };
  } finally {
    client.release();
  }
}

type BuiltOrder = {
  customer: CustomerRow;
  currency: string;
  deliveryCountry: string;
  rate: number;
  coupon: Coupon | null;
  lines: {
    productId: string;
    productName: string;
    category: string | null;
    quantity: number;
    unitPriceMinor: number;
    lineNetMinor: number;
    discountMinor: number;
    taxMinor: number;
  }[];
  totals: ReturnType<typeof sumPayable>;
};

async function buildOrder(client: PoolClient, input: OrderInput): Promise<BuiltOrder> {
  const draftError = validateDraft(input.lines);
  if (draftError) fail(400, draftError.code, draftError.message);
  const customer = await loadCustomer(client, input.email);
  const customerError = validateCustomer(customer);
  if (!customer || customerError) {
    const status = customerError?.code === "COUNTRY_NOT_SUPPORTED" ? 400 : 404;
    fail(status, customerError?.code ?? "CUSTOMER_NOT_FOUND", customerError?.message ?? "No customer uses that email.");
  }
  const coupons = await loadCoupons(client, customer.id);
  const products = await client.query<ProductRow>(`SELECT * FROM products WHERE id = ANY($1::text[])`, [
    input.lines.map((line) => line.productId),
  ]);
  const productById = new Map(products.rows.map((product) => [product.id, product]));
  const priced: BuiltOrder["lines"] = [];
  for (const line of input.lines) {
    const product = productById.get(line.productId);
    if (!product) fail(400, "PRICE_MISSING", "A chosen product is not available. Return to the catalog and choose another.");
    const stockError = validateStock({
      quantity: line.quantity,
      inStock: product.in_stock,
      allowSellingWhenOutOfStock: product.allow_selling_when_out_of_stock,
    });
    if (stockError) fail(400, stockError.code, stockError.message);
    const price = await client.query<{ amount_minor: number }>(
      `SELECT amount_minor FROM product_prices WHERE product_id = $1 AND currency = $2`,
      [product.id, customer.order_currency],
    );
    if (!price.rows[0]) {
      fail(400, "PRICE_MISSING", "That product has no price in this customer's currency. Remove it and choose another product.");
    }
    priced.push({
      productId: product.id,
      productName: product.name,
      category: product.category,
      quantity: line.quantity,
      unitPriceMinor: price.rows[0].amount_minor,
      lineNetMinor: 0,
      discountMinor: 0,
      taxMinor: 0,
    });
  }
  let coupon: Coupon | null = null;
  let percentageFor = (_line: { category: string | null }) => 0;
  if (input.couponCode && input.couponCode.trim()) {
    const found = findCoupon(coupons, input.couponCode);
    if (!found) fail(400, "COUPON_NOT_FOUND", "That discount code is not on this customer. Check the code and try again.");
    const decision = evaluateCoupon(found, priced.map((line) => ({ category: line.category as Coupon["category"] })));
    if (!decision.ok) fail(400, decision.code, decision.message);
    coupon = found;
    percentageFor = (line) => decision.percentageFor({ category: line.category as Coupon["category"] });
  }
  const rate = vatRatePercent(customer.delivery_country);
  const lines = priced.map((line) => {
    const net = lineNetMinor(line.unitPriceMinor, line.quantity);
    const pricedLine = priceLine(net, percentageFor(line), rate);
    return { ...line, ...pricedLine };
  });
  return {
    customer,
    currency: customer.order_currency,
    deliveryCountry: customer.delivery_country,
    rate,
    coupon,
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

export async function placeOrder(input: OrderInput) {
  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    const built = await buildOrder(client, input);
    const reference = await client.query<{ ref: string }>(`SELECT 'ORD-' || nextval('order_reference_seq') AS ref`);
    const inserted = await client.query<{ id: string }>(
      `INSERT INTO orders (
         id, reference, customer_id, customer_name, email, delivery_country, currency,
         order_status, payment_status, coupon_code, coupon_category, coupon_percentage,
         merchandise_minor, discount_minor, tax_minor, payable_minor
       ) VALUES ($14, $1,$2,$3,$4,$5,$6,'awaiting_payment','unpaid',$7,$8,$9,$10,$11,$12,$13)
       RETURNING id`,
      [
        reference.rows[0].ref,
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
    for (const line of built.lines) {
      await client.query(
        `INSERT INTO order_lines (
           order_id, product_id, product_name, category, quantity, unit_price_minor, line_net_minor, discount_minor, tax_minor
         ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9)`,
        [inserted.rows[0].id, line.productId, line.productName, line.category, line.quantity, line.unitPriceMinor, line.lineNetMinor, line.discountMinor, line.taxMinor],
      );
    }
    await client.query("COMMIT");
    return getOrder(inserted.rows[0].id);
  } catch (error) {
    await client.query("ROLLBACK");
    throw error;
  } finally {
    client.release();
  }
}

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

async function readOrder(client: PoolClient, id: string) {
  const order = await client.query<OrderRow>(`SELECT * FROM orders WHERE id = $1`, [id]);
  if (!order.rows[0]) fail(404, "ORDER_NOT_FOUND", "That order was not found. Return to the order list.");
  const lines = await client.query(
    `SELECT product_id, product_name, category, quantity, unit_price_minor, line_net_minor, discount_minor, tax_minor
     FROM order_lines WHERE order_id = $1 ORDER BY id`,
    [id],
  );
  const attempts = await client.query(
    `SELECT outcome, attempted_at FROM payment_attempts WHERE order_id = $1 ORDER BY id`,
    [id],
  );
  const confirmation = await client.query(
    `SELECT status, attempt_count, next_attempt_at, body FROM confirmations WHERE order_id = $1`,
    [id],
  );
  const row = order.rows[0];
  return {
    id: row.id,
    reference: row.reference,
    email: row.email,
    customerName: row.customer_name,
    deliveryCountry: row.delivery_country,
    currency: row.currency,
    orderStatus: row.order_status,
    paymentStatus: row.payment_status,
    couponCode: row.coupon_code,
    couponCategory: row.coupon_category,
    couponPercentage: row.coupon_percentage,
    merchandiseMinor: row.merchandise_minor,
    discountMinor: row.discount_minor,
    taxMinor: row.tax_minor,
    payableMinor: row.payable_minor,
    createdAt: row.created_at.toISOString(),
    deadline: deadlineFor(row.created_at).toISOString(),
    paidAt: row.paid_at?.toISOString() ?? null,
    expiredAt: row.expired_at?.toISOString() ?? null,
    refundedAt: row.refunded_at?.toISOString() ?? null,
    vatRatePercent: row.delivery_country === "GB" || row.delivery_country === "IE" ? vatRatePercent(row.delivery_country) : null,
    lines: lines.rows.map((line) => ({
      productId: line.product_id,
      productName: line.product_name,
      category: line.category,
      quantity: line.quantity,
      unitPriceMinor: line.unit_price_minor,
      lineNetMinor: line.line_net_minor,
      discountMinor: line.discount_minor,
      taxMinor: line.tax_minor,
    })),
    paymentAttempts: attempts.rows.map((attempt) => ({
      outcome: attempt.outcome,
      attemptedAt: attempt.attempted_at.toISOString(),
    })),
    confirmation: confirmation.rows[0]
      ? {
          status: confirmation.rows[0].status,
          attemptCount: confirmation.rows[0].attempt_count,
          nextAttemptAt: confirmation.rows[0].next_attempt_at?.toISOString() ?? null,
          body: confirmation.rows[0].body,
        }
      : null,
  };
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
  const result = await pool.query<OrderRow>(
    `SELECT id, reference, email, created_at, order_status, payment_status, payable_minor, currency
     FROM orders ORDER BY created_at DESC`,
  );
  return result.rows.map((row) => ({
    id: row.id,
    reference: row.reference,
    email: row.email,
    createdAt: row.created_at.toISOString(),
    orderStatus: row.order_status,
    paymentStatus: row.payment_status,
    payableMinor: row.payable_minor,
    currency: row.currency,
  }));
}

function confirmationBody(order: Awaited<ReturnType<typeof readOrder>>): string {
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

export async function payOrder(id: string, outcome: "success" | "failure", asOf = new Date()) {
  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    const locked = await client.query<OrderRow>(`SELECT * FROM orders WHERE id = $1 FOR UPDATE`, [id]);
    if (!locked.rows[0]) fail(404, "ORDER_NOT_FOUND", "That order was not found. Return to the order list.");
    const order = locked.rows[0];
    const deadline = deadlineFor(order.created_at);
    if (order.order_status !== "awaiting_payment") {
      await client.query("ROLLBACK");
      fail(409, "PAYMENT_NOT_ALLOWED", "This order cannot take a payment. Return to the order list.");
    }
    if (asOf.getTime() >= deadline.getTime()) {
      await client.query("ROLLBACK");
      fail(409, "PAYMENT_WINDOW_CLOSED", "The 10-minute payment window has closed. Place a new order.");
    }
    if (outcome === "failure") {
      await client.query(`UPDATE orders SET payment_status = 'failed' WHERE id = $1`, [id]);
      await client.query(`INSERT INTO payment_attempts (order_id, outcome, attempted_at) VALUES ($1, 'failure', $2)`, [id, asOf]);
    } else {
      await client.query(`UPDATE orders SET order_status = 'paid', payment_status = 'paid', paid_at = $2 WHERE id = $1`, [id, asOf]);
      await client.query(`INSERT INTO payment_attempts (order_id, outcome, attempted_at) VALUES ($1, 'success', $2)`, [id, asOf]);
      const current = await readOrder(client, id);
      await client.query(
        `INSERT INTO confirmations (order_id, status, attempt_count, next_attempt_at, recipient_email, body)
         VALUES ($1, 'waiting', 0, $2, $3, $4)`,
        [id, asOf, current.email, confirmationBody(current)],
      );
    }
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

export async function refundOrder(id: string, asOf = new Date()) {
  const result = await pool.query(
    `UPDATE orders
     SET order_status = 'refunded', payment_status = 'refunded', refunded_at = $2
     WHERE id = $1 AND order_status = 'paid' AND payment_status = 'paid'`,
    [id, asOf],
  );
  if (!result.rowCount) {
    const existing = await pool.query(`SELECT id FROM orders WHERE id = $1`, [id]);
    if (!existing.rowCount) fail(404, "ORDER_NOT_FOUND", "That order was not found. Return to the order list.");
    fail(409, "REFUND_NOT_ALLOWED", "Only a paid order can be refunded, and only once. Return to the order list.");
  }
  return getOrder(id);
}

async function recordConfirmation(
  client: PoolClient,
  id: string,
  asOf: Date,
  mode: "automatic" | "automatic-failure" | "simulated-success" | "simulated-failure",
) {
  const current = await client.query<{ status: "waiting" | "delivered" | "undelivered"; attempt_count: number }>(
    `SELECT status, attempt_count FROM confirmations WHERE order_id = $1 FOR UPDATE`,
    [id],
  );
  if (!current.rows[0] || current.rows[0].status !== "waiting") {
    fail(409, "CONFIRMATION_NOT_WAITING", "Delivery can only be simulated while the confirmation is waiting.");
  }
  const next = applyConfirmationAttempt({
    status: current.rows[0].status,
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

export async function simulateConfirmation(id: string, outcome: "success" | "failure", asOf = new Date()) {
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

export async function deliverDueConfirmations(asOf: Date, sender: EmailSender = defaultSender): Promise<number> {
  const client = await pool.connect();
  let delivered = 0;
  try {
    await client.query("BEGIN");
    const due = await client.query<{ order_id: string; body: string; recipient_email: string }>(
      `SELECT order_id, body, recipient_email FROM confirmations
       WHERE status = 'waiting' AND next_attempt_at <= $1
       FOR UPDATE SKIP LOCKED`,
      [asOf],
    );
    for (const row of due.rows) {
      let mode: "automatic" | "automatic-failure" = "automatic";
      try {
        await sender.send({ to: row.recipient_email, body: row.body });
      } catch {
        mode = "automatic-failure";
      }
      await recordConfirmation(client, row.order_id, asOf, mode);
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
