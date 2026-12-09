# Data Model: Orders Module

Schema details for Postgres. Field rules come from `spec.md`. Money fields are integers in minor units.

The NestJS migration does not add, remove, or rename tables or columns. Migrations already in `backend/migrations` stay the source of the schema. Nest modules only change which provider may run the existing SQL:

| Table | Module that reads or writes it |
| --- | --- |
| customers, discount_coupons, products, product_prices | `CatalogModule` reads them. `OrdersModule` reads them while pricing a draft. |
| orders, order_lines | `OrdersModule` inserts and reads them. `PaymentsModule` and `ExpirationModule` update status columns only. |
| payment_attempts | `PaymentsModule` inserts them. |
| confirmations, confirmation_attempts | `NotificationsModule` owns them. `PaymentsModule` inserts the initial `waiting` row in the same transaction as a successful payment, then returns. |

## Customer

Existing person. The orders module reads this row and does not update it.

| Field | Type | Rules |
| --- | --- | --- |
| id | text | Primary key |
| name | text | Required |
| email | text | Required. Unique on `lower(trim(email))` |
| delivery_country | text | `GB` or `IE` |
| order_currency | text | `GBP` or `EUR` |
| completed_orders_count | integer | Stored, never read or written by orders |
| abandoned_orders_count | integer | Stored, never read or written by orders |

Relationship: one customer has many discount codes and many orders.

## Discount code

| Field | Type | Rules |
| --- | --- | --- |
| id | bigint | Primary key |
| customer_id | text | Foreign key to customer |
| code | text | Compared after trim. Capital letters matter |
| expired | boolean | Expired codes are rejected |
| discount_percentage | integer | 0 through 100 inclusive, otherwise rejected |
| category | text or null | `furniture`, `electronics`, or null for every line |

A customer may hold many codes. An order stores at most one.

## Product

Existing item. The orders module reads it and does not change stock, price, or flags.

| Field | Type | Rules |
| --- | --- | --- |
| id | text | Primary key |
| name | text | Required |
| short_description | text | Required |
| in_stock | integer | Compared with the requested quantity |
| allow_selling_when_out_of_stock | boolean | When false, quantity above `in_stock` is rejected |
| category | text or null | `furniture`, `electronics`, or null |

## Product price

| Field | Type | Rules |
| --- | --- | --- |
| product_id | text | Foreign key |
| currency | text | `GBP` or `EUR` |
| amount_minor | integer | Tax-exclusive. At least 0 |

Unique on `(product_id, currency)`. A missing row means that currency is not sold. The order currency must have a row or the line is rejected.

## Order

| Field | Type | Rules |
| --- | --- | --- |
| id | uuid | Primary key |
| reference | text | Unique. Human-readable, issued from a Postgres sequence |
| customer_id | text | Foreign key |
| customer_name | text | Copy at placement |
| email | text | Copy of the matched email |
| delivery_country | text | Copy. `GB` or `IE` |
| currency | text | Copy. `GBP` or `EUR` |
| order_status | text | `awaiting_payment`, `paid`, `expired`, `refunded` |
| payment_status | text | `unpaid`, `failed`, `paid`, `expired`, `refunded` |
| coupon_code | text or null | Copy of the accepted code |
| coupon_category | text or null | Copy |
| coupon_percentage | integer or null | Copy |
| merchandise_minor | integer | Sum of tax-exclusive lines before discount |
| discount_minor | integer | Sum of rounded line discounts |
| tax_minor | integer | Sum of rounded line tax |
| payable_minor | integer | `merchandise_minor - discount_minor + tax_minor` |
| created_at | timestamptz | Start of the 10-minute window |
| paid_at | timestamptz or null | |
| expired_at | timestamptz or null | Equal to `created_at + 10 minutes` when the worker expires the row |
| refunded_at | timestamptz or null | |

