import { Body, Controller, HttpCode, Param, Post } from "@nestjs/common";
import { PaymentOutcome } from "../domain/types";
import { PaymentsService } from "./payments.service";

type OutcomeBody = { outcome?: PaymentOutcome };

@Controller("orders")
export class PaymentsController {
  constructor(private readonly payments: PaymentsService) {}

  @Post(":id/payments")
  @HttpCode(200)
  pay(@Param("id") id: string, @Body() body: OutcomeBody) {
    return this.payments.pay(id, outcomeOf(body), new Date());
  }

  @Post(":id/refund")
  @HttpCode(200)
  refund(@Param("id") id: string) {
    return this.payments.refund(id, new Date());
  }
}

function outcomeOf(body: OutcomeBody | undefined): PaymentOutcome {
  if (body?.outcome === "failure") return "failure";

  return "success";
}
