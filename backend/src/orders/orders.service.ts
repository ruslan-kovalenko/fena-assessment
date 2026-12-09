import { Injectable } from "@nestjs/common";
import { CatalogRepository, StoredCustomer } from "../catalog/catalog.repository";
import { normalizeEmail, validateCustomer, validateDraft } from "../domain/place-order";
import { Order } from "../domain/types";
import { fail } from "../http/http-error";
import { OrderInputDto } from "./dto/order-input.dto";
import { OrderListItem, OrdersRepository } from "./orders.repository";
import { BuiltOrder, presentQuote, quoteOrder } from "./quote";

@Injectable()
export class OrdersService {
  constructor(
    private readonly catalog: CatalogRepository,
    private readonly orders: OrdersRepository,
  ) {}

  async preview(input: OrderInputDto) {
    return presentQuote(await this.build(input));
  }

  async place(input: OrderInputDto): Promise<Order> {
    const built = await this.build(input);
    const id = await this.orders.save(built);
    return this.orders.findById(id);
  }

  async get(id: string): Promise<Order> {
    return this.orders.findById(id);
  }

  async list(): Promise<OrderListItem[]> {
    const rows = await this.orders.list();
    return [...rows].sort((left, right) => right.createdAt.localeCompare(left.createdAt));
  }

  private async build(input: OrderInputDto): Promise<BuiltOrder> {
    const draftError = validateDraft(input.lines ?? []);

    if (draftError) fail(400, draftError.code, draftError.message);

    const customer = await this.requireCustomer(input.email);
    const coupons = await this.catalog.listCoupons(customer.id);
    const products = await this.catalog.findProducts(input.lines.map((line) => line.productId));
    return quoteOrder({ customer, coupons, products, lines: input.lines, couponCode: input.couponCode });
  }

  private async requireCustomer(email: string): Promise<StoredCustomer> {
    const customer = await this.catalog.findCustomer(normalizeEmail(email));
    const problem = validateCustomer(customer);

    if (!customer || problem) {
      const status = problem?.code === "COUNTRY_NOT_SUPPORTED" ? 400 : 404;
      fail(status, problem?.code ?? "CUSTOMER_NOT_FOUND", problem?.message ?? "No customer uses that email.");
    }

    return customer;
  }
}
