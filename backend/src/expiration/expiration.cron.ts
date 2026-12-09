import { Injectable } from "@nestjs/common";
import { Cron, CronExpression } from "@nestjs/schedule";
import { ExpirationService } from "./expiration.service";

@Injectable()
export class ExpirationCron {
  constructor(private readonly expiration: ExpirationService) {}

  @Cron(CronExpression.EVERY_SECOND)
  async expire(): Promise<void> {
    if (process.env.JEST_WORKER_ID) return;

    await this.expiration.expireUnpaid(new Date());
  }
}
