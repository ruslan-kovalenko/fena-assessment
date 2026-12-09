import { Inject, Injectable } from "@nestjs/common";
import { Pool } from "pg";
import { PG_POOL } from "../database/database.provider";

export type AwaitingOrder = { id: string; createdAt: Date };

@Injectable()
export class ExpirationRepository {
  constructor(@Inject(PG_POOL) private readonly pool: Pool) {}

  async listAwaiting(): Promise<AwaitingOrder[]> {
    const result = await this.pool.query<{ id: string; created_at: Date }>(
      `SELECT id, created_at FROM orders WHERE order_status = 'awaiting_payment'`,
    );

    return result.rows.map((row) => ({ id: row.id, createdAt: row.created_at }));
  }

  async markExpired(id: string, expiredAt: Date): Promise<void> {
    await this.pool.query(
      `UPDATE orders
       SET order_status = 'expired', payment_status = 'expired', expired_at = $2
       WHERE id = $1 AND order_status = 'awaiting_payment'`,
      [id, expiredAt],
    );
  }
}
