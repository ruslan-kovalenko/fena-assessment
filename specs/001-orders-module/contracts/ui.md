# UI Contract

One React app. The server is the source of totals. The app formats minor units for display and does not recompute discount or tax.

Each screen has one primary action. Other legal actions are secondary. The interface copy says "discount code". The request field remains `couponCode`.

Phone, tablet, and desktop widths reflow without horizontal page scrolling. Empty, loading, and error text say what happened and the next step. While place, payment, or refund is in flight, the screen says the request is still finishing and tells the shopper to wait for the result.

## Catalog

Primary action: add a product and a whole-number quantity to the local draft.

Shows name, short description, category, stock, whether sale past stock is allowed, and both prices when present. Adding a product that is already in the draft is refused, with text that points to the quantity on the checkout screen.

## Checkout

Primary action: place the order.

The shopper enters an email and an optional discount code, and can change a quantity or remove a line. The app calls `POST /orders/preview` and shows products, quantities, discount, tax, and total in the customer currency. Place calls `POST /orders`. A 400 message from the API is shown and no navigation to a new order occurs.

## Order detail

| State | Shown | Primary action | Secondary actions |
| --- | --- | --- | --- |
| Awaiting payment, before the deadline | Lines, totals, deadline, payment `unpaid` or `failed` | Simulate successful payment | Simulate unsuccessful payment |
| Paid, confirmation waiting | Paid result and confirmation waiting | Simulate confirmation success | Full refund, simulate confirmation failure |
| Paid, confirmation delivered or undelivered | That confirmation status | Full refund | None |
| Expired | Expired at the deadline | None | None |
| Refunded | Refunded, confirmation unchanged | None | None |

The paid screen is shown when the payment response returns. It does not wait until confirmation is `delivered`.

## Order list

Primary action: open one order.

Newest first. Each row shows reference, email, created time, order status, payment status, and total. When there are no orders, the screen says so and links to the catalog.
