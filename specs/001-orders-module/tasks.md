# Tasks: Orders Module — NestJS Backend Migration

**Input**: Design documents from `/specs/001-orders-module/`

**Prerequisites**: plan.md (required), spec.md (required for user stories), research.md, data-model.md, contracts/

**Tests**: Backend Jest unit tests are required by the user request and by Constitution Principle V. Write each new Nest provider test first and confirm it fails before the implementation that makes it pass. Do not drop or narrow existing domain unit tests. Retarget the existing Postgres integration tests onto Nest and keep them passing. Do not modify the React frontend. The frontend Jest suite must still pass before the migration is complete.

**Organization**: Tasks are grouped by user story so each story can be migrated and tested on its own. This list replaces the completed initial-implementation checklist. It rewrites only the backend onto NestJS. Paths, status codes, and JSON shapes in `specs/001-orders-module/contracts/http-api.md` stay frozen.

## Format: `[ID] [P?] [Story] Description`

- **[P]**: Can run in parallel (different files, no dependencies)
- **[Story]**: Which user story this task belongs to (e.g., US1, US2, US3)
- Include exact file paths in descriptions

## Path Conventions

- **Web app**: `backend/src/`, `frontend/src/`
- Paths below follow `specs/001-orders-module/plan.md`
- Frontend files are out of scope

## Phase 1: Setup (Shared Infrastructure)

**Purpose**: Add NestJS to the existing backend without touching React

- [X] T001 Add production dependencies `@nestjs/core`, `@nestjs/common`, `@nestjs/platform-express`, `@nestjs/schedule`, `reflect-metadata`, `rxjs`, `class-validator`, and `class-transformer`, and devDependency `@nestjs/testing`, to `backend/package.json` (keep `pg`; do not add an ORM or a mailer)
- [X] T002 [P] Enable `experimentalDecorators` and `emitDecoratorMetadata` in `backend/tsconfig.json`, and keep `backend/jest.config.js` on `ts-jest` with `testMatch` covering `backend/tests/unit/**/*.test.ts`
- [X] T003 [P] Create Nest module directories `backend/src/database/`, `backend/src/catalog/`, `backend/src/orders/`, `backend/src/payments/`, `backend/src/notifications/`, `backend/src/expiration/`, and `backend/src/http/` as specified in `specs/001-orders-module/plan.md`

---

## Phase 2: Foundational (Blocking Prerequisites)

**Purpose**: Shared Nest bootstrap, database access, and the frozen error body

**⚠️ CRITICAL**: No user story work can begin until this phase is complete

- [X] T004 [P] Write a failing Jest unit test in `backend/tests/unit/http-exception.filter.test.ts` that expects `{ error: { code, message } }` for an `HttpError` and a 400 `VALIDATION_ERROR` when the JSON cannot be read, preserving the code already returned by `backend/src/http/server.ts` and listed in `specs/001-orders-module/contracts/http-api.md`
- [X] T005 [P] Move `backend/src/db/pool.ts`, `backend/src/db/migrate.ts`, and `backend/src/db/seed.ts` into `backend/src/database/database.provider.ts`, `backend/src/database/migrate.ts`, and `backend/src/database/seed.ts`, and expose the pool from `backend/src/database/database.module.ts`, still using `DATABASE_URL` or `postgres://postgres:postgres@localhost:5432/orders`, with no schema change
- [X] T006 [P] Add a global `ValidationPipe` in `backend/src/http/validation.pipe.ts` that uses `class-validator` and `class-transformer` and maps DTO failures to the existing 400 error body
- [X] T007 Implement `backend/src/http/http-exception.filter.ts` so Nest's default error JSON is never returned (depends on T004)
- [X] T008 Create `backend/src/app.module.ts` and `backend/src/main.ts` that listen on `PORT` or 3000, register the filter and validation pipe, enable the same CORS headers as `backend/src/http/server.ts` (`access-control-allow-origin: *`, methods `GET,POST,OPTIONS`, header `content-type`), and import `ScheduleModule.forRoot()` from `@nestjs/schedule` (depends on T005, T006, T007)
- [X] T009 Keep pure domain modules `backend/src/domain/money.ts`, `backend/src/domain/coupon.ts`, `backend/src/domain/payment.ts`, `backend/src/domain/confirmation.ts`, `backend/src/domain/place-order.ts`, and `backend/src/domain/types.ts` free of Nest and `pg` imports so `backend/tests/unit/money.test.ts`, `backend/tests/unit/coupon.test.ts`, `backend/tests/unit/payment-transitions.test.ts`, and `backend/tests/unit/confirmation-attempts.test.ts` still run without a testing module

