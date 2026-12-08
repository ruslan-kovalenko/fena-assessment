# Tasks: Orders Module

**Input**: Design documents from `/specs/001-orders-module/`

**Prerequisites**: plan.md (required), spec.md (required for user stories), research.md, data-model.md, contracts/

**Tests**: Jest unit tests, Postgres integration tests, and concurrency tests are required by the plan and the constitution. Write each story's tests first and confirm they fail before implementation.

**Organization**: Tasks are grouped by user story so each story can be implemented and tested on its own.

## Format: `[ID] [P?] [Story] Description`

- **[P]**: Can run in parallel (different files, no dependencies)
- **[Story]**: Which user story this task belongs to (e.g., US1, US2, US3)
- Include exact file paths in descriptions

## Path Conventions

- **Web app**: `backend/src/`, `frontend/src/`
- Paths below follow `specs/001-orders-module/plan.md`

## Phase 1: Setup (Shared Infrastructure)

**Purpose**: Project initialization and basic structure

- [X] T001 Create `backend/src/domain/`, `backend/src/db/`, `backend/src/orders/`, `backend/src/http/`, `backend/src/worker/`, `backend/migrations/`, `backend/seed/`, `backend/tests/unit/`, `backend/tests/integration/`, `frontend/src/pages/`, `frontend/src/api/`, and `frontend/tests/unit/` as specified in `specs/001-orders-module/plan.md`
- [X] T002 [P] Create `backend/package.json` with production dependency `pg` and devDependencies `typescript`, `jest`, `ts-jest`, `@types/pg`, and `@types/node`
- [X] T003 [P] Create `frontend/package.json` with production dependencies `react` and `react-dom` and devDependencies `typescript`, `jest`, `ts-jest`, `vite`, `@vitejs/plugin-react`, `@testing-library/react`, `@testing-library/jest-dom`, `@types/react`, and `@types/react-dom`
- [X] T004 [P] Add `docker-compose.yml` for local Postgres and `.env.example` with `DATABASE_URL` as described in `specs/001-orders-module/quickstart.md`
- [X] T005 Add `backend/tsconfig.json` and `backend/jest.config.js` so `npm test` runs TypeScript unit tests without Postgres
- [X] T006 [P] Add `frontend/tsconfig.json`, `frontend/vite.config.ts`, and `frontend/jest.config.js` for the React dev server and React unit tests
- [X] T007 Add root `package.json` scripts `migrate`, `seed`, `test`, `test:integration`, and `dev` matching `specs/001-orders-module/quickstart.md`

---

## Phase 2: Foundational (Blocking Prerequisites)

**Purpose**: Core infrastructure that MUST be complete before ANY user story can be implemented

**⚠️ CRITICAL**: No user story work can begin until this phase is complete

- [X] T008 Create the Postgres pool and migration runner in `backend/src/db/pool.ts` and `backend/src/db/migrate.ts`
- [X] T009 [P] Add catalog tables in `backend/migrations/001_catalog.sql`: customer `id` text primary key, `name` text required, `email` text required and unique on `lower(trim(email))`, `delivery_country` text `GB` or `IE`, `order_currency` text `GBP` or `EUR`, `completed_orders_count` integer, `abandoned_orders_count` integer; discount code `customer_id` foreign key, `code` text, `expired` boolean, `discount_percentage` integer, `category` text or null constrained to `furniture`, `electronics`, or null; product `id` text primary key, `name` text, `short_description` text, `in_stock` integer, `allow_selling_when_out_of_stock` boolean, `category` text or null constrained to `furniture`, `electronics`, or null; product price unique on `(product_id, currency)`, `currency` text `GBP` or `EUR`, `amount_minor` integer at least 0
- [X] T010 [P] Add an injectable clock in `backend/src/clock.ts` that production sets to the current time and tests can replace
- [X] T011 [P] Add the JSON error body `{ "error": { "code", "message" } }` in `backend/src/http/errors.ts`, with 400 for validation, 404 for an unknown record, and 409 for an illegal action
- [X] T012 Add `backend/seed/data.ts` and `backend/src/db/seed.ts` to load the assessment's provided customers, discount codes, products, and prices. Do not invent customers. Refuse to seed when `backend/seed/data.ts` has no customers. Do not update `completed_orders_count` or `abandoned_orders_count`
- [X] T013 Add a `node:http` JSON server in `backend/src/http/server.ts` that uses `backend/src/http/errors.ts` and has no third-party router
- [X] T014 Add `backend/src/worker/index.ts` that polls about once a second and records the clock time. This task does not call `expireUnpaid` or `deliverDueConfirmations`. The payment story task that creates `backend/src/worker/expire.ts` is the first caller of `expireUnpaid`. The confirmation story task that wires `backend/src/worker/index.ts` is the first caller of `deliverDueConfirmations`

