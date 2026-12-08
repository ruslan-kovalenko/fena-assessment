CREATE TABLE payment_attempts (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  order_id uuid NOT NULL REFERENCES orders (id),
  outcome text NOT NULL CHECK (outcome IN ('success', 'failure')),
  attempted_at timestamptz NOT NULL
);

CREATE UNIQUE INDEX payment_attempts_one_success ON payment_attempts (order_id) WHERE outcome = 'success';