Indexes: unique `reference`; `(order_status, created_at)` for the expiry scan; list query orders by `created_at` descending.

### Order transitions

| From order / payment | Event | To order / payment | Guard |
| --- | --- | --- | --- |
| `awaiting_payment` / `unpaid` | simulated failure | `awaiting_payment` / `failed` | `asOf` strictly before `created_at + 10 minutes` |
| `awaiting_payment` / `failed` | another simulated failure | `awaiting_payment` / `failed` | Same deadline guard |
| `awaiting_payment` / `unpaid` or `failed` | simulated success | `paid` / `paid` | Same deadline guard. Insert confirmation in the same transaction |
| `awaiting_payment` / `unpaid` or `failed` | deadline reached | `expired` / `expired` | `asOf >= created_at + 10 minutes`. No request required |
| `paid` / `paid` | full refund | `refunded` / `refunded` | One refund only |
| `expired` or `refunded` or `paid` | any payment | no change | Conflict |
| not `paid` | refund | no change | Conflict |

`expired_at` is the deadline, not the time a person later opens the order.

## Order line

| Field | Type | Rules |
| --- | --- | --- |
| id | bigint | Primary key |
| order_id | uuid | Foreign key |
| product_id | text | Unique with `order_id` |
| product_name | text | Copy |
| category | text or null | Copy |
| quantity | integer | Whole number, at least 1 |
| unit_price_minor | integer | Copy of the currency price |
| line_net_minor | integer | `unit_price_minor * quantity` |
| discount_minor | integer | Rounded percentage of `line_net_minor`, or 0 |
| tax_minor | integer | Rounded tax on `line_net_minor - discount_minor` |

Tax rate is 20 when `delivery_country` is `GB` and 23 when it is `IE`. Rounding is defined in `research.md`. Lines do not change after the order is inserted.

## Payment attempt

| Field | Type | Rules |
| --- | --- | --- |
| id | bigint | Primary key |
| order_id | uuid | Foreign key |
| outcome | text | `success` or `failure` |
| attempted_at | timestamptz | The `asOf` instant used for the deadline check |

Many failures are allowed. A partial unique index allows one `success` per order.

## Confirmation

Created only in the successful-payment transaction.

| Field | Type | Rules |
| --- | --- | --- |
| order_id | uuid | Primary key and foreign key |
| status | text | `waiting`, `delivered`, `undelivered` |
| attempt_count | integer | Starts at 0. Maximum 4 (first attempt plus three further attempts) |
| next_attempt_at | timestamptz or null | Due immediately on insert. Null when delivered or undelivered |
| recipient_email | text | Customer email |
| body | text | Order reference, name, country, currency, lines, discounts, tax, total |

Index: `(status, next_attempt_at)` for the worker.

### Confirmation transitions

| From | Event | To | Effect |
| --- | --- | --- | --- |
| `waiting` | automatic attempt, no simulated failure | `delivered` | `attempt_count` increases by 1. `next_attempt_at` cleared |
| `waiting` | simulated success | `delivered` | Same, and it wins over the automatic success |
| `waiting` | simulated or sender failure, attempts remain | `waiting` | `attempt_count` increases by 1. `next_attempt_at` is one minute later |
| `waiting` | failure when this was the fourth attempt | `undelivered` | `next_attempt_at` cleared |
| `delivered` or `undelivered` | any delivery action | no change | Conflict |

A refund does not change this row.

## Confirmation attempt

| Field | Type | Rules |
| --- | --- | --- |
| id | bigint | Primary key |
| order_id | uuid | Foreign key |
| attempt_number | integer | 1 through 4, unique per order |
| outcome | text | `success` or `failure` |
| source | text | `automatic` or `simulated` |
| created_at | timestamptz | |

## Worker claim

The worker selects due confirmations and due expiries with `FOR UPDATE SKIP LOCKED`, then updates them in a short transaction. Two workers cannot record the same attempt or expire the same order twice.
