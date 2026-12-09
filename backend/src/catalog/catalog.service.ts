import { Injectable } from "@nestjs/common";
import { normalizeEmail, validateCustomer } from "../domain/place-order";
import { asCurrency, asDeliveryCountry, Currency, DeliveryCountry } from "../domain/types";
import { fail } from "../http/http-error";
import { CatalogRepository, StoredProduct } from "./catalog.repository";

@Injectable()
export class CatalogService {
  constructor(private readonly catalog: CatalogRepository) {}

  list(): Promise<StoredProduct[]> {
    return this.catalog.listProducts();
  }

  async lookup(email: string): Promise<{
    name: string;
    email: string;
    deliveryCountry: DeliveryCountry;
    orderCurrency: Currency;
    coupons: Awaited<ReturnType<CatalogRepository["listCoupons"]>>;
  }> {
    const customer = await this.catalog.findCustomer(normalizeEmail(email));
    const problem = validateCustomer(customer);

    if (!customer || problem) {
      fail(404, "CUSTOMER_NOT_FOUND", problem?.message ?? "No customer uses that email. Check the address and try again.");
    }

    const coupons = await this.catalog.listCoupons(customer.id);
    return {
      name: customer.name,
      email: customer.email,
      deliveryCountry: asDeliveryCountry(customer.deliveryCountry),
      orderCurrency: asCurrency(customer.orderCurrency),
      coupons,
    };
  }
}
