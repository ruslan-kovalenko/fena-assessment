import { Test } from "@nestjs/testing";
import { CatalogRepository } from "../../src/catalog/catalog.repository";
import { OrdersRepository } from "../../src/orders/orders.repository";
import { OrdersService } from "../../src/orders/orders.service";

const ada = {
  id: "cust-1",
  name: "Ada",
  email: "ada@example.com",
  deliveryCountry: "GB",
  orderCurrency: "GBP",
};

function chair(overrides: Record<string, unknown> = {}) {
  return {
    id: "chair",
    name: "Chair",
    shortDescription: "A chair",
    category: "furniture" as const,
    inStock: 5,
    allowSellingWhenOutOfStock: false,
    prices: { GBP: 1000 as number },
    ...overrides,
  };
}

describe("orders service", () => {
  const catalog = {
    findCustomer: jest.fn(),
    listCoupons: jest.fn().mockResolvedValue([]),
    findProducts: jest.fn(),
  };
  const orders = {
    save: jest.fn().mockResolvedValue("order-1"),
    findById: jest.fn(),
    list: jest.fn(),
  };

  async function service(): Promise<OrdersService> {
    const moduleRef = await Test.createTestingModule({
      providers: [
        OrdersService,
        { provide: CatalogRepository, useValue: catalog },
        { provide: OrdersRepository, useValue: orders },
      ],
    }).compile();
    return moduleRef.get(OrdersService);
  }

  beforeEach(() => {
    jest.clearAllMocks();
    catalog.findCustomer.mockResolvedValue(ada);
    catalog.listCoupons.mockResolvedValue([]);
    catalog.findProducts.mockResolvedValue([chair()]);
    orders.findById.mockResolvedValue({ orderStatus: "awaiting_payment", paymentStatus: "unpaid", payableMinor: 1200 });
  });

  it("previews and places a GB order with 20 percent VAT and no coupon", async () => {
    const preview = await (await service()).preview({ email: "ada@example.com", lines: [{ productId: "chair", quantity: 1 }] });
    expect(preview).toMatchObject({ currency: "GBP", vatRatePercent: 20, discountMinor: 0, taxMinor: 200, payableMinor: 1200 });
    const placed = await (await service()).place({ email: "ada@example.com", lines: [{ productId: "chair", quantity: 1 }] });
    expect(placed).toMatchObject({ orderStatus: "awaiting_payment", paymentStatus: "unpaid" });
    expect(orders.save).toHaveBeenCalled();
  });

  it("stores nothing when the email is not a customer", async () => {
    catalog.findCustomer.mockResolvedValue(undefined);
    await expect((await service()).place({ email: "missing@example.com", lines: [{ productId: "chair", quantity: 1 }] })).rejects.toMatchObject({
      code: "CUSTOMER_NOT_FOUND",
    });
    expect(orders.save).not.toHaveBeenCalled();
  });

  it("refuses an unsupported country, a missing price, an empty order, a fractional quantity, and too much stock", async () => {
    const api = await service();
    catalog.findCustomer.mockResolvedValueOnce({ ...ada, deliveryCountry: "US" });
    await expect(api.place({ email: "ada@example.com", lines: [{ productId: "chair", quantity: 1 }] })).rejects.toMatchObject({
      code: "COUNTRY_NOT_SUPPORTED",
    });

    catalog.findProducts.mockResolvedValueOnce([chair({ prices: {} })]);
    await expect(api.preview({ email: "ada@example.com", lines: [{ productId: "chair", quantity: 1 }] })).rejects.toMatchObject({
      code: "PRICE_MISSING",
    });
    await expect(api.preview({ email: "ada@example.com", lines: [] })).rejects.toMatchObject({ code: "EMPTY_ORDER" });
    await expect(api.preview({ email: "ada@example.com", lines: [{ productId: "chair", quantity: 1.5 }] })).rejects.toMatchObject({
      code: "INVALID_QUANTITY",
    });
    catalog.findProducts.mockResolvedValueOnce([chair({ inStock: 1 })]);
    await expect(api.preview({ email: "ada@example.com", lines: [{ productId: "chair", quantity: 2 }] })).rejects.toMatchObject({
      code: "INSUFFICIENT_STOCK",
    });
  });

  it("accepts a quantity above stock when the product allows that sale", async () => {
    catalog.findProducts.mockResolvedValue([chair({ id: "keyboard", inStock: 0, allowSellingWhenOutOfStock: true, prices: { GBP: 500 } })]);
    const preview = await (await service()).preview({ email: "ada@example.com", lines: [{ productId: "keyboard", quantity: 2 }] });
    expect(preview.payableMinor).toBe(1200);
  });

  it("discounts only electronics for a category code and every line for an open code", async () => {
    catalog.listCoupons.mockResolvedValue([
      { code: "ELEC10", expired: false, discountPercentage: 10, category: "electronics" },
      { code: "ALL10", expired: false, discountPercentage: 10, category: null },
    ]);
    catalog.findProducts.mockResolvedValue([
      chair({ id: "lamp", name: "Lamp", category: "electronics", prices: { GBP: 2000 } }),
      chair({ id: "sofa", name: "Sofa", prices: { GBP: 1000 } }),
    ]);
    const api = await service();
    const mixed = await api.preview({
      email: "ada@example.com",
      lines: [
        { productId: "lamp", quantity: 1 },
        { productId: "sofa", quantity: 1 },
      ],
      couponCode: "ELEC10",
    });
    expect(mixed.discountMinor).toBe(200);
    expect(mixed.taxMinor).toBe(560);
    expect(mixed.lines.find((line) => line.productId === "sofa")?.discountMinor).toBe(0);

    const open = await api.preview({
      email: "ada@example.com",
      lines: [
        { productId: "lamp", quantity: 1 },
        { productId: "sofa", quantity: 1 },
      ],
      couponCode: "ALL10",
    });
    expect(open.discountMinor).toBe(300);
  });

  it("refuses expired, unknown, ineligible, and illegal coupons", async () => {
    catalog.listCoupons.mockResolvedValue([
      { code: "OLD", expired: true, discountPercentage: 10, category: null },
      { code: "ELEC10", expired: false, discountPercentage: 10, category: "electronics" },
      { code: "WILD", expired: false, discountPercentage: 150, category: null },
    ]);
    catalog.findProducts.mockResolvedValue([chair({ id: "sofa" })]);
    const api = await service();
    await expect(api.place({ email: "ada@example.com", lines: [{ productId: "sofa", quantity: 1 }], couponCode: "NOPE" })).rejects.toMatchObject({
      code: "COUPON_NOT_FOUND",
    });
    await expect(api.place({ email: "ada@example.com", lines: [{ productId: "sofa", quantity: 1 }], couponCode: "OLD" })).rejects.toMatchObject({
      code: "COUPON_EXPIRED",
    });
    await expect(api.place({ email: "ada@example.com", lines: [{ productId: "sofa", quantity: 1 }], couponCode: "ELEC10" })).rejects.toMatchObject({
      code: "COUPON_NO_ELIGIBLE_LINES",
    });
    await expect(api.place({ email: "ada@example.com", lines: [{ productId: "sofa", quantity: 1 }], couponCode: "WILD" })).rejects.toMatchObject({
      code: "COUPON_INVALID_PERCENTAGE",
    });
    expect(orders.save).not.toHaveBeenCalled();
  });
});
