import { pool } from "../../src/database/database.provider";
import { ExpirationRepository } from "../../src/expiration/expiration.repository";
import { ExpirationService } from "../../src/expiration/expiration.service";

function expireUnpaid(asOf: Date): Promise<number> {
  return new ExpirationService(new ExpirationRepository(pool)).expireUnpaid(asOf);
}
import { insertCustomer, insertProduct, json, listen, resetDb } from "./helpers";

describe("payment races", () => {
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

  async function place(): Promise<string> {
    await insertCustomer();
    await insertProduct({ stock: 2, prices: { GBP: 1000 } });
    const created = await json(
      await fetch(base + "/orders", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ email: "ada@example.com", lines: [{ productId: "chair", quantity: 1 }] }),
      }),
    );
    return created.body.id as string;
  }

  it("accepts one of two simultaneous successes", async () => {
    const id = await place();
    const call = async () =>
      json(
        await fetch(base + `/orders/${id}/payments`, {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({ outcome: "success" }),
        }),
      );
    const [first, second] = await Promise.all([call(), call()]);
    const statuses = [first.status, second.status].sort();
    expect(statuses).toEqual([200, 409]);
    const order = await pool.query("SELECT order_status, payable_minor FROM orders");
    expect(order.rows[0].order_status).toBe("paid");
    expect(order.rows[0].payable_minor).toBe(1200);
    const stock = await pool.query("SELECT in_stock FROM products");
    expect(stock.rows[0].in_stock).toBe(2);
  });

  it("lets payment and expiry produce one final status", async () => {
    const id = await place();
    await pool.query("UPDATE orders SET created_at = now() - interval '9 minutes' WHERE id = $1", [id]);
    const [payment, expired] = await Promise.all([
      json(
        await fetch(base + `/orders/${id}/payments`, {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({ outcome: "success" }),
        }),
      ),
      expireUnpaid(new Date(Date.now() + 2 * 60 * 1000)),
    ]);
    const row = await pool.query("SELECT order_status, payable_minor FROM orders");
    expect(["paid", "expired"]).toContain(row.rows[0].order_status);
    expect(row.rows[0].payable_minor).toBe(1200);
    expect(payment.status === 200 || payment.status === 409).toBe(true);
    expect(expired).toBeGreaterThanOrEqual(0);
    const stock = await pool.query("SELECT in_stock FROM products");
    expect(stock.rows[0].in_stock).toBe(2);
  });
});
