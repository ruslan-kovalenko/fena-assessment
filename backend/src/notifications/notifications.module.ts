import { Module } from "@nestjs/common";
import { OrdersModule } from "../orders/orders.module";
import { NotificationsController } from "./notifications.controller";
import { NotificationsCron } from "./notifications.cron";
import { NotificationsRepository } from "./notifications.repository";
import { NotificationsService } from "./notifications.service";

@Module({
  imports: [OrdersModule],
  controllers: [NotificationsController],
  providers: [NotificationsRepository, NotificationsService, NotificationsCron],
  exports: [NotificationsService],
})
export class NotificationsModule {}
