# Implementation Plan: Orders Module

**Branch**: `001-orders-module` | **Date**: 2026-12-07 | **Spec**: [spec.md](./spec.md)

**Input**: Feature specification from `/specs/001-orders-module/spec.md`

## Summary

Shoppers browse seeded products, place an order for an existing customer email, review discount and tax, simulate payment, and fully refund a paid order. Unpaid orders expire ten minutes after creation, and a confirmation is delivered after payment without delaying that payment.

The local system is three processes: a Node.js and TypeScript API, a worker, and a React app. Postgres stores customers, products, orders, and a confirmation outbox. Financial rules are pure functions tested with Jest. Payment, expiry, and refund use conditional updates so concurrent requests and the worker agree on one final state. No cloud services or third-party payment or email providers are used.

## Technical Context

**Language/Version**: Node.js 20 and TypeScript. React 18 for the UI.

**Primary Dependencies**: Production: `pg`, `react`, `react-dom`. Dev: `typescript`, `jest`, `ts-jest`, `vite`, `@vitejs/plugin-react`, `@testing-library/react`, `@testing-library/jest-dom`, and the matching `@types` packages. Each is justified in [research.md](./research.md).

**Storage**: Postgres, run locally with Docker Compose. SQL migrations in the repo. No ORM.

**Testing**: Jest for unit, integration, and concurrency tests. Integration tests use a real Postgres database. Worker tests pass an explicit timestamp.

**Target Platform**: Local developer machine. The API is stateless so more than one instance can share one database. No deployment or hosted infrastructure.

**Project Type**: Web application (API, worker, and React UI).

**Performance Goals**: The payment response returns before confirmation delivery finishes. A shopper who knows an email can place an order in under 3 minutes. Expiry and confirmation retry occur without an open page and without an API request.

**Constraints**: Integer minor units only. Spec status names. Orders only for `GB` and `IE`. No real payment provider, no real email delivery, no customer or product editing, no partial refunds. Visual polish is secondary to clear actions and a layout that works on phone, tablet, and desktop.

**Scale/Scope**: Local seed data and the orders those customers place. The schema and worker claims are shaped so later load can add API instances and workers without a rewrite.

## Constitution Check

*GATE: Must pass before Phase 0 research. Re-check after Phase 1 design.*

| Principle | Gate | Result |
| --- | --- | --- |
| I. Clean code | Money, state changes, HTTP, and SQL live in separate modules. Names match the spec statuses. | Pass |
| II. Simple UX | Four screens, one primary action each. Server messages are shown as the error text. | Pass |
| III. Responsive design | One React UI. Layout reflows. No second mobile app. | Pass |
| IV. Minimal dependencies | Production dependencies are `pg`, `react`, and `react-dom`. HTTP, scheduling, and the outbox use Node and Postgres. | Pass |
| V. Jest unit testing | Jest is the only runner. Pure domain unit tests cover money and transitions on the backend. React unit tests cover actions and displayed totals. Integration tests are additional and do not replace those unit tests. | Pass |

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
│   ├── domain/          # money, coupons, state transitions
│   ├── db/              # pool and SQL
│   ├── orders/          # repository and application service
│   ├── http/            # node:http routes
│   ├── worker/          # expiry and confirmation delivery
│   └── clock.ts
├── migrations/
├── seed/data.ts
└── tests/
    ├── unit/
    └── integration/
frontend/
├── src/
│   ├── pages/           # catalog, checkout, order detail, order list
│   ├── api/
│   └── styles.css
└── tests/unit/
docker-compose.yml
```

**Structure Decision**: Web application split into `backend` and `frontend`. The worker is a second Node entry point under `backend/src/worker`, not a third deployed product. Domain functions have no HTTP or SQL imports, so the financial unit tests do not need a database.

## Post-Design Constitution Check

Reviewed after [research.md](./research.md), [data-model.md](./data-model.md), and [contracts/](./contracts/).

| Principle | Post-design result |
| --- | --- |
| I. Clean code | Repositories are the only SQL boundary. The UI does not recompute tax. |
| II. Simple UX | [contracts/ui.md](./contracts/ui.md) keeps one primary action per screen and shows the payment result before delivery finishes. |
| III. Responsive design | The same four screens are specified at phone and desktop widths in [quickstart.md](./quickstart.md). |
| IV. Minimal dependencies | The outbox, row claims, and worker poll add no runtime package. |
| V. Jest unit testing | Unit tests remain mandatory for rounding, VAT, coupons, and React actions. Integration and race tests also use Jest against Postgres. A failing unit test still blocks the change. |

No new violations.

## Complexity Tracking

No constitution violations require justification.
