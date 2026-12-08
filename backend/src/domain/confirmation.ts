import { ConfirmationStatus } from "./types";

export type { ConfirmationStatus };

export type AttemptResult = {
  status: ConfirmationStatus;
  attemptCount: number;
  nextAttemptAt: Date | null;
  outcome: "success" | "failure";
  source: "automatic" | "simulated";
};

export type ConfirmationAttempt = {
  status: ConfirmationStatus;
  attemptCount: number;
  asOf: Date;
  mode: "automatic" | "automatic-failure" | "simulated-success" | "simulated-failure";
};

export function applyConfirmationAttempt(input: ConfirmationAttempt): AttemptResult {
  if (input.status !== "waiting") {
    throw new Error("CONFIRMATION_NOT_WAITING");
  }

  const source = input.mode.startsWith("automatic") ? "automatic" : "simulated";
  const outcome = input.mode.endsWith("failure") ? "failure" : "success";
  const attemptCount = input.attemptCount + 1;

  if (outcome === "success") {
    return { status: "delivered", attemptCount, nextAttemptAt: null, outcome, source };
  }

  if (attemptCount >= 4) {
    return { status: "undelivered", attemptCount, nextAttemptAt: null, outcome, source };
  }

  return {
    status: "waiting",
    attemptCount,
    nextAttemptAt: new Date(input.asOf.getTime() + 60 * 1000),
    outcome,
    source,
  };
}
