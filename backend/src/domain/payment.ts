import { OrderStatus, PaymentOutcome } from "./types";

const TEN_MINUTES_MS = 10 * 60 * 1000;

export function deadlineFor(createdAt: Date): Date {
  return new Date(createdAt.getTime() + TEN_MINUTES_MS);
}

export type PaymentAssessment =
  | { allowed: true; orderStatus: "awaiting_payment" | "paid"; paymentStatus: "failed" | "paid" }
  | { allowed: false; code: "PAYMENT_NOT_ALLOWED" | "PAYMENT_WINDOW_CLOSED"; message: string };

export type PaymentInput = {
  orderStatus: OrderStatus;
  createdAt: Date;
  asOf: Date;
  outcome: PaymentOutcome;
  payableMinor?: number;
};

export function assessPayment(input: PaymentInput): PaymentAssessment {
  void input.payableMinor;

  if (input.orderStatus !== "awaiting_payment") {
    return {
      allowed: false,
      code: "PAYMENT_NOT_ALLOWED",
      message: "This order cannot take a payment. Return to the order list.",
    };
  }

  if (input.asOf.getTime() >= deadlineFor(input.createdAt).getTime()) {
    return {
      allowed: false,
      code: "PAYMENT_WINDOW_CLOSED",
      message: "The 10-minute payment window has closed. Place a new order.",
    };
  }

  if (input.outcome === "failure") {
    return { allowed: true, orderStatus: "awaiting_payment", paymentStatus: "failed" };
  }

  return { allowed: true, orderStatus: "paid", paymentStatus: "paid" };
}
