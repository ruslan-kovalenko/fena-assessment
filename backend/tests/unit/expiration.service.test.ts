import { Test } from "@nestjs/testing";
import { ExpirationRepository } from "../../src/expiration/expiration.repository";
import { ExpirationService } from "../../src/expiration/expiration.service";

describe("expiration service", () => {
  it("expires awaiting orders whose deadline is at or before asOf", async () => {
    const createdAt = new Date("2026-03-01T00:00:00.000Z");
    const later = new Date("2026-03-01T00:05:00.000Z");
    const asOf = new Date("2026-03-01T00:10:00.000Z");
    const expiration = {
      listAwaiting: jest.fn().mockResolvedValue([
        { id: "due", createdAt },
        { id: "open", createdAt: later },
      ]),
      markExpired: jest.fn(),
    };
    const moduleRef = await Test.createTestingModule({
      providers: [ExpirationService, { provide: ExpirationRepository, useValue: expiration }],
    }).compile();
    const count = await moduleRef.get(ExpirationService).expireUnpaid(asOf);
    expect(count).toBe(1);
    expect(expiration.markExpired).toHaveBeenCalledTimes(1);
    expect(expiration.markExpired).toHaveBeenCalledWith("due", asOf);
  });
});
