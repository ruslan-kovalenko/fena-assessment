import { Injectable } from "@nestjs/common";
import { Cron, CronExpression } from "@nestjs/schedule";
import { NotificationsService } from "./notifications.service";

@Injectable()
export class NotificationsCron {
  constructor(private readonly notifications: NotificationsService) {}

  @Cron(CronExpression.EVERY_SECOND)
  async deliver(): Promise<void> {
    if (process.env.JEST_WORKER_ID) return;

    await this.notifications.deliverDue(new Date());
  }
}
