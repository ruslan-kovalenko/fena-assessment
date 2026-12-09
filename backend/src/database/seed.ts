import { customers, products, SeedCustomer, SeedProduct } from "../../seed/data";
import { migrate } from "./migrate";
import { pool } from "./database.provider";

async function insertCustomer(customer: SeedCustomer): Promise<void> {
  await pool.query(
    `INSERT INTO customers (id, name, email, delivery_country, order_currency, completed_orders_count, abandoned_orders_count)
     VALUES ($1,$2,$3,$4,$5,$6,$7)
     ON CONFLICT (id) DO NOTHING`,
    [
      customer.id,
      customer.name,
      customer.email,
      customer.deliveryCountry,
      customer.orderCurrency,
      customer.completedOrdersCount,
      customer.abandonedOrdersCount,
    ],
  );

  for (const coupon of customer.coupons) {
    await pool.query(
      `INSERT INTO discount_coupons (customer_id, code, expired, discount_percentage, category)
       SELECT $1,$2,$3,$4,$5
       WHERE NOT EXISTS (
         SELECT 1 FROM discount_coupons WHERE customer_id = $1 AND code = $2
       )`,
      [customer.id, coupon.code, coupon.expired, coupon.discountPercentage, coupon.category],
    );
  }
}

async function insertProduct(product: SeedProduct): Promise<void> {
  await pool.query(
    `INSERT INTO products (id, name, short_description, in_stock, allow_selling_when_out_of_stock, category)
     VALUES ($1,$2,$3,$4,$5,$6)
     ON CONFLICT (id) DO NOTHING`,
    [product.id, product.name, product.shortDescription, product.inStock, product.allowSellingWhenOutOfStock, product.category],
  );

  for (const [currency, amount] of Object.entries(product.prices)) {
    if (amount === undefined) continue;

    await pool.query(
      `INSERT INTO product_prices (product_id, currency, amount_minor) VALUES ($1,$2,$3)
       ON CONFLICT (product_id, currency) DO NOTHING`,
      [product.id, currency, amount],
    );
  }
}

export async function seed(): Promise<void> {
  if (customers.length === 0 && products.length === 0) {
    throw new Error("backend/seed/data.ts has no customers or products. Add records before seeding.");
  }

  await migrate();

  for (const customer of customers) {
    await insertCustomer(customer);
  }

  for (const product of products) {
    await insertProduct(product);
  }
}

if (require.main === module) {
  seed()
    .then(() => pool.end())
    .catch((error) => {
      console.error(error instanceof Error ? error.message : error);
      process.exit(1);
    });
}
