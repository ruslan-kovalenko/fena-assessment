# fena-assessment

## Requirements

- Node.js 20
- Docker, for local Postgres

## Configure

Postgres starts from `docker-compose.yml` as `postgres:postgres` on `localhost:5432`, database `orders`.

The API uses `DATABASE_URL` when it is set. Otherwise it uses `postgres://postgres:postgres@localhost:5432/orders`, the same value as `.env.example`.

## Install

```bash
docker compose up -d
npm install --prefix backend
npm install --prefix frontend
```

## Initial data

Customers and products live in `backend/seed/data.ts`. The product list is already there. The customer list is empty: add the provided customers to that file before checkout. Seed inserts those records and does not create orders.

```bash
npm run migrate
npm run seed
```

`npm run test:integration` clears this same database. Run `npm run seed` again afterward.

## Run

```bash
npm run dev
```

The API listens on http://127.0.0.1:3000. The React app listens on http://127.0.0.1:5173. Checkout accepts only an email present in the seeded customers. Leave the discount code empty unless that customer has a code in the seed file.

Valid email address for manual tests: ada@example.com
Valid discount code: TECH10 

## Production architecture

Locally the API and the scheduler share one process, and payment and email are simulated. In production the scheduler, the payment provider, and the email provider are separate.

```mermaid
flowchart LR
  shopper[Shopper]
  web[React app]
  edge[HTTPS load balancer]
  api[Orders API]
  worker[Scheduler worker]
  db[(Postgres)]
  pay[Payment provider]
  mail[Email provider]

  shopper --> web
  web -->|REST JSON| edge
  edge --> api
  api -->|read catalog, write orders and payments| db
  api -->|charge or refund| pay
  pay -->|webhook: paid or failed| api
  worker -->|expire unpaid orders, send due confirmations| db
  worker -->|order confirmation| mail
```

| Component | Responsibility |
| --- | --- |
| React app | Catalog, checkout, payment, order list, and order detail. Totals come from the API. |
| HTTPS load balancer | TLS and distribution across API replicas. |
| Orders API | NestJS: catalog, orders, payment, refund, and confirmation. VAT, coupons, and status rules stay in the domain. |
| Scheduler worker | Separate process. Expires unpaid orders after 10 minutes and sends queued confirmations. |
| Postgres | Products, customers, orders, payment attempts, and the confirmation queue. |
| Payment provider | Real charge and full refund. The result arrives by webhook. |
| Email provider | Confirmation of a paid order. A send failure does not change `paid`. |

Implemented locally: the React app, the NestJS API (catalog, orders, payments, notifications, expiration), Postgres, money and status rules. Expiry and confirmation delivery run on a cron inside the API process.

Simulated: payment and refund. The shopper chooses success or failure. Email does not leave the process. A forced send failure leaves the order `paid`.

Needed before production: the load balancer, a worker separate from the API, a payment provider with webhooks, an email provider, and connection secrets outside the repository. Row locks already let several API replicas share one database.

## Technical decisions and assumptions

# Decisions

One NestJS API owns catalog, orders, payments, notifications, and expiry. VAT, coupons, and status changes stay in plain functions with no database access. React only displays the totals the API returns.

Postgres is the only shared store. SQL is written with pg and checked-in migrations. 

A successful payment and its confirmation row commit in one transaction. Delivery runs afterward. A send failure updates only the confirmation and leaves the order paid.

Money is integer minor units. A half penny or cent rounds away from zero. The browser does not recalculate tax or discounts.

Tests call expiry and delivery with an explicit timestamp. The running app uses a one-second cron in the same process.

# Technology

NestJS: Chosen for its built-in Dependency Injection, clean module boundaries, and cron scheduling (`@nestjs/schedule`), making it straightforward to scale or extract workers into microservices later.

React and Vite serve the UI. Plain CSS is enough for phone, tablet, and desktop. A component library would not change the order rules.

# Assumptions

Customers and products already exist. This module reads them and does not create, edit, or delete them. Knowing a customer email is enough to order. There is no sign-in, and the order list shows every order.

Tax is 20% in the United Kingdom and 23% in Ireland, on the tax-exclusive price, after the discount. Only those two countries are accepted.

An order cannot be edited after it is placed. A mistake waits until expiry or is fully refunded. A zero total still needs a successful payment.

Failed payment means the shopper chose failure. The 10-minute window starts at creation and does not move.

At most one coupon applies. The code is trimmed, and capital letters matter. Stock is checked and then left unchanged.

# Limitations

Payment, refund, and email are simulated. No card network or mail service is called.

The scheduler runs inside the API process. A separate worker is only in the production design.

There is no authentication, partial refund, order edit, or customer and product administration.

Integration tests clear the same local database the app uses. Seed must be run again afterward.

## Automated Tests

Integration tests are reserved for cases where a mistake costs money or breaks a promise to the shopper. Unit tests already prove the pricing and status rules. These tests check that those rules survive a real database commit.

A placed order stores the same total as the preview and does not change stock. Otherwise the shopper pays a different amount from the one they saw, and the shop loses track of inventory. An unknown email, an unsupported country, a missing price in the customer's currency, a duplicate product, or a quantity above stock does not create an order. Those are sales the shop must not make.

## Production readiness

Ship the React app as static files and the NestJS API as its own service behind HTTPS. Put Postgres on a managed database, run migrations as a release step, and take backups. Keep DATABASE_URL and provider credentials outside the repository.

Run expiry and confirmation delivery in one worker process, not inside every API replica. 

Replace the simulated payment with a provider. The API should create the charge, accept a webhook, and treat a repeated webhook as the same result. Replace the no-op mail sender with a real provider, still after the payment transaction. A failed send retries from the confirmation row and does not change paid.

Add health checks, structured logs, and an alert when confirmations stay waiting or become undelivered. Restrict CORS to the real site origin. The order list is public and an email is enough to place an order, so production needs authentication before customer data is exposed.

Do not point integration tests at the production database. They clear every order and product.

## AI-Assisted Development

I used Cursor as the coding assistant and Git Speckit to keep the work tied to a written spec, plan, and task list. I set the rules myself in the project constitution, including NestJS, Jest, and the clean-code limits. The assistant drafted plans, code, and tests. I reviewed the result, ran the app, and sent corrections when the behaviour or the wording was wrong.

For requirements and planning I did not ask for a NestJS rewrite in one step. I updated the constitution, then ran /speckit.plan with an explicit constraint: migrate only the Node backend, and leave the React app, the database schema, and the REST paths and response shapes unchanged.

For implementation I ran /speckit.implement only after that review. Earlier prompts were smaller and checked against the running app: extract named types and strict status unions, move each React list item into its own file, expand the seed catalog to 10 products, and fix checkout layout, stock limits, and the order table.

I asked it to justify the integration tests as business risks, not as a coverage list. 


