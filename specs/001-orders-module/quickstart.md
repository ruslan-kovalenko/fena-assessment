# Quickstart: Orders Module

Local validation for the orders module. Behavior details live in [spec.md](./spec.md), [data-model.md](./data-model.md), and [contracts/](./contracts/).

## Prerequisites

- Node.js 20
- Docker, for local Postgres

## Setup

From the repository root:

```bash
docker compose up -d
npm install
npm run migrate
npm run seed
```

`npm run seed` loads the assessment's customers and products from `backend/seed/data.ts`. It does not create sample people beyond that file.

## Automated checks

```bash
npm test
npm run test:integration
```

`npm test` runs Jest unit tests and does not need Postgres. It covers minor-unit rounding, GB 20 percent and IE 23 percent tax, currency selection, and coupon category rules, including expired codes. After the NestJS migration, backend provider and controller unit tests use `@nestjs/testing` with mocked repositories and still run under this same Jest command. Frontend unit tests stay in the frontend Jest project and do not need Nest.

`npm run test:integration` runs Jest against the local database. It covers order creation, illegal payment and refund transitions, a sender failure that leaves the payment paid and the confirmation queued, expiry at a timestamp ten minutes after creation, two concurrent success payments, and a payment racing the expiry job. Those tests call the expiry and delivery services with a chosen timestamp rather than waiting ten minutes or waiting for `@Cron`.

## Run the app

```bash
npm run dev
```

This starts Postgres if it is not already up, the NestJS API (including the expiry and confirmation cron jobs), and the React app. The API still listens on port 3000. Open the app URL printed by the frontend process. No frontend file changes are required for the NestJS migration.

## Manual checks

1. Look up a seeded email and place an order with two different products. The review total matches the preview. An unknown email shows `CUSTOMER_NOT_FOUND` and the order list does not grow.
2. Place a mixed furniture and electronics order with a category code. Only the matching lines are discounted. An expired code is refused.
3. Simulate a failed payment, then another failed payment, then a success. The paid screen appears while confirmation is still waiting. Leave the screen. The worker marks the confirmation delivered without a further click.
4. Pay another order and simulate a confirmation failure. The order stays paid. One minute later the worker delivers it. After four simulated failures the status is undelivered and the order is still paid.
5. Leave an unpaid order untouched for ten minutes, or run the integration expiry test. The list shows expired, and a later payment is refused.
6. Refund a paid order once. A second refund is refused. An unpaid order cannot be refunded.
7. Repeat checkout, payment, and the order list at a phone width and a desktop width. The page does not scroll sideways, and the primary button remains on screen.
