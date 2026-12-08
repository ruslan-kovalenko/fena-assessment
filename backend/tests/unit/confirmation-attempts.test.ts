import { applyConfirmationAttempt } from "../../src/domain/confirmation";

const asOf = new Date("2026-01-01T00:00:00.000Z");

describe("confirmation attempts", () => {
  it("delivers an automatic attempt when no failure was simulated", () => {
    const next = applyConfirmationAttempt({ status: "waiting", attemptCount: 0, asOf, mode: "automatic" });
    expect(next).toMatchObject({ status: "delivered", attemptCount: 1, nextAttemptAt: null, outcome: "success" });
  });

  it("lets a simulated failure take precedence and schedules the next minute", () => {
    const failed = applyConfirmationAttempt({ status: "waiting", attemptCount: 0, asOf, mode: "simulated-failure" });
    expect(failed.status).toBe("waiting");
    expect(failed.nextAttemptAt?.toISOString()).toBe(new Date(asOf.getTime() + 60_000).toISOString());
    const later = applyConfirmationAttempt({
      status: "waiting",
      attemptCount: failed.attemptCount,
      asOf: failed.nextAttemptAt!,
      mode: "automatic",
    });
    expect(later.status).toBe("delivered");
  });

  it("stops after success and marks the fourth failure undelivered", () => {
    const success = applyConfirmationAttempt({ status: "waiting", attemptCount: 1, asOf, mode: "simulated-success" });
    expect(success.status).toBe("delivered");
    expect(() => applyConfirmationAttempt({ status: "delivered", attemptCount: 2, asOf, mode: "automatic" })).toThrow();
    let count = 0;
    let status: "waiting" | "delivered" | "undelivered" = "waiting";
    for (let i = 0; i < 4; i += 1) {
      const next = applyConfirmationAttempt({ status, attemptCount: count, asOf, mode: "simulated-failure" });
      count = next.attemptCount;
      status = next.status;
    }
    expect(status).toBe("undelivered");
    expect(count).toBe(4);
  });
});
