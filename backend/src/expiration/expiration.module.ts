import { Module } from "@nestjs/common";
import { ExpirationCron } from "./expiration.cron";
import { ExpirationRepository } from "./expiration.repository";
import { ExpirationService } from "./expiration.service";

@Module({
  providers: [ExpirationRepository, ExpirationService, ExpirationCron],
  exports: [ExpirationService],
})
export class ExpirationModule {}
