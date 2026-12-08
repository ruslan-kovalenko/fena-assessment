import { assessPayment } from "../../src/domain/payment";

const created = new Date("2026-01-01T00:00:00.000Z");
const before = new Date(created.getTime() + 9 * 60 * 1000);
const deadline = new Date(created.getTime() + 10 * 60 * 1000);

describe("payment transitions", () => {
  it("keeps the order awaiting payment after a failure and allows another failure", () => {
    const first = assessPayment({ orderStatus: "awaiting_payment", createdAt: created, asOf: before, outcome: "failure" });
    const second = assessPayment({ orderStatus: "awaiting_payment", createdAt: created, asOf: before, outcome: "failure" });
    expect(first).toMatchObject({ allowed: true, orderStatus: "awaiting_payment", paymentStatus: "failed" });
    expect(second).toMatchObject({ paymentStatus: "failed" });
    expect(created.toISOString()).toBe("2026-01-01T00:00:00.000Z");
  });

  it("pays only strictly before the deadline", () => {
    expect(assessPayment({ orderStatus: "awaiting_payment", createdAt: created, asOf: before, outcome: "success" })).toMatchObject({
      orderStatus: "paid",
      paymentStatus: "paid",
    });
    expect(assessPayment({ orderStatus: "awaiting_payment", createdAt: created, asOf: deadline, outcome: "success" })).toMatchObject({
      allowed: false,
      code: "PAYMENT_WINDOW_CLOSED",
    });
  });

  it("rejects payment after the order has left awaiting payment", () => {

    for (const orderStatus of ["expired", "paid", "refunded"] as const) {
      expect(assessPayment({ orderStatus, createdAt: created, asOf: before, outcome: "success" }).allowed).toBe(false);
    }

  });

  it("still requires a successful payment when the payable total is zero", () => {
    const failure = assessPayment({
      orderStatus: "awaiting_payment",
      createdAt: created,
      asOf: before,
      outcome: "failure",
      payableMinor: 0,
    });
    const success = assessPayment({
      orderStatus: "awaiting_payment",
      createdAt: created,
      asOf: before,
      outcome: "success",
      payableMinor: 0,
    });
    expect(failure).toMatchObject({ orderStatus: "awaiting_payment" });
    expect(success).toMatchObject({ orderStatus: "paid", paymentStatus: "paid" });
  });
});
