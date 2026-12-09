import { Injectable } from "@nestjs/common";
import { assessPayment } from "../domain/payment";
import { PaymentOutcome } from "../domain/types";
import { fail } from "../http/http-error";
import { confirmationBody } from "../notifications/confirmation-body";
import { OrdersRepository } from "../orders/orders.repository";
import { PaymentsRepository } from "./payments.repository";

@Injectable()
export class PaymentsService {
  constructor(
    private readonly payments: PaymentsRepository,
    private readonly orders: OrdersRepository,
  ) {}

  async pay(id: string, outcome: PaymentOutcome, asOf: Date) {
    await this.payments.transaction(async (tx) => {
      const order = await tx.lock(id);
      this.assertAllowed(order, outcome, asOf);
      await this.write(tx, id, outcome, asOf);
    });
    return this.orders.findById(id);
  }

  async refund(id: string, asOf: Date) {
    const updated = await this.payments.refundPaid(id, asOf);

    if (!updated) await this.rejectRefund(id);

    return this.orders.findById(id);
  }

  private assertAllowed(order: { orderStatus: "awaiting_payment" | "paid" | "expired" | "refunded"; createdAt: Date; payableMinor: number }, outcome: PaymentOutcome, asOf: Date): void {
    const assessment = assessPayment({
      orderStatus: order.orderStatus,
      createdAt: order.createdAt,
      asOf,
      outcome,
      payableMinor: order.payableMinor,
    });

    if (!assessment.allowed) fail(409, assessment.code, assessment.message);
  }

  private async write(tx: Parameters<Parameters<PaymentsRepository["transaction"]>[0]>[0], id: string, outcome: PaymentOutcome, asOf: Date): Promise<void> {
    if (outcome === "failure") {
      await tx.recordFailure(id, asOf);
      return;
    }

    await tx.recordSuccess(id, asOf);
    const paid = await tx.read(id);
    await tx.insertConfirmation(id, asOf, paid.email, confirmationBody(paid));
  }

  private async rejectRefund(id: string): Promise<never> {
    if (!(await this.payments.exists(id))) {
      fail(404, "ORDER_NOT_FOUND", "That order was not found. Return to the order list.");
    }

    fail(409, "REFUND_NOT_ALLOWED", "Only a paid order can be refunded, and only once. Return to the order list.");
  }
}
