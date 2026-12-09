import { Inject, Injectable } from "@nestjs/common";
import { Pool, PoolClient } from "pg";
import { applyConfirmationAttempt, AttemptResult, ConfirmationAttempt } from "../domain/confirmation";
import { asConfirmationStatus } from "../domain/types";
import { PG_POOL } from "../database/database.provider";
import { fail } from "../http/http-error";

export type DueConfirmation = {
  orderId: string;
  body: string;
  recipientEmail: string;
  attemptCount: number;
};

@Injectable()
export class NotificationsRepository {
  constructor(@Inject(PG_POOL) private readonly pool: Pool) {}

  async simulate(id: string, asOf: Date, mode: ConfirmationAttempt["mode"]): Promise<void> {
    const client = await this.pool.connect();

    try {
      await client.query("BEGIN");
      const current = await lockConfirmation(client, id);
      const next = applyConfirmationAttempt({
        status: asConfirmationStatus(current.status),
        attemptCount: current.attempt_count,
        asOf,
        mode,
      });
      await saveAttempt(client, id, asOf, next);
      await client.query("COMMIT");
    } catch (error) {
      await client.query("ROLLBACK").catch(() => undefined);
      throw error;
    } finally {
      client.release();
    }
  }

  async deliverDue(asOf: Date, apply: (row: DueConfirmation) => Promise<AttemptResult>): Promise<number> {
    const client = await this.pool.connect();

    try {
      await client.query("BEGIN");
      const due = await lockDue(client, asOf);
      await this.writeDue(client, due, asOf, apply);
      await client.query("COMMIT");
      return due.length;
    } catch (error) {
      await client.query("ROLLBACK").catch(() => undefined);
      throw error;
    } finally {
      client.release();
    }
  }

  private async writeDue(client: PoolClient, due: DueConfirmation[], asOf: Date, apply: (row: DueConfirmation) => Promise<AttemptResult>): Promise<void> {
    for (const row of due) {
      const next = await apply(row);
      await saveAttempt(client, row.orderId, asOf, next);
    }
  }
}

async function lockConfirmation(client: PoolClient, id: string): Promise<{ status: string; attempt_count: number }> {
  const current = await client.query<{ status: string; attempt_count: number }>(
    `SELECT status, attempt_count FROM confirmations WHERE order_id = $1 FOR UPDATE`,
    [id],
  );

  if (!current.rows[0] || current.rows[0].status !== "waiting") {
    fail(409, "CONFIRMATION_NOT_WAITING", "Delivery can only be simulated while the confirmation is waiting.");
  }

  return current.rows[0];
}

async function lockDue(client: PoolClient, asOf: Date): Promise<DueConfirmation[]> {
  const due = await client.query<{ order_id: string; body: string; recipient_email: string; attempt_count: number }>(
    `SELECT order_id, body, recipient_email, attempt_count FROM confirmations
     WHERE status = 'waiting' AND next_attempt_at <= $1
     FOR UPDATE SKIP LOCKED`,
    [asOf],
  );

  return due.rows.map((row) => ({
    orderId: row.order_id,
    body: row.body,
    recipientEmail: row.recipient_email,
    attemptCount: row.attempt_count,
  }));
}

async function saveAttempt(client: PoolClient, id: string, asOf: Date, next: AttemptResult): Promise<void> {
  await client.query(`UPDATE confirmations SET status = $2, attempt_count = $3, next_attempt_at = $4 WHERE order_id = $1`, [
    id,
    next.status,
    next.attemptCount,
    next.nextAttemptAt,
  ]);
  await client.query(
    `INSERT INTO confirmation_attempts (order_id, attempt_number, outcome, source, created_at)
     VALUES ($1,$2,$3,$4,$5)`,
    [id, next.attemptCount, next.outcome, next.source, asOf],
  );
}
