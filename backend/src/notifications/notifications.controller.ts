import { Body, Controller, HttpCode, Param, Post } from "@nestjs/common";
import { PaymentOutcome } from "../domain/types";
import { NotificationsService } from "./notifications.service";

@Controller("orders")
export class NotificationsController {
  constructor(private readonly notifications: NotificationsService) {}

  @Post(":id/confirmation")
  @HttpCode(200)
  confirm(@Param("id") id: string, @Body() body: { outcome?: PaymentOutcome }) {
    const outcome = body?.outcome === "failure" ? "failure" : "success";
    return this.notifications.simulate(id, outcome, new Date());
  }
}