**Checkpoint**: Foundation ready — user story implementation can now begin

---

## Phase 3: User Story 1 - Place an order and review what is owed (Priority: P1) 🎯 MVP

**Goal**: Nest `CatalogModule` and `OrdersModule` serve product lookup, customer lookup, preview, and placement with the current totals and `awaiting_payment` / `unpaid` result

**Independent Test**: Using a known customer email and an in-range quantity of a priced product, place an order with no coupon and no payment. The saved order shows the lines, tax, and total, and can be reviewed on its own.

### Tests for User Story 1 ⚠️

> **NOTE: Write these tests FIRST, ensure they FAIL before implementation**

- [X] T010 [P] [US1] Add a failing Jest unit test in `backend/tests/unit/catalog.service.test.ts` that, with a mocked repository, expects `GET /products` fields `id`, `name`, `shortDescription`, `category`, `inStock`, `allowSellingWhenOutOfStock`, and `prices`, and expects lookup to trim and lowercase email per `specs/001-orders-module/contracts/http-api.md`
- [X] T011 [P] [US1] Add a failing Jest unit test in `backend/tests/unit/orders.service.test.ts` that previews and places an order with no coupon for delivery country `GB` (20 percent VAT) and `order_currency` `GBP`, asserts `orderStatus` `awaiting_payment` and `paymentStatus` `unpaid`, asserts `CUSTOMER_NOT_FOUND` stores nothing, and refuses `COUNTRY_NOT_SUPPORTED`, `PRICE_MISSING`, `EMPTY_ORDER`, `INVALID_QUANTITY`, and `INSUFFICIENT_STOCK`, while accepting a quantity above stock when the product allows selling when none remain

### Implementation for User Story 1

- [X] T012 [P] [US1] Create `backend/src/orders/dto/order-input.dto.ts` and `backend/src/catalog/dto/lookup-query.dto.ts` with named types only: `quantity` is an integer of at least 1, `productId` is required, and duplicate `productId` values are rejected as `DUPLICATE_PRODUCT`
- [X] T013 [US1] Implement `backend/src/catalog/catalog.repository.ts` and `backend/src/catalog/catalog.service.ts` for read-only customers (`delivery_country` text `GB` or `IE`; `order_currency` text `GBP` or `EUR`; email unique on `lower(trim(email))`) and products (depends on T010)
- [X] T014 [US1] Implement `backend/src/catalog/catalog.controller.ts` and `backend/src/catalog/catalog.module.ts` for `GET /products` and `GET /customers/lookup` (depends on T013)
- [X] T015 [US1] Implement `backend/src/orders/orders.repository.ts` to insert `orders` and `order_lines` and to read one order by id, keeping `quantity` integer `>= 1` and money fields as integers in minor units (depends on T011)
- [X] T016 [US1] Implement `backend/src/orders/orders.service.ts` by moving preview and place from `backend/src/orders/service.ts` into helpers under 30 lines that call `backend/src/domain/money.ts` and `backend/src/domain/place-order.ts` (depends on T012, T015)
- [X] T017 [US1] Implement `backend/src/orders/orders.controller.ts` and `backend/src/orders/orders.module.ts` for `POST /orders/preview` (writes nothing), `POST /orders` (201), and `GET /orders/:id` (404 `ORDER_NOT_FOUND`), then register `CatalogModule` and `OrdersModule` in `backend/src/app.module.ts` (depends on T014, T016)

**Checkpoint**: User Story 1 works on Nest without coupons, payment, or email

---

## Phase 4: User Story 2 - Apply an eligible discount (Priority: P2)

**Goal**: The same order preview and placement apply one customer coupon before tax

**Independent Test**: Place an order with one eligible code and confirm the review reduces only the qualifying lines. A second check with an expired or mismatched code refuses the order.

### Tests for User Story 2 ⚠️

