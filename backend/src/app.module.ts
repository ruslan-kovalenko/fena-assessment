import { Module } from "@nestjs/common";
import { ScheduleModule } from "@nestjs/schedule";
import { CatalogModule } from "./catalog/catalog.module";
import { DatabaseModule } from "./database/database.module";
import { ExpirationModule } from "./expiration/expiration.module";
import { NotificationsModule } from "./notifications/notifications.module";
import { OrdersModule } from "./orders/orders.module";
import { PaymentsModule } from "./payments/payments.module";

@Module({
  imports: [
    DatabaseModule,
    ScheduleModule.forRoot(),
    CatalogModule,
    OrdersModule,
    PaymentsModule,
    NotificationsModule,
    ExpirationModule,
  ],
})
export class AppModule {}
