import { pool } from "../../src/database/database.provider";
import { insertCustomer, insertProduct, json, listen, resetDb } from "./helpers";

describe("create order", () => {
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

  async function post(path: string, body: unknown) {
    return json(await fetch(base + path, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) }));
  }

  it("rejects an unknown email and stores nothing", async () => {
    const response = await post("/orders", { email: "missing@example.com", lines: [{ productId: "chair", quantity: 1 }] });
    expect(response.status).toBe(404);
    expect(response.body.error.code).toBe("CUSTOMER_NOT_FOUND");
    const orders = await pool.query("SELECT id FROM orders");
    expect(orders.rowCount).toBe(0);
  });

  it("enforces stock, duplicates, price, quantity, and country", async () => {
    await insertCustomer();
    await insertProduct({ stock: 1 });
    expect((await post("/orders", { email: "ada@example.com", lines: [{ productId: "chair", quantity: 2 }] })).body.error.code).toBe("INSUFFICIENT_STOCK");
    await pool.query("UPDATE products SET allow_selling_when_out_of_stock = true, in_stock = 0");
    const allowed = await post("/orders", { email: "ada@example.com", lines: [{ productId: "chair", quantity: 3 }] });
    expect(allowed.status).toBe(201);
    await pool.query("DELETE FROM order_lines");
    await pool.query("DELETE FROM orders");
    expect(
      (await post("/orders", { email: "ada@example.com", lines: [{ productId: "chair", quantity: 1 }, { productId: "chair", quantity: 1 }] })).body.error.code,
    ).toBe("DUPLICATE_PRODUCT");
    await insertCustomer({ id: "ie", email: "ie@example.com", country: "IE", currency: "EUR" });
    expect((await post("/orders", { email: "ie@example.com", lines: [{ productId: "chair", quantity: 1 }] })).body.error.code).toBe("PRICE_MISSING");
    expect((await post("/orders", { email: "ada@example.com", lines: [] })).body.error.code).toBe("EMPTY_ORDER");
    expect((await post("/orders", { email: "ada@example.com", lines: [{ productId: "chair", quantity: 1.5 }] })).body.error.code).toBe("INVALID_QUANTITY");
    await insertCustomer({ id: "us", email: "us@example.com", country: "US", currency: "GBP" });
    expect((await post("/orders", { email: "us@example.com", lines: [{ productId: "chair", quantity: 1 }] })).body.error.code).toBe("COUNTRY_NOT_SUPPORTED");
  });

  it("stores an awaiting-payment order and leaves stock unchanged", async () => {
    await insertCustomer({ email: "Ada@Example.com" });
    await insertProduct({ stock: 4, prices: { GBP: 1000 } });
    const preview = await post("/orders/preview", { email: " ada@example.com ", lines: [{ productId: "chair", quantity: 2 }] });
    expect(preview.body).toMatchObject({ discountMinor: 0, taxMinor: 400, payableMinor: 2400, currency: "GBP" });
    const created = await post("/orders", { email: " ada@example.com ", lines: [{ productId: "chair", quantity: 2 }] });
    expect(created.status).toBe(201);
    expect(created.body.orderStatus).toBe("awaiting_payment");
    expect(created.body.paymentStatus).toBe("unpaid");
    expect(created.body.createdAt).toBeTruthy();
    const fetched = await json(await fetch(`${base}/orders/${created.body.id}`));
    expect(fetched.body.payableMinor).toBe(2400);
    const stock = await pool.query("SELECT in_stock FROM products WHERE id = 'chair'");
    expect(stock.rows[0].in_stock).toBe(4);
  });
});
