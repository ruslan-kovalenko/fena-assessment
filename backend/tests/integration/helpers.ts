import http from "http";
import { pool } from "../../src/db/pool";
import { migrate } from "../../src/db/migrate";
import { createServer } from "../../src/http/server";

export async function resetDb(): Promise<void> {
  await migrate();
  await pool.query(
    `TRUNCATE confirmation_attempts, confirmations, payment_attempts, order_lines, orders, product_prices, discount_coupons, products, customers CASCADE`,
  );
}

export async function listen(): Promise<{ base: string; close: () => Promise<void> }> {
  const server = createServer();
  await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", resolve));
  const address = server.address() as { port: number };
  return {
    base: `http://127.0.0.1:${address.port}`,
    close: () => new Promise((resolve) => server.close(() => resolve())),
  };
}

export async function insertCustomer(input: {
  id?: string;
  email?: string;
  country?: string;
  currency?: string;
  coupons?: { code: string; expired?: boolean; discountPercentage: number; category: string | null }[];
} = {}): Promise<string> {
  const id = input.id ?? "cust-1";
  await pool.query(
    `INSERT INTO customers (id, name, email, delivery_country, order_currency, completed_orders_count, abandoned_orders_count)
     VALUES ($1,'Ada', $2, $3, $4, 0, 0)`,
    [id, input.email ?? "ada@example.com", input.country ?? "GB", input.currency ?? "GBP"],
  );
  for (const coupon of input.coupons ?? []) {
    await pool.query(
      `INSERT INTO discount_coupons (customer_id, code, expired, discount_percentage, category) VALUES ($1,$2,$3,$4,$5)`,
      [id, coupon.code, coupon.expired ?? false, coupon.discountPercentage, coupon.category],
    );
  }
  return id;
}

export async function insertProduct(input: {
  id?: string;
  stock?: number;
  allow?: boolean;
  category?: string | null;
  prices?: Record<string, number>;
} = {}): Promise<string> {
  const id = input.id ?? "chair";
  await pool.query(
    `INSERT INTO products (id, name, short_description, in_stock, allow_selling_when_out_of_stock, category)
     VALUES ($1,$2,'A short chair',$3,$4,$5)`,
    [id, id, input.stock ?? 5, input.allow ?? false, input.category ?? "furniture"],
  );
  for (const [currency, amount] of Object.entries(input.prices ?? { GBP: 1000 })) {
    await pool.query(`INSERT INTO product_prices (product_id, currency, amount_minor) VALUES ($1,$2,$3)`, [id, currency, amount]);
  }
  return id;
}

export function json(response: Response): Promise<{ status: number; body: any }> {
  return response.json().then((body) => ({ status: response.status, body }));
}

export type Running = Awaited<ReturnType<typeof listen>>;

export function stopServer(server: http.Server): Promise<void> {
  return new Promise((resolve) => server.close(() => resolve()));
}
