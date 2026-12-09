import { Inject, Injectable } from "@nestjs/common";
import { Pool } from "pg";
import { Coupon, CouponCategory } from "../domain/coupon";
import { asCurrency, asProductCategory, Currency } from "../domain/types";
import { PG_POOL } from "../database/database.provider";

export type StoredCustomer = {
  id: string;
  name: string;
  email: string;
  deliveryCountry: string;
  orderCurrency: string;
};

export type StoredProduct = {
  id: string;
  name: string;
  shortDescription: string;
  category: ReturnType<typeof asProductCategory>;
  inStock: number;
  allowSellingWhenOutOfStock: boolean;
  prices: Partial<Record<Currency, number>>;
};

type ProductRow = {
  id: string;
  name: string;
  short_description: string;
  in_stock: number;
  allow_selling_when_out_of_stock: boolean;
  category: string | null;
};

type PriceRow = { product_id: string; currency: string; amount_minor: number };

type CustomerRow = {
  id: string;
  name: string;
  email: string;
  delivery_country: string;
  order_currency: string;
};

@Injectable()
export class CatalogRepository {
  constructor(@Inject(PG_POOL) private readonly pool: Pool) {}

  async listProducts(): Promise<StoredProduct[]> {
    const products = await this.pool.query<ProductRow>(
      `SELECT id, name, short_description, in_stock, allow_selling_when_out_of_stock, category
       FROM products ORDER BY name`,
    );
    const prices = await this.pool.query<PriceRow>(`SELECT product_id, currency, amount_minor FROM product_prices`);
    return products.rows.map((product) => toProduct(product, prices.rows));
  }

  async findCustomer(email: string): Promise<StoredCustomer | undefined> {
    const result = await this.pool.query<CustomerRow>(
      `SELECT id, name, email, delivery_country, order_currency
       FROM customers WHERE lower(trim(email)) = $1`,
      [email],
    );
    const row = result.rows[0];

    if (!row) return undefined;

    return {
      id: row.id,
      name: row.name,
      email: row.email,
      deliveryCountry: row.delivery_country,
      orderCurrency: row.order_currency,
    };
  }

  async listCoupons(customerId: string): Promise<Coupon[]> {
    const result = await this.pool.query<{
      code: string;
      expired: boolean;
      discount_percentage: number;
      category: CouponCategory;
    }>(`SELECT code, expired, discount_percentage, category FROM discount_coupons WHERE customer_id = $1`, [customerId]);

    return result.rows.map((row) => ({
      code: row.code,
      expired: row.expired,
      discountPercentage: row.discount_percentage,
      category: row.category,
    }));
  }

  async findProducts(ids: string[]): Promise<StoredProduct[]> {
    if (ids.length === 0) return [];

    const products = await this.pool.query<ProductRow>(
      `SELECT id, name, short_description, in_stock, allow_selling_when_out_of_stock, category
       FROM products WHERE id = ANY($1::text[])`,
      [ids],
    );
    const prices = await this.pool.query<PriceRow>(
      `SELECT product_id, currency, amount_minor FROM product_prices WHERE product_id = ANY($1::text[])`,
      [ids],
    );
    return products.rows.map((product) => toProduct(product, prices.rows));
  }
}

function toProduct(product: ProductRow, prices: PriceRow[]): StoredProduct {
  return {
    id: product.id,
    name: product.name,
    shortDescription: product.short_description,
    category: asProductCategory(product.category),
    inStock: product.in_stock,
    allowSellingWhenOutOfStock: product.allow_selling_when_out_of_stock,
    prices: pricesFor(product.id, prices),
  };
}

function pricesFor(productId: string, prices: PriceRow[]): Partial<Record<Currency, number>> {
  const result: Partial<Record<Currency, number>> = {};

  for (const price of prices) {
    if (price.product_id !== productId) continue;

    result[asCurrency(price.currency)] = price.amount_minor;
  }

  return result;
}