**Checkpoint**: Foundation ready - user story implementation can now begin in parallel

---

## Phase 3: User Story 1 - Place an order and review what is owed (Priority: P1) 🎯 MVP

**Goal**: Browse products, review a tax-exclusive total plus standard tax for an existing customer, and save the order as awaiting payment with no coupon and no payment

**Independent Test**: Using a known customer email and an in-range quantity of a priced product, place an order with no coupon and no payment. The saved order shows the lines, tax, and total, and can be reviewed on its own.

### Tests for User Story 1 ⚠️

> **NOTE: Write these tests FIRST, ensure they FAIL before implementation**

- [X] T015 [P] [US1] Write failing Jest unit tests in `backend/tests/unit/money.test.ts` for integer minor units, rounding of a positive amount `n` over divisor `d` by integer division of `n + d / 2` by `d`, GB tax at 20 percent, IE tax at 23 percent including a half minor unit that rounds away from zero, and `payable_minor` equal to `merchandise_minor - discount_minor + tax_minor` when discount is zero
- [X] T016 [P] [US1] Write failing Jest integration tests in `backend/tests/integration/create-order.test.ts` against Postgres for `POST /orders/preview`, `POST /orders`, and `GET /orders/{id}`: unknown email returns `CUSTOMER_NOT_FOUND` and stores nothing; quantity above `in_stock` returns `INSUFFICIENT_STOCK` unless `allow_selling_when_out_of_stock` is true; a repeated `productId` returns `DUPLICATE_PRODUCT`; a missing currency price returns `PRICE_MISSING`; an empty line list returns `EMPTY_ORDER`; a quantity that is not a whole number of at least 1 returns `INVALID_QUANTITY`; a delivery country other than `GB` or `IE` returns `COUNTRY_NOT_SUPPORTED`; a valid GB order is stored as order status `awaiting_payment` and payment status `unpaid`, keeps `created_at`, and does not change `in_stock`
- [X] T017 [P] [US1] Write failing React tests in `frontend/tests/unit/Checkout.test.tsx` that the checkout screen shows preview lines, zero discount, tax, and total from the server response without recomputing them, that a duplicate product selection tells the shopper to change the quantity on the existing line, and that the screen says the request is still finishing and to wait for the result while preview or place is in flight

### Implementation for User Story 1

