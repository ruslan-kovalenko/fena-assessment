import { Inject, Injectable } from "@nestjs/common";
import { Pool, PoolClient } from "pg";
import { Order, OrderStatus } from "../domain/types";
import { asOrderStatus } from "../domain/types";
import { PG_POOL } from "../database/database.provider";
import { fail } from "../http/http-error";
import { readOrder } from "../orders/read-order";

export type LockedOrder = {
  id: string;
  orderStatus: OrderStatus;
  createdAt: Date;
  payableMinor: number;
};

export interface PaymentTx {
  lock(id: string): Promise<LockedOrder>;
  recordFailure(id: string, asOf: Date): Promise<void>;
  recordSuccess(id: string, asOf: Date): Promise<void>;
  insertConfirmation(id: string, asOf: Date, email: string, body: string): Promise<void>;
  read(id: string): Promise<Order>;
}

@Injectable()
export class PaymentsRepository {
  constructor(@Inject(PG_POOL) private readonly pool: Pool) {}

  async transaction<T>(work: (tx: PaymentTx) => Promise<T>): Promise<T> {
    const client = await this.pool.connect();

    try {
      await client.query("BEGIN");
      const result = await work(new PaymentConnection(client));
      await client.query("COMMIT");
      return result;
    } catch (error) {
      await client.query("ROLLBACK").catch(() => undefined);
      throw error;
    } finally {
      client.release();
    }
  }

  async refundPaid(id: string, asOf: Date): Promise<boolean> {
    const result = await this.pool.query(
      `UPDATE orders
       SET order_status = 'refunded', payment_status = 'refunded', refunded_at = $2
       WHERE id = $1 AND order_status = 'paid' AND payment_status = 'paid'`,
      [id, asOf],
    );
    return (result.rowCount ?? 0) > 0;
  }

  async exists(id: string): Promise<boolean> {
    const existing = await this.pool.query(`SELECT id FROM orders WHERE id = $1`, [id]);
    return (existing.rowCount ?? 0) > 0;
  }
}

class PaymentConnection implements PaymentTx {
  constructor(private readonly client: PoolClient) {}

  async lock(id: string): Promise<LockedOrder> {
    const locked = await this.client.query<{
      id: string;
      order_status: string;
      created_at: Date;
      payable_minor: number;
    }>(`SELECT id, order_status, created_at, payable_minor FROM orders WHERE id = $1 FOR UPDATE`, [id]);
    const row = locked.rows[0];

    if (!row) fail(404, "ORDER_NOT_FOUND", "That order was not found. Return to the order list.");

    return {
      id: row.id,
      orderStatus: asOrderStatus(row.order_status),
      createdAt: row.created_at,
      payableMinor: row.payable_minor,
    };
  }

  async recordFailure(id: string, asOf: Date): Promise<void> {
    await this.client.query(`UPDATE orders SET payment_status = 'failed' WHERE id = $1`, [id]);
    await this.client.query(`INSERT INTO payment_attempts (order_id, outcome, attempted_at) VALUES ($1, 'failure', $2)`, [id, asOf]);
  }

  async recordSuccess(id: string, asOf: Date): Promise<void> {
    await this.client.query(`UPDATE orders SET order_status = 'paid', payment_status = 'paid', paid_at = $2 WHERE id = $1`, [id, asOf]);
    await this.client.query(`INSERT INTO payment_attempts (order_id, outcome, attempted_at) VALUES ($1, 'success', $2)`, [id, asOf]);
  }

  async insertConfirmation(id: string, asOf: Date, email: string, body: string): Promise<void> {
    await this.client.query(
      `INSERT INTO confirmations (order_id, status, attempt_count, next_attempt_at, recipient_email, body)
       VALUES ($1, 'waiting', 0, $2, $3, $4)`,
      [id, asOf, email, body],
    );
  }

  read(id: string): Promise<Order> {
    return readOrder(this.client, id);
  }
}
