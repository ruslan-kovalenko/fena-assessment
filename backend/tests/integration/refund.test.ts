import { pool } from "../../src/database/database.provider";
import { insertCustomer, insertProduct, json, listen, resetDb } from "./helpers";

describe("refund", () => {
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

  async function order(): Promise<string> {
    await insertCustomer();
    await insertProduct();
    const created = await json(
      await fetch(base + "/orders", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ email: "ada@example.com", lines: [{ productId: "chair", quantity: 1 }] }),
      }),
    );
    return created.body.id as string;
  }

  it("refunds a paid order once and leaves the confirmation unchanged", async () => {
    const id = await order();
    await fetch(base + `/orders/${id}/payments`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ outcome: "success" }),
    });
    const before = await pool.query("SELECT status FROM confirmations");
    const refunded = await json(await fetch(base + `/orders/${id}/refund`, { method: "POST" }));
    expect(refunded.body.orderStatus).toBe("refunded");
    expect(refunded.body.paymentStatus).toBe("refunded");
    const again = await json(await fetch(base + `/orders/${id}/refund`, { method: "POST" }));
    expect(again.status).toBe(409);
    expect(again.body.error.code).toBe("REFUND_NOT_ALLOWED");
    const after = await pool.query("SELECT status FROM confirmations");
    expect(after.rows[0].status).toBe(before.rows[0].status);
  });

  it("refuses unpaid and expired orders", async () => {
    const id = await order();
    const unpaid = await json(await fetch(base + `/orders/${id}/refund`, { method: "POST" }));
    expect(unpaid.status).toBe(409);
    await pool.query("UPDATE orders SET order_status = 'expired', payment_status = 'expired' WHERE id = $1", [id]);
    const expired = await json(await fetch(base + `/orders/${id}/refund`, { method: "POST" }));
    expect(expired.status).toBe(409);
    const row = await pool.query("SELECT order_status FROM orders");
    expect(row.rows[0].order_status).toBe("expired");
  });
});