- [X] T018 [P] [US1] Implement integer money functions in `backend/src/domain/money.ts` for line net `unit_price_minor * quantity`, half-away-from-zero rounding, GB 20 percent tax, IE 23 percent tax, and payable `merchandise_minor - discount_minor + tax_minor`
- [X] T019 [P] [US1] Implement placement checks in `backend/src/domain/place-order.ts`: email trim and case-insensitive match, `delivery_country` `GB` or `IE`, currency taken from the customer rather than inferred from the country, quantity a whole number of at least 1, one line per `product_id`, price required in the order currency, and stock refusal only when `allow_selling_when_out_of_stock` is false and quantity is above `in_stock`
- [X] T020 [US1] Add `backend/migrations/002_orders.sql` for orders and order lines: unique `reference` from a Postgres sequence; copied `customer_name`, `email`, `delivery_country`, `currency`; `order_status` constrained to `awaiting_payment`, `paid`, `expired`, `refunded`; `payment_status` constrained to `unpaid`, `failed`, `paid`, `expired`, `refunded`; integer totals `merchandise_minor`, `discount_minor`, `tax_minor`, `payable_minor`; `created_at` timestamptz; nullable `paid_at`, `expired_at`, `refunded_at`; nullable `coupon_code` text, nullable `coupon_category` text constrained to `furniture`, `electronics`, or null, and nullable `coupon_percentage` integer, all null when no discount code is applied; order line unique on `(order_id, product_id)` with copied `product_name` and `category`, `quantity` integer at least 1, `unit_price_minor`, `line_net_minor`, `discount_minor`, and `tax_minor`
- [X] T021 [US1] Implement insert and fetch in `backend/src/orders/repository.ts` so placement writes the order and lines once and does not update customer counters or product rows
- [X] T022 [US1] Implement preview and place in `backend/src/orders/place-order.ts` using `backend/src/domain/money.ts` and `backend/src/domain/place-order.ts`, with no coupon applied in this story
- [X] T023 [US1] Add `GET /products`, `GET /customers/lookup`, `POST /orders/preview`, `POST /orders`, and `GET /orders/{id}` in `backend/src/http/routes.ts` per `specs/001-orders-module/contracts/http-api.md`
- [X] T024 [P] [US1] Write a failing React test in `frontend/tests/unit/Catalog.test.tsx` that the catalog shows name, short description, category, available quantity, whether sale is allowed when none remain, and each tax-exclusive price, and that selecting a product already in the draft tells the shopper to change the quantity on the checkout screen
- [X] T025 [US1] Build the catalog primary action in `frontend/src/pages/Catalog.tsx`: show name, short description, category, stock, whether sale past stock is allowed, and each existing price, and refuse a second selection of the same product
- [X] T026 [P] [US1] Build checkout in `frontend/src/pages/Checkout.tsx`: email entry, quantity edit, line removal before placement, preview from `POST /orders/preview`, and place through `POST /orders`, showing the API `message` and next step on failure, and showing that the request is still finishing while preview or place is in flight
- [X] T027 [US1] Write a failing React test in `frontend/tests/unit/OrderDetail.test.tsx` that an `awaiting_payment` order shows products, quantities, zero discount, tax, total, and `created_at`, and offers no payment buttons
- [X] T028 [US1] Show the saved breakdown on `frontend/src/pages/OrderDetail.tsx` for an `awaiting_payment` order, including products, quantities, zero discount, tax, total, and `created_at`, with no payment buttons yet

**Checkpoint**: User Story 1 can be placed and reviewed with no coupon and no payment

---

## Phase 4: User Story 2 - Apply an eligible discount (Priority: P2)

**Goal**: Apply at most one customer discount code so only eligible lines are reduced before tax

**Independent Test**: Place an order with one eligible code and confirm the review reduces only the qualifying lines. A second check with an expired or mismatched code refuses the order.

### Tests for User Story 2 ⚠️

> **NOTE: Write these tests FIRST, ensure they FAIL before implementation**

- [X] T029 [P] [US2] Write failing Jest unit tests in `backend/tests/unit/coupon.test.ts`: a `furniture` or `electronics` code discounts only that category; a null category discounts every line, including a product whose category is null; a category code does not discount a null-category product; code match is exact after trim and respects capital letters; expired, unknown, and another customer's code are rejected; a code with no qualifying line is rejected; `discount_percentage` outside the integers 0 through 100 is rejected; 10 percent of 2000 minor units is 200; 10 percent of 5 minor units rounds to 1; GB tax is calculated after the discount so a 2000 minor-unit line at 10 percent yields tax 360 and payable 2160
- [X] T030 [P] [US2] Write failing integration tests in `backend/tests/integration/coupon-order.test.ts` for preview and place error codes `COUPON_NOT_FOUND`, `COUPON_EXPIRED`, `COUPON_NO_ELIGIBLE_LINES`, and `COUPON_INVALID_PERCENTAGE`, and for a persisted mixed cart whose `discount_minor` and `tax_minor` match the unit rules
- [X] T031 [P] [US2] Write a failing React test in `frontend/tests/unit/CouponField.test.tsx` that an optional code is sent to preview, that the field is labeled Discount code, that the request body field is `couponCode`, and that a refused code shows the API message without navigating to a new order

