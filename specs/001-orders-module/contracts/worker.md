# Worker Contract

Expiry and confirmation delivery run inside the NestJS process through `@nestjs/schedule`. They do not serve HTTP. Production cron jobs call the two services below about once a second with the current time. Tests call the same services with any `asOf` timestamp and do not sleep or wait for the cron tick.

## expireUnpaid(asOf)

Select orders whose status is `awaiting_payment` and whose `created_at + 10 minutes` is less than or equal to `asOf`. Update each claimed row to order `expired` and payment `expired`, and set `expired_at` to `created_at + 10 minutes`.

A row that a payment request has already moved to `paid` is not selected. A payment request that loses the race reads the expired row and returns 409. Neither path changes product stock or order totals.

## deliverDueConfirmations(asOf)

Select confirmations whose status is `waiting` and whose `next_attempt_at` is less than or equal to `asOf`. Claim with `FOR UPDATE SKIP LOCKED`.

For each claimed row, call the email sender only after the payment transaction has committed.

- Sender succeeds, and no simulated failure was recorded for this attempt: mark the confirmation `delivered`, store an automatic success attempt, clear `next_attempt_at`.
- Sender throws, or a simulated failure was stored for this due attempt: store a failure attempt. If `attempt_count` would remain below 4, keep status `waiting` and set `next_attempt_at` to `asOf + 1 minute`. If this failure is the fourth attempt, set status `undelivered` and clear `next_attempt_at`.
- The order status and payment status stay `paid`.

The default local sender records a delivery and returns success. It opens no network connection. Tests replace it with a sender that throws to prove the outbox still holds the notification.
