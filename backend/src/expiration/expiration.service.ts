import { Injectable } from "@nestjs/common";
import { deadlineFor } from "../domain/payment";
import { AwaitingOrder, ExpirationRepository } from "./expiration.repository";

@Injectable()
export class ExpirationService {
  constructor(private readonly expiration: ExpirationRepository) {}

  async expireUnpaid(asOf: Date): Promise<number> {
    const awaiting = await this.expiration.listAwaiting();
    const due = awaiting.filter((row) => deadlineFor(row.createdAt).getTime() <= asOf.getTime());

    for (const row of due) {
      await this.expiration.markExpired(row.id, deadlineFor(row.createdAt));
    }

    return due.length;
  }
}

export function isDue(row: AwaitingOrder, asOf: Date): boolean {
  return deadlineFor(row.createdAt).getTime() <= asOf.getTime();
}