### Implementation for User Story 2

- [X] T032 [US2] Implement coupon selection in `backend/src/domain/coupon.ts` using the rules asserted in `backend/tests/unit/coupon.test.ts`, and store at most one code
- [X] T033 [US2] Extend `backend/src/orders/place-order.ts` and `backend/src/orders/repository.ts` so an accepted code copies `coupon_code`, `coupon_category`, and `coupon_percentage` onto the order and line discounts are written before tax
- [X] T034 [US2] Accept optional `couponCode` on `POST /orders/preview` and `POST /orders` in `backend/src/http/routes.ts`
- [X] T035 [US2] Add the optional Discount code field on `frontend/src/pages/Checkout.tsx`, send it as `couponCode`, and show discount separately from tax

**Checkpoint**: User Stories 1 and 2 both place orders, with and without a code

---

## Phase 5: User Story 3 - Simulate payment and automatic expiry (Priority: P3)

**Goal**: Record any number of failed payments before the deadline, one success strictly before the deadline, and expire unpaid orders at `created_at + 10 minutes` without an open page

**Independent Test**: Place an order, record two failed attempts and then a successful one before 10 minutes, and confirm it is paid. Place a second order, record no success, and confirm that 10 minutes after creation the payment is expired even though no page was left open. The recorded expiry time is the creation time plus 10 minutes, not the time someone later views the order.

### Tests for User Story 3 ⚠️

> **NOTE: Write these tests FIRST, ensure they FAIL before implementation**

- [X] T036 [P] [US3] Write failing unit tests in `backend/tests/unit/payment-transitions.test.ts`: a failure before the deadline keeps order status `awaiting_payment` and sets payment status `failed` without changing `created_at`; another failure is allowed; success strictly before the deadline sets both statuses to `paid`; an attempt at or after the deadline does not pay the order; `expired`, `paid`, and `refunded` orders reject payment; an order whose `payable_minor` is 0 stays `awaiting_payment` until a simulated success strictly before the deadline
- [X] T037 [P] [US3] Write failing integration tests in `backend/tests/integration/expiry.test.ts` that `expireUnpaid(asOf)` sets order status `expired`, payment status `expired`, and `expired_at` to `created_at + 10 minutes` when `asOf` is at or after that deadline, and leaves product `in_stock` unchanged
- [X] T038 [P] [US3] Write failing concurrency tests in `backend/tests/integration/payment-race.test.ts`: two simultaneous `POST /orders/{id}/payments` success calls leave one `paid` order and one 409; a success call racing `expireUnpaid` leaves exactly one of `paid` or `expired`; `merchandise_minor`, `discount_minor`, `tax_minor`, `payable_minor`, and `in_stock` are unchanged

### Implementation for User Story 3

- [X] T039 [US3] Add `backend/migrations/003_payment_attempts.sql` with `outcome` text `success` or `failure`, `attempted_at` timestamptz, and a partial unique index of one `success` per `order_id`
- [X] T040 [US3] Implement the conditional payment update in `backend/src/orders/payment.ts`: success updates only `awaiting_payment` rows whose `created_at + 10 minutes` is strictly after `asOf`; failure appends an attempt and sets payment status `failed` under the same guard; zero updated rows return 409 `PAYMENT_NOT_ALLOWED` or `PAYMENT_WINDOW_CLOSED` without changing the stored status
- [X] T041 [US3] Add `POST /orders/{id}/payments` with body `{ "outcome": "success" | "failure" }` in `backend/src/http/routes.ts`
- [X] T042 [US3] Implement `expireUnpaid(asOf)` in `backend/src/worker/expire.ts` with `FOR UPDATE SKIP LOCKED`, updating only `awaiting_payment` rows whose deadline is at or before `asOf`, and call it from `backend/src/worker/index.ts`
- [X] T043 [US3] Write a failing React test in `frontend/tests/unit/PaymentActions.test.tsx` that, before the deadline, Simulate successful payment is the primary action and Simulate unsuccessful payment is secondary, that neither is offered when the deadline has passed, that a `payable_minor` of 0 still offers the primary payment action, and that the screen says the request is still finishing while the payment request is in flight
- [X] T044 [US3] Add Simulate successful payment as the primary action and Simulate unsuccessful payment as the secondary action on `frontend/src/pages/OrderDetail.tsx` only while the order is `awaiting_payment` and the deadline has not passed, and show that the request is still finishing while it is in flight

