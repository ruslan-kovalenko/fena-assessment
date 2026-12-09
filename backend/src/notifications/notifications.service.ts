import { Injectable } from "@nestjs/common";
import { applyConfirmationAttempt } from "../domain/confirmation";
import { ConfirmationStatus, Order, PaymentOutcome } from "../domain/types";
import { OrdersRepository } from "../orders/orders.repository";
import { confirmationBody } from "./confirmation-body";
import { defaultSender, EmailMessage, EmailSender } from "./email-sender";
import { DueConfirmation, NotificationsRepository } from "./notifications.repository";

@Injectable()
export class NotificationsService {
  constructor(
    private readonly notifications: NotificationsRepository,
    private readonly orders: OrdersRepository,
  ) {}

  waitingConfirmation(order: Order, asOf: Date) {
    return {
      status: "waiting" as const,
      attemptCount: 0,
      nextAttemptAt: asOf.toISOString(),
      body: confirmationBody(order),
    };
  }

  async planAutomatic(input: {
    attemptCount: number;
    asOf: Date;
    sender: EmailSender;
    message: EmailMessage;
  }): Promise<{
    status: ConfirmationStatus;
    attemptCount: number;
    nextAttemptAt: Date | null;
    orderStatus: "paid";
    paymentStatus: "paid";
  }> {
    const next = applyConfirmationAttempt({
      status: "waiting",
      attemptCount: input.attemptCount,
      asOf: input.asOf,
      mode: await this.modeFor(input.sender, input.message),
    });

    return {
      status: next.status,
      attemptCount: next.attemptCount,
      nextAttemptAt: next.nextAttemptAt,
      orderStatus: "paid",
      paymentStatus: "paid",
    };
  }

  async simulate(id: string, outcome: PaymentOutcome, asOf: Date): Promise<Order> {
    const mode = outcome === "success" ? "simulated-success" : "simulated-failure";
    await this.notifications.simulate(id, asOf, mode);
    return this.orders.findById(id);
  }

  deliverDue(asOf: Date, sender: EmailSender = defaultSender): Promise<number> {
    return this.notifications.deliverDue(asOf, (row) => this.applyDue(row, asOf, sender));
  }

  private async modeFor(sender: EmailSender, message: EmailMessage): Promise<"automatic" | "automatic-failure"> {
    try {
      await sender.send(message);
      return "automatic";
    } catch {
      return "automatic-failure";
    }
  }

  private async applyDue(row: DueConfirmation, asOf: Date, sender: EmailSender) {
    const planned = await this.planAutomatic({
      attemptCount: row.attemptCount,
      asOf,
      sender,
      message: { to: row.recipientEmail, body: row.body },
    });
    const source = "automatic" as const;
    const outcome: "success" | "failure" = planned.status === "delivered" ? "success" : "failure";
    return {
      status: planned.status,
      attemptCount: planned.attemptCount,
      nextAttemptAt: planned.nextAttemptAt,
      outcome,
      source,
    };
  }
}