- [X] T018 [US2] Add failing cases to `backend/tests/unit/orders.service.test.ts` after T011 for an unexpired `electronics` code (only electronics lines discounted; furniture not; tax after discount), a null category code (every line discounted), and refusals `COUPON_EXPIRED`, `COUPON_NOT_FOUND`, `COUPON_NO_ELIGIBLE_LINES`, and `COUPON_INVALID_PERCENTAGE`

### Implementation for User Story 2

- [X] T019 [US2] Extend `backend/src/orders/orders.service.ts` and `backend/src/catalog/catalog.repository.ts` so a code is compared after trim, capital letters matter, `discount_percentage` is an integer 0 through 100 inclusive, and `category` is `furniture`, `electronics`, or null, using `backend/src/domain/coupon.ts` (depends on T018)

**Checkpoint**: User Stories 1 and 2 both work independently

---

## Phase 5: User Story 3 - Simulate payment and automatic expiry (Priority: P3)

**Goal**: Nest `PaymentsModule` simulates success and failure, and `ExpirationModule` expires unpaid orders 10 minutes after creation

**Independent Test**: Place an order, record two failed attempts and then a successful one before 10 minutes, and confirm it is paid. Place a second order and confirm that 10 minutes after creation the payment is expired without a page left open. `expired_at` is creation time plus 10 minutes.

### Tests for User Story 3 ⚠️

- [X] T020 [P] [US3] Add a failing Jest unit test in `backend/tests/unit/payments.service.test.ts` with a mocked repository: failure keeps `awaiting_payment` and sets payment `failed`; a second failure is allowed; success before the deadline sets both statuses to `paid`; a success at or after the deadline returns 409 and does not insert a confirmation; a payable total of zero still requires that success before the order is paid
- [X] T021 [P] [US3] Add a failing Jest unit test in `backend/tests/unit/expiration.service.test.ts` that selects `awaiting_payment` rows whose `created_at + 10 minutes` is less than or equal to `asOf`, sets order and payment to `expired`, and sets `expired_at` to `created_at + 10 minutes`

### Implementation for User Story 3

- [X] T022 [US3] Implement `backend/src/payments/payments.service.ts`, `backend/src/payments/payments.controller.ts`, and `backend/src/payments/payments.module.ts` for `POST /orders/:id/payments` with body `{ "outcome": "success" | "failure" }`, using `backend/src/domain/payment.ts` and a row lock so a paid or expired row is not updated twice (depends on T020)
- [X] T023 [US3] Implement `backend/src/expiration/expiration.service.ts`, `backend/src/expiration/expiration.cron.ts`, and `backend/src/expiration/expiration.module.ts` with `@Cron(CronExpression.EVERY_SECOND)` calling the expiry service with `new Date()`, and register `ExpirationModule` in `backend/src/app.module.ts` (depends on T021)

**Checkpoint**: Payment simulation and unpaid expiry work without waiting on email

---

## Phase 6: User Story 4 - Send confirmation without blocking payment (Priority: P4)

**Goal**: Nest `NotificationsModule` owns the confirmation outbox and retry so a sender failure never changes `paid`

**Independent Test**: Pay an order, leave the confirmation waiting, and see it become delivered while the order stays paid. Simulate a delivery failure and see the next attempt one minute later. Four simulated failures end as `undelivered` with the order still paid.

### Tests for User Story 4 ⚠️

- [X] T024 [P] [US4] Add a failing Jest unit test in `backend/tests/unit/notifications.service.test.ts` that expects a successful payment response to include confirmation `waiting` before send, the message addressed to the customer email and containing the order reference, customer name, delivery country, currency, each product with quantity and tax-exclusive price, discounts, tax, and the total payable, a sender throw to leave order and payment `paid`, a retry `next_attempt_at` of `asOf + 1 minute` while `attempt_count` would remain below 4, and status `undelivered` on the fourth failure

### Implementation for User Story 4

- [X] T025 [US4] Implement `backend/src/notifications/notifications.service.ts`, `backend/src/notifications/email-sender.ts`, `backend/src/notifications/notifications.controller.ts`, and `backend/src/notifications/notifications.module.ts` for `POST /orders/:id/confirmation` with `{ "outcome": "success" | "failure" }`, allowed only while confirmation status is `waiting` (`waiting`, `delivered`, or `undelivered`; `attempt_count` integer 0 through 4) (depends on T024)
- [X] T026 [US4] Add `backend/src/notifications/notifications.cron.ts` with `@Cron(CronExpression.EVERY_SECOND)` calling `deliverDueConfirmations(asOf)`, and insert the initial `waiting` confirmation inside the payment transaction in `backend/src/payments/payments.service.ts` without awaiting the sender (depends on T022, T025)

