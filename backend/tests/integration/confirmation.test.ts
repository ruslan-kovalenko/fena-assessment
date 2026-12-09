import { pool } from "../../src/database/database.provider";
import { EmailSender } from "../../src/notifications/email-sender";
import { NotificationsRepository } from "../../src/notifications/notifications.repository";
import { NotificationsService } from "../../src/notifications/notifications.service";
import { OrdersRepository } from "../../src/orders/orders.repository";

function deliverDueConfirmations(asOf: Date, sender?: EmailSender): Promise<number> {
  const service = new NotificationsService(new NotificationsRepository(pool), new OrdersRepository(pool));
  return service.deliverDue(asOf, sender);
}
import { insertCustomer, insertProduct, json, listen, resetDb } from "./helpers";

describe("confirmation", () => {
  let base = "";
  let close: () => Promise<void> = async () => undefined;

  beforeAll(async () => {
    const server = await listen();
    base = server.base;
    close = server.close;
  });
  beforeEach(resetDb);
  afterAll(async () => {
    await close();
  });

  async function pay(): Promise<any> {
    await insertCustomer();
    await insertProduct();
    const created = await json(
      await fetch(base + "/orders", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ email: "ada@example.com", lines: [{ productId: "chair", quantity: 1 }] }),
      }),
    );
    return json(
      await fetch(base + `/orders/${created.body.id}/payments`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ outcome: "success" }),
      }),
    );
  }

  it("returns paid with a waiting confirmation and does not deliver inside the payment", async () => {
    const paid = await pay();
    expect(paid.body.orderStatus).toBe("paid");
    expect(paid.body.confirmation.status).toBe("waiting");
    expect(paid.body.confirmation.attemptCount).toBe(0);
    expect(paid.body.confirmation.body).toContain(paid.body.reference);
    expect(paid.body.confirmation.body).toContain("Ada");
    expect(paid.body.confirmation.body).toContain("GB");
    expect(paid.body.confirmation.body).toContain("GBP");
    await deliverDueConfirmations(new Date());
    const after = await pool.query("SELECT status FROM confirmations");
    expect(after.rows[0].status).toBe("delivered");
  });

  it("keeps a simulated failure and delivers the next automatic attempt", async () => {
    const paid = await pay();
    const failed = await json(
      await fetch(base + `/orders/${paid.body.id}/confirmation`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ outcome: "failure" }),
      }),
    );
    expect(failed.body.orderStatus).toBe("paid");
    expect(failed.body.confirmation.status).toBe("waiting");
    const next = new Date(failed.body.confirmation.nextAttemptAt);
    await deliverDueConfirmations(next);
    const row = await pool.query("SELECT status, order_status FROM confirmations JOIN orders ON orders.id = confirmations.order_id");
    expect(row.rows[0].status).toBe("delivered");
    expect(row.rows[0].order_status).toBe("paid");
  });

  it("queues a notification when the sender throws", async () => {
    const paid = await pay();
    await deliverDueConfirmations(new Date(), {
      async send() {
        throw new Error("mailbox unavailable");
      },
    });
    const row = await pool.query(
      "SELECT confirmations.status, orders.order_status, orders.payment_status FROM confirmations JOIN orders ON orders.id = confirmations.order_id",
    );
    expect(row.rows[0].order_status).toBe("paid");
    expect(row.rows[0].payment_status).toBe("paid");
    expect(row.rows[0].status).toBe("waiting");
  });

  it("marks the fourth simulated failure undelivered", async () => {
    const paid = await pay();
    let last: any = null;
    for (let i = 0; i < 4; i += 1) {
      last = await json(
        await fetch(base + `/orders/${paid.body.id}/confirmation`, {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({ outcome: "failure" }),
        }),
      );
    }
    expect(last.body.confirmation.status).toBe("undelivered");
    expect(last.body.confirmation.nextAttemptAt).toBeNull();
    expect(last.body.orderStatus).toBe("paid");
  });
});
