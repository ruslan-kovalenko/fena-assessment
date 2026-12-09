import { Test } from "@nestjs/testing";
import { CatalogRepository } from "../../src/catalog/catalog.repository";
import { CatalogService } from "../../src/catalog/catalog.service";

describe("catalog service", () => {
  const product = {
    id: "chair",
    name: "Oak chair",
    shortDescription: "A wooden chair",
    category: "furniture" as const,
    inStock: 4,
    allowSellingWhenOutOfStock: false,
    prices: { GBP: 1000 },
  };
  const catalog = {
    listProducts: jest.fn().mockResolvedValue([product]),
    findCustomer: jest.fn().mockResolvedValue({
      id: "cust-1",
      name: "Ada",
      email: "ada@example.com",
      deliveryCountry: "GB",
      orderCurrency: "GBP",
    }),
    listCoupons: jest.fn().mockResolvedValue([]),
  };

  async function service(): Promise<CatalogService> {
    const moduleRef = await Test.createTestingModule({
      providers: [CatalogService, { provide: CatalogRepository, useValue: catalog }],
    }).compile();
    return moduleRef.get(CatalogService);
  }

  it("returns the product fields the catalog page reads", async () => {
    const listed = await (await service()).list();
    expect(listed[0]).toEqual(
      expect.objectContaining({
        id: "chair",
        name: "Oak chair",
        shortDescription: "A wooden chair",
        category: "furniture",
        inStock: 4,
        allowSellingWhenOutOfStock: false,
        prices: { GBP: 1000 },
      }),
    );
  });

  it("trims and lowercases the lookup email before reading the customer", async () => {
    await (await service()).lookup("  Ada@Example.com ");
    expect(catalog.findCustomer).toHaveBeenCalledWith("ada@example.com");
  });
});
