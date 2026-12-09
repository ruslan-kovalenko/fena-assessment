# Implementation Plan: Orders Module

**Branch**: `001-orders-module` | **Date**: 2026-12-08 | **Spec**: [spec.md](./spec.md)

**Input**: Feature specification from `/specs/001-orders-module/spec.md`, plus the NestJS migration required by Constitution v1.2.0.

## Summary

Shoppers browse seeded products, place an order for an existing customer email, review discount and tax, simulate payment, and fully refund a paid order. Unpaid orders expire ten minutes after creation, and a confirmation is delivered after payment without delaying that payment.

The React frontend, Postgres schema, and REST paths and response shapes stay as they are. The Node.js and TypeScript API and worker move onto NestJS. Financial rules remain pure functions. Payment, expiry, and refund keep conditional updates so concurrent requests and the scheduled worker agree on one final state. No cloud services or third-party payment or email providers are used.

## Technical Context

**Language/Version**: Node.js 20 and TypeScript. NestJS for the backend. React 18 for the UI.

**Primary Dependencies**: Existing production: `pg`, `react`, `react-dom`. Added for this migration, each named under Principle IV before install:

| Package | Role |
| --- | --- |
| `@nestjs/core`, `@nestjs/common`, `@nestjs/platform-express` | Module boundaries, dependency injection, controllers, exception filters, and process lifecycle. Express is the HTTP adapter only. |
| `reflect-metadata`, `rxjs` | Required by NestJS decorators and its internal observable types. They are not used as a second application style. |
| `@nestjs/schedule` | Declarative `@Cron` jobs for unpaid-order expiry and due confirmation delivery, replacing the hand-rolled `setInterval`. |
| `@nestjs/testing` | Dev-only. Builds an isolated Nest testing module so Jest can unit-test providers with mocks. |
| `class-validator`, `class-transformer` | DTO checks at the controller boundary so illegal payloads become the existing 400 codes before a service runs. |

Dev dependencies that stay: `typescript`, `jest`, `ts-jest`, `vite`, `@vitejs/plugin-react`, `@testing-library/react`, `@testing-library/jest-dom`, and the matching `@types` packages. Jest is not replaced.

**Storage**: Postgres, run locally with Docker Compose. Existing SQL migrations stay. No ORM. `pg` remains the driver inside `DatabaseModule`.

**Testing**: Jest remains the only runner. Pure domain unit tests stay database-free. Nest providers and controllers gain unit tests through `@nestjs/testing`. Integration tests still use a real Postgres database and call worker services with an explicit timestamp. Frontend Jest tests are not rewritten for this migration.

**Target Platform**: Local developer machine. The API process stays stateless so more than one instance can share one database. No deployment or hosted infrastructure.

**Project Type**: Web application (NestJS API process and React UI). The expiry and confirmation jobs run inside the Nest process via `@nestjs/schedule`. They are not a third product.

**Performance Goals**: The payment response returns before confirmation delivery finishes. A shopper who knows an email can place an order in under 3 minutes. Expiry and confirmation retry occur without an open page and without an API request.

**Constraints**: Integer minor units only. Spec status names. Orders only for `GB` and `IE`. No real payment provider, no real email delivery, no customer or product editing, no partial refunds. Do not change React code, endpoint paths, or JSON response shapes. Methods stay under 30 lines, with strict union types, named domain types, and blank lines around loops and multi-branch conditionals. Backend Jest unit tests must be migrated and pass before the migration is complete.

**Scale/Scope**: Local seed data and the orders those customers place. Module boundaries and row claims are shaped so later load can add API instances without a rewrite.

## Constitution Check

*GATE: Must pass before Phase 0 research. Re-check after Phase 1 design.*

| Principle | Gate | Result |
| --- | --- | --- |
| I. Clean code | Domain functions stay pure. Nest services delegate to helpers under 30 lines. Controllers do not contain pricing or SQL. Union types and named types stay. | Pass |
| II. Simple UX | The React screens are unchanged. Server messages stay the error text the UI already shows. | Pass |
| III. Responsive design | No frontend layout change. The same React UI remains the product at every viewport. | Pass |
| IV. Minimal dependencies | Each Nest package in Technical Context names a behavior Node, TypeScript, React, and `pg` do not already provide. `class-validator` and `class-transformer` are included because controller DTO checks are required to keep the current 400 codes. Dev-only `@nestjs/testing` stays out of production dependencies. | Pass |
| V. Jest unit testing | Jest stays the runner. Existing domain unit tests remain. Provider and controller tests use `@nestjs/testing` and must pass. Frontend unit tests are unchanged and must still pass. Dropping a unit test to fit Nest is forbidden. | Pass |

