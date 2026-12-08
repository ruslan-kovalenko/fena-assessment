CREATE TABLE confirmations (
  order_id uuid PRIMARY KEY REFERENCES orders (id),
  status text NOT NULL CHECK (status IN ('waiting', 'delivered', 'undelivered')),
  attempt_count integer NOT NULL CHECK (attempt_count >= 0 AND attempt_count <= 4),
  next_attempt_at timestamptz,
  recipient_email text NOT NULL,
  body text NOT NULL
);

CREATE INDEX confirmations_due ON confirmations (status, next_attempt_at);

CREATE TABLE confirmation_attempts (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  order_id uuid NOT NULL REFERENCES confirmations (order_id),
  attempt_number integer NOT NULL CHECK (attempt_number BETWEEN 1 AND 4),
  outcome text NOT NULL CHECK (outcome IN ('success', 'failure')),
  source text NOT NULL CHECK (source IN ('automatic', 'simulated')),
  created_at timestamptz NOT NULL,
  UNIQUE (order_id, attempt_number)
);
