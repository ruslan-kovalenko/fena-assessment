# HTTP API Contract

This contract is frozen for the NestJS migration. Controllers must keep these paths, status codes, and JSON shapes. The React client is not updated to match a new contract.

Base URL is local. The body format is JSON. Money fields are integers in minor units. Status strings are the values in `data-model.md`. Nest's default exception JSON is not used. The exception filter emits the error object below.

Errors use this shape:

```json
{ "error": { "code": "CUSTOMER_NOT_FOUND", "message": "No customer uses that email." } }
```

`message` is plain language and names the next step. Validation failures return 400. A body that cannot be read as JSON returns 400 `VALIDATION_ERROR`, the same code the current server returns. An unknown order returns 404. An illegal payment, refund, or confirmation action returns 409 and includes the current order.

## GET /products

Returns every seeded product with `id`, `name`, `shortDescription`, `category`, `inStock`, `allowSellingWhenOutOfStock`, and `prices` as a map of currency to minor units. A currency that has no price is omitted.

## GET /customers/lookup?email=

Trims the email and matches without regard to capital letters.

- 200: `name`, `email`, `deliveryCountry`, `orderCurrency`, and coupons (`code`, `expired`, `discountPercentage`, `category`).
- 404 `CUSTOMER_NOT_FOUND`: no order is stored.

## POST /orders/preview

Does not write an order. Body:

```json
{
  "email": "ada@example.com",
  "lines": [{ "productId": "chair", "quantity": 2 }],
  "couponCode": "SAVE10"
}
```

`couponCode` may be omitted. 200 returns the same totals shape as a placed order: lines, `merchandiseMinor`, `discountMinor`, `taxMinor`, `payableMinor`, `currency`, `deliveryCountry`, and `vatRatePercent`.

The same validation errors as placement apply, except that nothing is persisted.

## POST /orders

Same body as preview. 201 returns the persisted order from `GET /orders/{id}`. The order is `awaiting_payment` / `unpaid`.

Additional codes:

| Code | When |
| --- | --- |
| `CUSTOMER_NOT_FOUND` | Email matches nobody |
| `COUNTRY_NOT_SUPPORTED` | Delivery country is not `GB` or `IE` |
| `EMPTY_ORDER` | No lines |
| `INVALID_QUANTITY` | Quantity is not an integer of at least 1 |
| `DUPLICATE_PRODUCT` | The same `productId` appears twice |
| `PRICE_MISSING` | No price in the customer currency |
| `INSUFFICIENT_STOCK` | Quantity is above stock and selling past stock is not allowed |
| `COUPON_NOT_FOUND` | Code is not on that customer |
| `COUPON_EXPIRED` | Code is expired |
| `COUPON_NO_ELIGIBLE_LINES` | Code matches but no line qualifies |
| `COUPON_INVALID_PERCENTAGE` | Percentage is outside 0 through 100 |

## GET /orders

Returns orders newest first. Each item has `id`, `reference`, `email`, `createdAt`, `orderStatus`, `paymentStatus`, and `payableMinor` plus `currency`.

## GET /orders/{id}

Returns the order header, lines, totals, `createdAt`, deadline `createdAt + 10 minutes`, payment attempts, and confirmation when one exists (`status`, `attemptCount`, `nextAttemptAt`). 404 `ORDER_NOT_FOUND` when the id is unknown.

## POST /orders/{id}/payments

```json
{ "outcome": "success" }
```

`outcome` is `success` or `failure`.

- Failure before the deadline: 200, order stays `awaiting_payment`, payment becomes `failed`, a failure attempt is stored.
- Success before the deadline: 200, order and payment become `paid`, and the response includes confirmation `waiting`. Delivery is not finished inside this request.
- After the deadline, or when the order is already `paid`, `expired`, or `refunded`: 409 `PAYMENT_NOT_ALLOWED` or `PAYMENT_WINDOW_CLOSED`. The stored status is unchanged. A late success does not insert a confirmation.

## POST /orders/{id}/refund

No body. 200 when a `paid` order becomes `refunded`. 409 `REFUND_NOT_ALLOWED` otherwise. The confirmation row is unchanged.

## POST /orders/{id}/confirmation

```json
{ "outcome": "failure" }
```

`outcome` is `success` or `failure`. Allowed only while confirmation status is `waiting`.

- `failure`: 200, attempt stored as simulated failure, status stays `waiting` when retries remain and `nextAttemptAt` is one minute after this attempt. On the fourth failed attempt, status becomes `undelivered`.
- `success`: 200, status becomes `delivered` and `nextAttemptAt` is cleared.
- Any other confirmation state: 409 `CONFIRMATION_NOT_WAITING`.

This route does not change `paid` payment state.