**Checkpoint**: Payments and expiry work without confirmation email or refund

---

## Phase 6: User Story 4 - Send confirmation without blocking payment (Priority: P4)

**Goal**: Commit a waiting confirmation with the successful payment, deliver it afterward, and retry a simulated or sender failure one minute later without changing the paid order

**Independent Test**: Pay an order, leave the confirmation waiting, and see it become delivered on its own while the order stays paid. Pay a second order, simulate a delivery failure while it is waiting, and see the next attempt scheduled one minute later. Close the page and see that later attempt succeed on its own.

### Tests for User Story 4 ⚠️

> **NOTE: Write these tests FIRST, ensure they FAIL before implementation**

- [X] T045 [P] [US4] Write failing integration tests in `backend/tests/integration/confirmation.test.ts`: the payment response is `paid` with confirmation `waiting` and does not call the sender; an automatic attempt with no simulated failure sets confirmation `delivered`; a simulated failure while `waiting` is stored instead of that success, keeps the order `paid`, and sets `next_attempt_at` one minute later when attempts remain; the attempt one minute later succeeds when `deliverDueConfirmations` is called with that timestamp and the page is not involved; a thrown sender leaves the order `paid` and keeps the notification queued; the fourth failed attempt sets `undelivered` and clears `next_attempt_at`; the body includes reference, customer name, delivery country, currency, quantities, tax-exclusive prices, discounts, tax, and total
- [X] T046 [P] [US4] Write a failing React test in `frontend/tests/unit/ConfirmationStatus.test.tsx` that a paid order shows waiting immediately, that Simulate confirmation success is the primary action while status is `waiting`, and that Simulate confirmation failure and full refund are secondary only while status is `waiting`
- [X] T047 [P] [US4] Write a failing Jest unit test in `backend/tests/unit/confirmation-attempts.test.ts` for the pure attempt rules: an automatic attempt succeeds when no simulated failure was recorded for the waiting attempt; a simulated failure takes precedence, keeps the attempt count available, and schedules the next attempt one minute later; a later automatic attempt succeeds unless failure is simulated again; success stops further attempts; the fourth failure sets `undelivered` and clears the next attempt; payment status is not an input to these rules

### Implementation for User Story 4

- [X] T048 [US4] Add `backend/migrations/004_confirmations.sql`: confirmation primary key `order_id`, `status` text `waiting`, `delivered`, or `undelivered`, `attempt_count` integer starting at 0 with maximum 4, `next_attempt_at` timestamptz nullable and due immediately on insert, `recipient_email` text, `body` text; confirmation attempts unique on `(order_id, attempt_number)` for attempt numbers 1 through 4 with `outcome` `success` or `failure` and `source` `automatic` or `simulated`
- [X] T049 [US4] Insert the confirmation row in the same transaction as the winning payment update inside `backend/src/orders/payment.ts`
- [X] T050 [US4] Add a local sender in `backend/src/worker/email-sender.ts` that returns success and opens no network connection, plus `deliverDueConfirmations(asOf)` in `backend/src/worker/deliver.ts` using the pure rules in `backend/tests/unit/confirmation-attempts.test.ts` and `FOR UPDATE SKIP LOCKED` per `specs/001-orders-module/contracts/worker.md`
- [X] T051 [US4] Call `deliverDueConfirmations` from `backend/src/worker/index.ts` and add `POST /orders/{id}/confirmation` in `backend/src/http/routes.ts`, returning 409 `CONFIRMATION_NOT_WAITING` unless status is `waiting`
- [X] T052 [US4] Show confirmation status on `frontend/src/pages/OrderDetail.tsx`. While it is `waiting`, Simulate confirmation success is primary and Simulate confirmation failure is secondary. Show the paid result without waiting for `delivered`

