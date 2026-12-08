CREATE SEQUENCE order_reference_seq START 1001;

CREATE TABLE orders (
  id uuid PRIMARY KEY,
  reference text NOT NULL UNIQUE,
  customer_id text NOT NULL REFERENCES customers (id),
  customer_name text NOT NULL,
  email text NOT NULL,
  delivery_country text NOT NULL,
  currency text NOT NULL,
  order_status text NOT NULL CHECK (order_status IN ('awaiting_payment', 'paid', 'expired', 'refunded')),
  payment_status text NOT NULL CHECK (payment_status IN ('unpaid', 'failed', 'paid', 'expired', 'refunded')),
  coupon_code text,
  coupon_category text CHECK (coupon_category IN ('furniture', 'electronics')),
  coupon_percentage integer,
  merchandise_minor integer NOT NULL,
  discount_minor integer NOT NULL,
  tax_minor integer NOT NULL,
  payable_minor integer NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  paid_at timestamptz,
  expired_at timestamptz,
  refunded_at timestamptz
);

CREATE INDEX orders_status_created ON orders (order_status, created_at);
CREATE INDEX orders_created_desc ON orders (created_at DESC);

CREATE TABLE order_lines (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  order_id uuid NOT NULL REFERENCES orders (id),
  product_id text NOT NULL,
  product_name text NOT NULL,
  category text,
  quantity integer NOT NULL CHECK (quantity >= 1),
  unit_price_minor integer NOT NULL,
  line_net_minor integer NOT NULL,
  discount_minor integer NOT NULL,
  tax_minor integer NOT NULL,
  UNIQUE (order_id, product_id)
);
