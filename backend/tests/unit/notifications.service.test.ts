import { Test } from "@nestjs/testing";
import { Order } from "../../src/domain/types";
import { NotificationsRepository } from "../../src/notifications/notifications.repository";
import { NotificationsService } from "../../src/notifications/notifications.service";
import { OrdersRepository } from "../../src/orders/orders.repository";

const order = {
  reference: "ORD-9",
  customerName: "Ada",
  email: "ada@example.com",
  deliveryCountry: "GB",
  currency: "GBP",
  lines: [
    {
      productId: "chair",
      productName: "Chair",
      category: "furniture",
      quantity: 2,
      unitPriceMinor: 1000,
      lineNetMinor: 2000,
      discountMinor: 100,
      taxMinor: 380,
    },
  ],
  discountMinor: 100,
  taxMinor: 380,
  payableMinor: 2280,
} as Order;

describe("notifications service", () => {
  async function service(): Promise<NotificationsService> {
    const moduleRef = await Test.createTestingModule({
      providers: [
        NotificationsService,
        { provide: NotificationsRepository, useValue: {} },
        { provide: OrdersRepository, useValue: {} },
      ],
    }).compile();
    return moduleRef.get(NotificationsService);
  }

  it("builds a waiting confirmation without sending it", async () => {
    const asOf = new Date("2026-03-01T00:00:00.000Z");
    const confirmation = (await service()).waitingConfirmation(order, asOf);
    expect(confirmation.status).toBe("waiting");
    expect(confirmation.attemptCount).toBe(0);
    expect(confirmation.body).toContain("ada@example.com");
    expect(confirmation.body).toContain("ORD-9");
    expect(confirmation.body).toContain("Ada");
    expect(confirmation.body).toContain("GB");
    expect(confirmation.body).toContain("GBP");
    expect(confirmation.body).toContain("Chair");
    expect(confirmation.body).toContain("1000");
    expect(confirmation.body).toContain("Discount 100");
    expect(confirmation.body).toContain("Tax 380");
    expect(confirmation.body).toContain("Total 2280");
  });

  it("keeps the order paid when sending fails and retries one minute later", async () => {
    const asOf = new Date("2026-03-01T00:00:00.000Z");
    const sender = { send: jest.fn().mockRejectedValue(new Error("mailbox unavailable")) };
    const planned = await (await service()).planAutomatic({
      attemptCount: 0,
      asOf,
      sender,
      message: { to: order.email, body: "Order ORD-9" },
    });
    expect(planned.orderStatus).toBe("paid");
    expect(planned.paymentStatus).toBe("paid");
    expect(planned.status).toBe("waiting");
    expect(planned.nextAttemptAt?.toISOString()).toBe(new Date(asOf.getTime() + 60 * 1000).toISOString());
  });

  it("marks the fourth failure undelivered", async () => {
    const planned = await (await service()).planAutomatic({
      attemptCount: 3,
      asOf: new Date("2026-03-01T00:03:00.000Z"),
      sender: { send: jest.fn().mockRejectedValue(new Error("mailbox unavailable")) },
      message: { to: order.email, body: "Order ORD-9" },
    });
    expect(planned.status).toBe("undelivered");
    expect(planned.orderStatus).toBe("paid");
    expect(planned.nextAttemptAt).toBeNull();
  });
});
