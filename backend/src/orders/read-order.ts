import { PoolClient } from "pg";
import { deadlineFor } from "../domain/payment";
import { vatRatePercent } from "../domain/money";
import {
  asConfirmationStatus,
  asCurrency,
  asDeliveryCountry,
  asOrderStatus,
  asPaymentOutcome,
  asPaymentStatus,
  asProductCategory,
  Order,
  OrderConfirmation,
  OrderLine,
  PaymentAttempt,
} from "../domain/types";
import { fail } from "../http/http-error";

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

type AttemptRow = { outcome: string; attempted_at: Date };

type ConfirmationRow = {
  status: string;
  attempt_count: number;
  next_attempt_at: Date | null;
  body: string;
};

export async function readOrder(client: PoolClient, id: string): Promise<Order> {
  const row = await loadOrderRow(client, id);
  const lines = await loadLines(client, id);
  const paymentAttempts = await loadAttempts(client, id);
  const confirmation = await loadConfirmation(client, id);
  return presentOrder(row, lines, paymentAttempts, confirmation);
}

async function loadOrderRow(client: PoolClient, id: string): Promise<OrderRow> {
  const order = await client.query<OrderRow>(`SELECT * FROM orders WHERE id = $1`, [id]);

  if (!order.rows[0]) fail(404, "ORDER_NOT_FOUND", "That order was not found. Return to the order list.");

  return order.rows[0];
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
  return attempts.rows.map((attempt) => ({
    outcome: asPaymentOutcome(attempt.outcome),
    attemptedAt: attempt.attempted_at.toISOString(),
  }));
}

async function loadConfirmation(client: PoolClient, id: string): Promise<OrderConfirmation | null> {
  const confirmation = await client.query<ConfirmationRow>(
    `SELECT status, attempt_count, next_attempt_at, body FROM confirmations WHERE order_id = $1`,
    [id],
  );
  const row = confirmation.rows[0];

  if (!row) return null;

  return {
    status: asConfirmationStatus(row.status),
    attemptCount: row.attempt_count,
    nextAttemptAt: row.next_attempt_at?.toISOString() ?? null,
    body: row.body,
  };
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
    ...orderMoments(row),
    vatRatePercent: vatRatePercent(deliveryCountry),
    lines,
    paymentAttempts,
    confirmation,
  };
}

function orderMoments(row: OrderRow) {
  return {
    createdAt: row.created_at.toISOString(),
    deadline: deadlineFor(row.created_at).toISOString(),
    paidAt: row.paid_at?.toISOString() ?? null,
    expiredAt: row.expired_at?.toISOString() ?? null,
    refundedAt: row.refunded_at?.toISOString() ?? null,
  };
}