No gate failed. Phase 0 may proceed.

## Project Structure

### Documentation (this feature)

```text
specs/001-orders-module/
├── plan.md
├── research.md
├── data-model.md
├── quickstart.md
├── contracts/
│   ├── http-api.md
│   ├── worker.md
│   └── ui.md
└── tasks.md             # created later by /speckit-tasks
```

### Source Code (repository root)

```text
backend/
├── src/
│   ├── main.ts                 # Nest bootstrap, port 3000, same CORS headers
│   ├── app.module.ts
│   ├── database/               # DatabaseModule: pool, transactions, migrations, seed
│   ├── catalog/                # CatalogModule: product and customer repository and reads
│   ├── orders/                 # OrdersModule: order repository, preview, place, list, detail
│   ├── payments/               # PaymentsModule: simulate payment and full refund
│   ├── notifications/          # NotificationsModule: confirmation outbox and sender
│   ├── expiration/             # ExpirationModule: @Cron unpaid expiry
│   ├── domain/                 # pure money, coupon, and state functions
│   └── http/                   # exception filter mapping the current error body
├── migrations/                 # unchanged
├── seed/data.ts                # unchanged records
└── tests/
    ├── unit/
    └── integration/
frontend/                       # not modified by this migration
docker-compose.yml
```

**Structure Decision**: One Nest application replaces `node:http` routes and the separate `setInterval` worker. Six modules match the boundaries below. Domain functions still import neither Nest nor `pg`, so the financial unit tests do not need a database or a Nest testing module.

### Module boundaries

1. **DatabaseModule** owns the `pg` pool, transaction helpers, the migrations entry, and the seed runner. Feature modules own their SQL repositories and receive the pool through dependency injection. They do not open their own pools.
2. **CatalogModule** owns the product and customer repository and exposes read-only `GET /products` and `GET /customers/lookup`. It does not place orders or change stock.
3. **OrdersModule** owns the order repository, preview, placement, listing, and detail. Pricing, VAT, and coupon decisions stay pure domain functions called by the order service. It does not mark payments or send email.
4. **PaymentsModule** owns `POST /orders/{id}/payments` and `POST /orders/{id}/refund`. State-machine guards and `FOR UPDATE` or conditional updates stay here so two successes or a payment racing expiry cannot both commit.
5. **NotificationsModule** owns the confirmation outbox, `POST /orders/{id}/confirmation`, and delivery of due emails. A sender failure updates only the confirmation row. It never rolls back `paid`.
6. **ExpirationModule** owns the `@Cron` job that marks `awaiting_payment` orders older than 10 minutes as `expired`. The job calls the same expiry service the integration tests call with an explicit `asOf`.

## Post-Design Constitution Check

Reviewed after [research.md](./research.md), [data-model.md](./data-model.md), and [contracts/](./contracts/).

| Principle | Post-design result |
| --- | --- |
| I. Clean code | Repositories remain the only SQL boundary. Controllers map DTOs and status codes. The UI does not recompute tax. |
| II. Simple UX | [contracts/ui.md](./contracts/ui.md) is unchanged. The payment response still returns before delivery finishes. |
| III. Responsive design | No screen or stylesheet change is in this migration. [quickstart.md](./quickstart.md) still checks phone and desktop widths. |
| IV. Minimal dependencies | Nest packages are limited to the table in Technical Context. The outbox and row claims stay in Postgres. No ORM, mailer, or payment SDK is added. |
| V. Jest unit testing | Domain unit tests stay mandatory. Nest provider tests use `@nestjs/testing` and Jest. Integration and race tests still use Jest against Postgres. A failing unit test still blocks the change. |

No new violations.

## Complexity Tracking

No constitution violations require justification. The NestJS dependency set is an allowed addition under Principle IV because Constitution v1.2.0 requires NestJS and each package's purpose is recorded above before installation.
