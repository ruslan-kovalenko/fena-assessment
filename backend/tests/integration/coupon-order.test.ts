import { pool } from "../../src/database/database.provider";
import { insertCustomer, insertProduct, json, listen, resetDb } from "./helpers";

describe("coupon orders", () => {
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

  async function post(body: unknown) {
    return json(await fetch(base + "/orders", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) }));
  }

  it("rejects bad codes and stores a mixed-cart discount", async () => {
    await insertCustomer({
      coupons: [
        { code: "ELEC10", discountPercentage: 10, category: "electronics" },
        { code: "OLD", discountPercentage: 10, category: null, expired: true },
        { code: "WILD", discountPercentage: 150, category: null },
      ],
    });
    await insertProduct({ id: "lamp", category: "electronics", prices: { GBP: 2000 } });
    await insertProduct({ id: "sofa", category: "furniture", prices: { GBP: 1000 } });
    const lines = [
      { productId: "lamp", quantity: 1 },
      { productId: "sofa", quantity: 1 },
    ];
    expect((await post({ email: "ada@example.com", lines, couponCode: "NOPE" })).body.error.code).toBe("COUPON_NOT_FOUND");
    expect((await post({ email: "ada@example.com", lines, couponCode: "OLD" })).body.error.code).toBe("COUPON_EXPIRED");
    expect((await post({ email: "ada@example.com", lines: [{ productId: "sofa", quantity: 1 }], couponCode: "ELEC10" })).body.error.code).toBe(
      "COUPON_NO_ELIGIBLE_LINES",
    );
    expect((await post({ email: "ada@example.com", lines, couponCode: "WILD" })).body.error.code).toBe("COUPON_INVALID_PERCENTAGE");
    const created = await post({ email: "ada@example.com", lines, couponCode: "ELEC10" });
    expect(created.status).toBe(201);
    expect(created.body.discountMinor).toBe(200);
    expect(created.body.taxMinor).toBe(360 + 200);
    expect(created.body.lines.find((line: { productId: string }) => line.productId === "sofa").discountMinor).toBe(0);
  });
});