**Checkpoint**: Payment stays committed when email delivery fails

---

## Phase 7: User Story 5 - Refund a paid order in full (Priority: P5)

**Goal**: A paid order can be refunded once; partial refunds are not offered

**Independent Test**: Pay an order, request one full refund, and see the refunded status. Requesting a refund on an unpaid, expired, or already refunded order is refused.

### Tests for User Story 5 ⚠️

- [X] T027 [P] [US5] Add a failing case in `backend/tests/unit/payments.service.test.ts` that refunds only when order status is `paid` and payment status is `paid`, sets both to `refunded`, returns 409 `REFUND_NOT_ALLOWED` otherwise, and leaves the confirmation row unchanged

### Implementation for User Story 5

- [X] T028 [US5] Add `POST /orders/:id/refund` to `backend/src/payments/payments.controller.ts` and `backend/src/payments/payments.service.ts` using a conditional update (`WHERE order_status = 'paid' AND payment_status = 'paid'`) (depends on T027)

**Checkpoint**: Full refund works and cannot run twice

---

## Phase 8: User Story 6 - Review previous orders and take the next action (Priority: P6)

**Goal**: `GET /orders` returns the same list shape the React order table already reads

**Independent Test**: Create several orders in different statuses and open the list. Each row has reference, email, creation time, order status, payment status, and total, newest first.

### Tests for User Story 6 ⚠️

- [X] T029 [P] [US6] Add a failing Jest unit test in `backend/tests/unit/orders-list.service.test.ts` that expects newest `created_at` first and each item to include `id`, `reference`, `email`, `createdAt`, `orderStatus`, `paymentStatus`, `payableMinor`, and `currency`

### Implementation for User Story 6

- [X] T030 [US6] Add `GET /orders` to `backend/src/orders/orders.controller.ts` and `backend/src/orders/orders.repository.ts`, ordered by `created_at DESC`, without changing the detail payload from T017 (depends on T029)

**Checkpoint**: All six stories are served by Nest controllers

---

## Phase 9: Polish & Cross-Cutting Concerns

**Purpose**: Point the Postgres tests at Nest, remove the legacy backend entry points, and prove both Jest suites

- [X] T031 Retarget `backend/tests/integration/helpers.ts`, `backend/tests/integration/expiry.test.ts`, `backend/tests/integration/confirmation.test.ts`, and `backend/tests/integration/payment-race.test.ts` so they import the pool from `backend/src/database/database.provider.ts`, boot the Nest app from `backend/src/main.ts`, and call expiry and delivery with an explicit `asOf` instead of `backend/src/http/server.ts`, `backend/src/worker/expire.ts`, and `backend/src/worker/deliver.ts` (keep `backend/jest.integration.js` on Jest)
- [X] T032 Delete obsolete legacy files `backend/src/index.ts`, `backend/src/http/server.ts`, `backend/src/http/errors.ts`, `backend/src/orders/service.ts`, `backend/src/clock.ts`, `backend/src/worker/index.ts`, `backend/src/worker/deliver.ts`, `backend/src/worker/expire.ts`, and `backend/src/worker/email-sender.ts` after T031 and every other call site point at Nest providers (keep `backend/src/domain/`, `backend/src/database/`, and `backend/migrations/`)
- [X] T033 Update `backend/package.json` scripts `start`, `migrate`, and `seed` to run the Nest build (`dist/src/main.js`, `backend/src/database/migrate.ts`, and `backend/src/database/seed.ts`), and update `scripts/dev.js` so it starts that one backend process plus the existing frontend dev server and does not spawn `dist/src/worker/index.js` (depends on T032)
- [X] T034 Run `npm test --prefix backend` and fix failing backend Jest unit tests until the suite passes, including `backend/tests/unit/money.test.ts`, `backend/tests/unit/coupon.test.ts`, `backend/tests/unit/payment-transitions.test.ts`, `backend/tests/unit/confirmation-attempts.test.ts`, and the new Nest provider tests (depends on T033)
- [X] T035 Run `npm run test:integration --prefix backend` and fix failures until order creation, coupons, expiry at a timestamp, confirmation delivery, refunds, the order list, and the payment race all pass (depends on T031, T034)
- [X] T036 Run `npm test --prefix frontend` and keep the React Jest suite passing without editing `frontend/` (depends on T033)
- [X] T037 [P] Confirm `git diff -- frontend` is empty and `specs/001-orders-module/quickstart.md` still describes port 3000, `npm test`, `npm run test:integration`, and timestamp-driven expiry rather than a ten-minute wait