**Checkpoint**: Paid orders gain a confirmation that cannot undo payment

---

## Phase 7: User Story 5 - Refund a paid order in full (Priority: P5)

**Goal**: Refund a paid order once, locally, and refuse every other status. Partial refunds are not offered

**Independent Test**: Pay an order, request one full refund, and see the refunded status. Requesting a refund on an unpaid, expired, or already refunded order is refused.

### Tests for User Story 5 ⚠️

> **NOTE: Write these tests FIRST, ensure they FAIL before implementation**

- [X] T053 [P] [US5] Write failing integration tests in `backend/tests/integration/refund.test.ts`: `POST /orders/{id}/refund` on a `paid` order sets order status `refunded` and payment status `refunded`; a second refund, an `awaiting_payment` order, and an `expired` order return 409 `REFUND_NOT_ALLOWED` and do not change status; the confirmation row is unchanged; no partial amount is accepted
- [X] T054 [P] [US5] Write a failing React test in `frontend/tests/unit/RefundAction.test.tsx` that a paid order whose confirmation is delivered offers full refund as the only primary action, that an unpaid order offers none, and that the screen says the request is still finishing while the refund request is in flight

### Implementation for User Story 5

- [X] T055 [US5] Implement a conditional refund in `backend/src/orders/refund.ts` that updates only `paid` / `paid` rows to `refunded` / `refunded` and sets `refunded_at`
- [X] T056 [US5] Add `POST /orders/{id}/refund` in `backend/src/http/routes.ts` with no request body
- [X] T057 [US5] Add full refund as the primary action on `frontend/src/pages/OrderDetail.tsx` when the order is `paid` and confirmation is `delivered` or `undelivered`, as a secondary action when confirmation is `waiting`, and show that the request is still finishing while it is in flight

**Checkpoint**: Full refund works without changing confirmation delivery

---

## Phase 8: User Story 6 - Review previous orders and take the next action (Priority: P6)

**Goal**: List every order newest first and open one order with only the actions its status allows

**Independent Test**: Create several orders in different statuses and open the list. Each row identifies the order and its statuses. Opening one shows the full breakdown and only the actions that status allows.

### Tests for User Story 6 ⚠️

> **NOTE: Write these tests FIRST, ensure they FAIL before implementation**

- [X] T058 [P] [US6] Write failing integration tests in `backend/tests/integration/order-list.test.ts` that `GET /orders` returns `id`, `reference`, `email`, `createdAt`, `orderStatus`, `paymentStatus`, `payableMinor`, and `currency`, newest `created_at` first
- [X] T059 [P] [US6] Write failing React tests in `frontend/tests/unit/OrderList.test.tsx` for the empty state that explains there are no orders yet and how to place one, and recheck the full primary and secondary action matrix in `specs/001-orders-module/contracts/ui.md`. This check stays in addition to the earlier story tests

### Implementation for User Story 6

- [X] T060 [US6] Add `GET /orders` newest first in `backend/src/http/routes.ts` and `backend/src/orders/repository.ts`
- [X] T061 [P] [US6] Build `frontend/src/pages/OrderList.tsx` with one primary action, opening an order, and the empty-state copy
- [X] T062 [US6] Gate actions in `frontend/src/pages/OrderDetail.tsx` to the matrix in `specs/001-orders-module/contracts/ui.md`, and add `frontend/src/api/client.ts` so catalog, checkout, list, and detail share one client

**Checkpoint**: All six stories are usable from the list and the detail screen

---

## Phase 9: Polish & Cross-Cutting Concerns

**Purpose**: Improvements that affect multiple user stories

- [X] T063 [P] Add layout rules in `frontend/src/styles.css` so catalog, checkout, order detail, and order list reflow at phone, tablet, and desktop widths without horizontal page scrolling and keep the primary action reachable
- [X] T064 Run the setup, `npm test`, `npm run test:integration`, and manual checks in `specs/001-orders-module/quickstart.md`, and fix mismatches in `docker-compose.yml`, root `package.json`, or `backend/seed/data.ts`

