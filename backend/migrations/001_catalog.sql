CREATE TABLE customers (
  id text PRIMARY KEY,
  name text NOT NULL,
  email text NOT NULL,
  delivery_country text NOT NULL,
  order_currency text NOT NULL CHECK (order_currency IN ('GBP', 'EUR')),
  completed_orders_count integer NOT NULL DEFAULT 0,
  abandoned_orders_count integer NOT NULL DEFAULT 0
);

CREATE UNIQUE INDEX customers_email_lower ON customers (lower(trim(email)));

CREATE TABLE discount_coupons (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  customer_id text NOT NULL REFERENCES customers (id),
  code text NOT NULL,
  expired boolean NOT NULL,
  discount_percentage integer NOT NULL,
  category text CHECK (category IN ('furniture', 'electronics'))
);

CREATE TABLE products (
  id text PRIMARY KEY,
  name text NOT NULL,
  short_description text NOT NULL,
  in_stock integer NOT NULL,
  allow_selling_when_out_of_stock boolean NOT NULL,
  category text CHECK (category IN ('furniture', 'electronics'))
);

CREATE TABLE product_prices (
  product_id text NOT NULL REFERENCES products (id),
  currency text NOT NULL CHECK (currency IN ('GBP', 'EUR')),
  amount_minor integer NOT NULL CHECK (amount_minor >= 0),
  PRIMARY KEY (product_id, currency)
);
