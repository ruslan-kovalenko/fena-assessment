import { pool } from "../../src/db/pool";
import { expireUnpaid } from "../../src/worker/expire";
import { insertCustomer, insertProduct, resetDb } from "./helpers";

describe("expiry", () => {
  beforeEach(resetDb);
  afterAll(() => undefined);

  it("expires unpaid orders at the deadline and leaves stock unchanged", async () => {
    await insertCustomer();
    await insertProduct({ stock: 3 });
    const created = new Date("2026-03-01T00:00:00.000Z");
    await pool.query(
      `INSERT INTO orders (
         id, reference, customer_id, customer_name, email, delivery_country, currency,
         order_status, payment_status, merchandise_minor, discount_minor, tax_minor, payable_minor, created_at
       ) VALUES ('11111111-1111-1111-1111-111111111111','ORD-1','cust-1','Ada','ada@example.com','GB','GBP',
         'awaiting_payment','unpaid',1000,0,200,1200,$1)`,
      [created],
    );
    const asOf = new Date(created.getTime() + 10 * 60 * 1000);
    await expireUnpaid(asOf);
    const row = await pool.query("SELECT order_status, payment_status, expired_at FROM orders");
    expect(row.rows[0].order_status).toBe("expired");
    expect(row.rows[0].payment_status).toBe("expired");
    expect(new Date(row.rows[0].expired_at).toISOString()).toBe(asOf.toISOString());
    const stock = await pool.query("SELECT in_stock FROM products");
    expect(stock.rows[0].in_stock).toBe(3);
  });
});
