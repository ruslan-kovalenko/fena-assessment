import { pool } from "../../src/database/database.provider";
import { insertCustomer, insertProduct, json, listen, resetDb } from "./helpers";

describe("order list", () => {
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

  it("returns newest orders first", async () => {
    await insertCustomer();
    await insertProduct();
    const first = await json(
      await fetch(base + "/orders", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ email: "ada@example.com", lines: [{ productId: "chair", quantity: 1 }] }),
      }),
    );
    await pool.query("UPDATE orders SET created_at = created_at - interval '1 minute'");
    const second = await json(
      await fetch(base + "/orders", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ email: "ada@example.com", lines: [{ productId: "chair", quantity: 1 }] }),
      }),
    );
    const list = await json(await fetch(base + "/orders"));
    expect(list.body[0].id).toBe(second.body.id);
    expect(list.body[0]).toEqual(
      expect.objectContaining({
        reference: second.body.reference,
        email: "ada@example.com",
        orderStatus: "awaiting_payment",
        paymentStatus: "unpaid",
        payableMinor: second.body.payableMinor,
        currency: "GBP",
      }),
    );
    expect(list.body[0].createdAt >= list.body[1].createdAt).toBe(true);
    expect(list.body[1].id).toBe(first.body.id);
  });
});
