import { randomUUID } from "crypto";
import { Inject, Injectable } from "@nestjs/common";
import { Pool } from "pg";
import { asCurrency, asOrderStatus, asPaymentStatus, Currency, Order, OrderStatus, PaymentStatus } from "../domain/types";
import { PG_POOL } from "../database/database.provider";
import { readOrder } from "./read-order";
import { BuiltOrder } from "./quote";

export type OrderListItem = {
  id: string;
  reference: string;
  email: string;
  createdAt: string;
  orderStatus: OrderStatus;
  paymentStatus: PaymentStatus;
  payableMinor: number;
  currency: Currency;
};

@Injectable()
export class OrdersRepository {
  constructor(@Inject(PG_POOL) private readonly pool: Pool) {}

  async save(built: BuiltOrder): Promise<string> {
    const client = await this.pool.connect();

    try {
      await client.query("BEGIN");
      const id = await insertOrder(client, built);
      await insertLines(client, id, built.lines);
      await client.query("COMMIT");
      return id;
    } catch (error) {
      await client.query("ROLLBACK");
      throw error;
    } finally {
      client.release();
    }
  }

  async findById(id: string): Promise<Order> {
    const client = await this.pool.connect();

    try {
      return await readOrder(client, id);
    } finally {
      client.release();
    }
  }

  async list(): Promise<OrderListItem[]> {
    const result = await this.pool.query<{
      id: string;
      reference: string;
      email: string;
      created_at: Date;
      order_status: string;
      payment_status: string;
      payable_minor: number;
      currency: string;
    }>(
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
}

async function insertOrder(client: import("pg").PoolClient, built: BuiltOrder): Promise<string> {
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
      built.customerId,
      built.customerName,
      built.email,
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

async function insertLines(client: import("pg").PoolClient, orderId: string, lines: BuiltOrder["lines"]): Promise<void> {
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