---

## Dependencies & Execution Order

### Phase Dependencies

- **Setup (Phase 1)**: No dependencies - can start immediately
- **Foundational (Phase 2)**: Depends on Setup completion - BLOCKS all user stories
- **User Stories (Phase 3+)**: All depend on Foundational phase completion
  - Then proceed in priority order, because each later story exercises an order created by Story 1
  - Stories can still be tested independently once their prerequisites exist
- **Polish (Final Phase)**: Depends on the desired user stories being complete

### User Story Dependencies

- **User Story 1 (P1)**: Starts after Foundational. No dependency on other stories
- **User Story 2 (P2)**: Starts after User Story 1 placement. Independently tested by placing an order with a code
- **User Story 3 (P3)**: Starts after User Story 1. Does not require a coupon. Independently tested with failed payments, one success, and timestamp expiry
- **User Story 4 (P4)**: Starts after User Story 3 success path, because the confirmation row is inserted in the winning payment transaction
- **User Story 5 (P5)**: Starts after User Story 3, because only a `paid` order can be refunded. Does not require Story 4 to assert the refund status
- **User Story 6 (P6)**: Starts after the actions it must display. The list endpoint itself needs only Story 1 data

### Within Each User Story

- Tests MUST be written and FAIL before implementation
- Domain rules before repositories
- Repositories and services before HTTP routes
- Routes before the React screen that calls them
- Story complete before the next priority

### Parallel Opportunities

- T002, T003, and T004 can run together after T001
- T005 and T006 can run together after their package files exist
- T009, T010, and T011 can run together after T008
- T012, T013, and T014 can run together after T009 and T011
- Tests inside one story marked [P] can run together
- The catalog screen and checkout screen tasks can run together after the US1 API and their failing tests exist
- After Story 1, Story 2 and Story 3 can proceed in parallel
- After Story 3, Story 4 and Story 5 can proceed in parallel

---

## Parallel Example: User Story 1

```bash
# Failing tests together:
Task: "Write failing Jest unit tests in backend/tests/unit/money.test.ts"
Task: "Write failing Jest integration tests in backend/tests/integration/create-order.test.ts"
Task: "Write failing React tests in frontend/tests/unit/Checkout.test.tsx"

# Domain modules together, after those tests fail:
Task: "Implement integer money functions in backend/src/domain/money.ts"
Task: "Implement placement checks in backend/src/domain/place-order.ts"
```

---

## Implementation Strategy

### MVP First (User Story 1 Only)

1. Complete Phase 1: Setup
2. Complete Phase 2: Foundational (CRITICAL - blocks all stories)
3. Complete Phase 3: User Story 1
4. **STOP and VALIDATE**: Place one order with no coupon and no payment, and review its saved total
5. Demo the catalog, checkout, and order detail before adding discount, payment, or email

### Incremental Delivery

1. Setup + Foundational → database, seed, API process, and worker process start
2. User Story 1 → place and review an order (MVP)
3. User Story 2 → eligible discount before tax
4. User Story 3 → simulated payment and 10-minute expiry
5. User Story 4 → confirmation outbox and one-minute retry
6. User Story 5 → one full refund
7. User Story 6 → order list and action gating
8. Polish → responsive layout and the quickstart checks

### Parallel Team Strategy

1. Complete Setup and Foundational together
2. After Story 1:
   - Developer A: User Story 2 coupons
   - Developer B: User Story 3 payment and expiry
3. After Story 3:
   - Developer A: User Story 4 confirmation
   - Developer B: User Story 5 refund
4. User Story 6 follows once the detail actions exist

---

## Notes

- [P] tasks = different files, no dependencies
- [Story] label maps task to specific user story for traceability
- Each user story should be independently completable and testable
- Verify tests fail before implementing
- Commit after each task or logical group
- Stop at any checkpoint to validate story independently
- Avoid: vague tasks, same file conflicts, cross-story dependencies that break independence
