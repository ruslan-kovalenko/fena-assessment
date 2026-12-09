import { Test } from "@nestjs/testing";
import { CatalogRepository } from "../../src/catalog/catalog.repository";
import { OrdersRepository } from "../../src/orders/orders.repository";
import { OrdersService } from "../../src/orders/orders.service";

describe("order list", () => {
  it("returns newest orders first with the list fields", async () => {
    const older = {
      id: "old",
      reference: "ORD-1",
      email: "ada@example.com",
      createdAt: "2026-03-01T00:00:00.000Z",
      orderStatus: "paid" as const,
      paymentStatus: "paid" as const,
      payableMinor: 1200,
      currency: "GBP" as const,
    };
    const newer = { ...older, id: "new", reference: "ORD-2", createdAt: "2026-03-02T00:00:00.000Z" };
    const moduleRef = await Test.createTestingModule({
      providers: [
        OrdersService,
        { provide: OrdersRepository, useValue: { list: jest.fn().mockResolvedValue([older, newer]) } },
        { provide: CatalogRepository, useValue: {} },
      ],
    }).compile();
    const listed = await moduleRef.get(OrdersService).list();
    expect(listed.map((row) => row.id)).toEqual(["new", "old"]);
    expect(listed[0]).toEqual(
      expect.objectContaining({
        id: "new",
        reference: "ORD-2",
        email: "ada@example.com",
        createdAt: "2026-03-02T00:00:00.000Z",
        orderStatus: "paid",
        paymentStatus: "paid",
        payableMinor: 1200,
        currency: "GBP",
      }),
    );
  });
});