---

## Dependencies & Execution Order

### Phase Dependencies

- **Setup (Phase 1)**: No dependencies — can start immediately
- **Foundational (Phase 2)**: Depends on Setup completion — BLOCKS all user stories
- **User Stories (Phase 3+)**: All depend on Foundational phase completion
  - Then proceed in priority order P1 → P6, or in parallel where noted
- **Polish (Phase 9)**: Depends on all six user stories

### User Story Dependencies

- **User Story 1 (P1)**: Starts after Foundational — no dependency on other stories
- **User Story 2 (P2)**: Starts after User Story 1 order service exists — coupon behavior is testable with preview only
- **User Story 3 (P3)**: Starts after User Story 1 persistence — does not need a coupon
- **User Story 4 (P4)**: Starts after User Story 3 payment success inserts the waiting confirmation
- **User Story 5 (P5)**: Starts after User Story 3 paid status exists
- **User Story 6 (P6)**: Starts after User Story 1 can persist an order — list does not require payment

### Within Each User Story

- Tests MUST be written and FAIL before implementation
- Repositories before services
- Services before controllers
- Story complete before the next priority when working alone

### Parallel Opportunities

- T002 and T003 can run in parallel after T001 starts
- T004, T005, and T006 can run in parallel
- T010 and T011 can run in parallel; T012 can run with them
- T018 edits `backend/tests/unit/orders.service.test.ts` after T011 finishes
- T020 and T021 can run in parallel
- T024 can run in parallel with T020 once the payment contract is clear
- T027 and T029 can run in parallel after their modules exist
- T037 can run any time and must stay true

---

## Parallel Example: User Story 1

```bash
# Failing tests and the DTO file together:
Task: "Add a failing Jest unit test in backend/tests/unit/catalog.service.test.ts"
Task: "Add a failing Jest unit test in backend/tests/unit/orders.service.test.ts"
Task: "Create backend/src/orders/dto/order-input.dto.ts and backend/src/catalog/dto/lookup-query.dto.ts"

# Then repositories, then services, then controllers (sequential)
```

---

## Implementation Strategy

### MVP First (User Story 1 Only)

1. Complete Phase 1: Setup
2. Complete Phase 2: Foundational
3. Complete Phase 3: User Story 1
4. **STOP and VALIDATE**: `npm test --prefix backend` for catalog and order placement with no coupon
5. Demo preview and place against the unchanged React app

### Incremental Delivery

1. Setup + Foundational → Nest boots on port 3000 with the frozen error body
2. User Story 1 → place and review an order
3. User Story 2 → coupons
4. User Story 3 → payment and expiry cron
5. User Story 4 → confirmation outbox
6. User Story 5 → full refund
7. User Story 6 → order list
8. Polish → retarget integration tests, delete the `node:http` server and `setInterval` worker, then pass backend unit tests, integration tests, and the frontend Jest suite

### Parallel Team Strategy

1. Team completes Setup + Foundational together
2. Once Foundational is done:
   - Developer A: User Story 1, then User Story 2
   - Developer B: User Story 3, then User Story 5
   - Developer C: User Story 4 after the first paid-path hook from Developer B; User Story 6 after User Story 1
3. One person runs Phase 9 so legacy files are removed only once

---

## Notes

- [P] tasks = different files, no dependencies
- [Story] label maps the task to a user story for traceability
- Do not change `frontend/` or the JSON contracts in `specs/001-orders-module/contracts/http-api.md`
- Methods stay under 30 lines; use the strict unions in `backend/src/domain/types.ts`; put a blank line around loops and multi-branch conditionals
- Verify new Jest tests fail before implementing
- Commit after each task or logical group
