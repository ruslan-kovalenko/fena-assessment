# Research: Orders Module

## Decision: Three local processes sharing Postgres

**Decision**: Run an HTTP API, a background worker, and a React app as separate local processes. Postgres is the only shared state. Docker Compose runs Postgres. No cloud resources are created.

**Rationale**: The order must expire and the confirmation must retry when no browser is open and when no API request arrives. A second process can do that work after a restart. Several API instances can run later because none of them keep order state in memory.

**Alternatives considered**: Doing expiry only when someone opens the order was rejected because the spec requires the status to change at the deadline itself. Putting the worker loop inside the API process was rejected because a stuck web process would also stop expiry. A hosted queue or scheduler was rejected because deployment is out of scope and Node plus Postgres already provide the behavior.

## Decision: Postgres outbox instead of a message broker

**Decision**: A successful payment and its confirmation row commit in one database transaction. A worker later delivers the confirmation. `SELECT … FOR UPDATE SKIP LOCKED` lets more than one worker claim due rows safely. The local worker is the real behavior of a queue, implemented with tables rather than a broker.

**Rationale**: Email work must not delay or roll back payment. The notification must survive a process restart. Adding RabbitMQ, SQS, or Redis would be another runtime dependency for a job Postgres can already store.

**Alternatives considered**: Sending the confirmation inside the payment request was rejected because a slow or failed send would delay or undo payment. An in-memory queue was rejected because a restart would drop the notification.

## Decision: `pg` and SQL files, no ORM

**Decision**: Use the `pg` driver and checked-in SQL migrations. Domain code accepts and returns plain values. Repositories are the only layer that write SQL.

**Rationale**: Node does not speak Postgres, so a driver is required. An ORM would add a dependency and hide the conditional updates this design needs for payment races.

**Alternatives considered**: Prisma and Drizzle were rejected as extra production dependencies. A JSON file was rejected because concurrent payment and expiry need transactional updates.

## Decision: Node's built-in HTTP server

**Decision**: The API uses `node:http` and a small route table in this repository. JSON in, JSON out.

**Rationale**: The route list is short. Node already serves HTTP. Express or Fastify would be a production dependency for routing that this module can do directly.

**Alternatives considered**: Express was rejected under the minimal-dependency rule. A GraphQL layer was rejected as unused capability.

## Decision: Money stays in integers in one backend module

**Decision**: All price, discount, and tax math uses integer minor units. The rounding rule for a positive amount `n` over a positive divisor `d` is integer division of `n + d / 2` by `d`. For percentages, `d` is 100, which is half-up and also half away from zero. The frontend never calculates money. It asks the API for a preview and displays the returned minor units with a currency formatter.

**Rationale**: The spec's half-penny example rounds away from zero. Floating point cannot represent every decimal percentage exactly. One module keeps the unit tests and the API on the same figures. The planning note's "half-up" example matches this rule for non-negative money.

**Alternatives considered**: Calculating in the browser was rejected because the two sides could drift. Decimal libraries were rejected because integer arithmetic already matches the rule.

## Decision: Spec status names

**Decision**: Persist the spec's words: order status `awaiting_payment`, `paid`, `expired`, `refunded`; payment status `unpaid`, `failed`, `paid`, `expired`, `refunded`. The planning request's `pending` means `awaiting_payment` with payment `unpaid` or `failed`. It is not a stored status.

**Rationale**: Tests and the UI should use one vocabulary. Mapping `pending` at the boundary keeps the requested lifecycle tests without inventing a second state machine.

**Alternatives considered**: Renaming the spec to `pending` was rejected because clarification and the spec already fixed the names.

## Decision: Conditional updates for payment, expiry, and refund

**Decision**: Payment succeeds only with one conditional update: the order is still `awaiting_payment` and `created_at + 10 minutes` is strictly after the attempt time. Expiry updates only rows still `awaiting_payment` whose deadline has passed. Refund updates only `paid` rows. A second success or a second refund updates zero rows and returns the current state as a conflict. The confirmation insert happens in the same transaction as the winning payment update.

**Rationale**: Two API instances and the worker can touch the same order. A compare-and-set update makes one writer the winner without a distributed lock. Stock columns are not updated, so a race cannot corrupt inventory. Totals are written once at creation, so a race cannot change the balance.

**Alternatives considered**: A process-local mutex was rejected because it fails across instances. Decrementing stock on payment was rejected because the spec forbids product changes.

## Decision: Injectable clock, real worker loop

**Decision**: Domain and worker functions take an `asOf` timestamp. Production passes the current time and the worker polls about once a second. Tests call the same functions with a timestamp ten minutes or one minute ahead. They do not sleep for those durations.

**Rationale**: The requested tests need manipulated timestamps. The running worker still demonstrates that expiry and retry happen without an API call or an open page.

**Alternatives considered**: Sleeping in tests was rejected as slow and brittle. Expiring only through a hidden test endpoint was rejected because production would then lack the independent worker.

## Decision: Simulated email sender behind the outbox

**Decision**: The payment transaction never calls the sender. The worker calls a local sender after the payment has committed. The default sender succeeds. A test double can throw. A thrown send records a failed attempt, leaves the order paid, and sets the next attempt one minute later until four attempts have failed (`undelivered`). A shopper's "simulate failure" records that failure immediately and takes precedence over the automatic success for the waiting attempt.

**Rationale**: This matches both the spec and the requested integration test: payment stays committed, and the failed notification remains queued.

**Alternatives considered**: A real SMTP service was rejected. Failing the payment HTTP call when the sender throws was rejected because it couples the two outcomes.

## Decision: Jest for every automated test

**Decision**: Unit, integration, and concurrency tests all run under Jest. Financial rules and state transitions are pure unit tests. API lifecycle tests and race tests run against a real Postgres database. React tests cover status copy, which actions are offered, empty and error states, and that totals are shown from the server response rather than recomputed.

**Rationale**: The constitution requires Jest and forbids replacing it. The planning request adds integration and concurrency coverage. Those extra tests do not reduce the unit tests.

**Alternatives considered**: Vitest, Playwright as the only suite, and a coverage-percentage gate were rejected. Browser end-to-end tests are not required for this plan.

## Decision: Vite plus React, no component library

**Decision**: The frontend is a Vite React app with plain CSS. Production dependencies are `react` and `react-dom`. Vite and Testing Library are dev dependencies.

**Rationale**: Node does not compile JSX. A visual kit would spend effort on appearance, which is explicitly not the priority. Plain CSS can still reflow across phone, tablet, and desktop widths.

**Alternatives considered**: Create React App was rejected as unmaintained. A UI framework was rejected as an unnecessary dependency.

## Decision: NestJS application with six modules

**Decision**: Replace the `node:http` server and the `setInterval` worker with one NestJS process. `DatabaseModule`, `CatalogModule`, `OrdersModule`, `PaymentsModule`, `NotificationsModule`, and `ExpirationModule` own the boundaries in [plan.md](./plan.md). Controllers call services. Services call pure domain functions and repositories. An exception filter emits the current `{ error: { code, message } }` body.

**Rationale**: Constitution v1.2.0 requires NestJS. Modules, filters, and lifecycle hooks give a stable place for horizontal scaling without changing the React client or the SQL schema. Keeping domain functions free of Nest means the existing money, coupon, and transition unit tests still run without a container.

**Alternatives considered**: Keeping `node:http` and only adding Nest around it was rejected because the constitution standardizes the backend on NestJS. A microservice per module was rejected because this deployment is one local API process sharing one database.

## Decision: `@nestjs/schedule` at one-second granularity

**Decision**: `ExpirationModule` and `NotificationsModule` register `@Cron(CronExpression.EVERY_SECOND)` jobs. Each job passes `new Date()` into the existing expiry and delivery services. Tests call those services with a chosen `asOf` and do not wait for the cron tick.

**Rationale**: The unpaid window is ten minutes measured to the second. A minute-level cron would expire orders late and break the integration race with payment. `@nestjs/schedule` supplies the cron primitive the constitution migration asks for, including a one-second expression, so the hand-rolled timer can go.

**Alternatives considered**: `@Interval(1000)` was rejected because the migration asks for `@Cron`. A cron of once a minute was rejected because it widens the payment window.

## Decision: DTO validation with class-validator

**Decision**: Request bodies and the lookup email are DTO classes validated with `class-validator` and `class-transformer` before a service runs. Validation failures map to the existing 400 codes (`EMPTY_ORDER`, `INVALID_QUANTITY`, `DUPLICATE_PRODUCT`). JSON that cannot be read returns 400 `VALIDATION_ERROR`, the code the current server already returns.

**Rationale**: Nest controllers otherwise accept untyped bodies and reimplement the same checks inside services. These two packages are the smallest fit for that boundary. They do not replace domain checks for coupons, stock, country, or payment state.

**Alternatives considered**: Manual checks only inside services were rejected because illegal payloads would skip the controller boundary. A second schema library such as Zod was rejected to avoid two validation stacks.

## Decision: Jest plus `@nestjs/testing` for provider tests

**Decision**: Domain unit tests stay plain Jest imports. Services and controllers that need injection are created with `Test.createTestingModule` from `@nestjs/testing`. Repositories and the email sender are mocked in those unit tests. Integration tests boot the Nest application against Postgres or call the same providers with the real `DatabaseModule`. The React Jest suite is not part of this migration.

**Rationale**: Principle V forbids replacing Jest. `@nestjs/testing` is the supported way to unit-test Nest providers without starting HTTP or Postgres for every case.

**Alternatives considered**: Rewriting unit tests as Supertest-only integration tests was rejected because it would drop fast domain and provider tests. A different runner was rejected by the constitution.

## Decision: Assumptions for gaps left after clarification

**Decision**: Before an order is placed, the shopper can change a line's quantity or remove that line. After placement, lines are fixed. A discount percentage outside the integers 0 through 100 is rejected with a clear message. Customer emails are unique after trimming and lower-casing. The provided seed records are loaded from `backend/seed/data.ts` and are not invented here.

**Rationale**: The spec requires a quantity change on an existing line but does not say how a mistaken product is removed. Rejecting an out-of-range percentage keeps totals defined. Unique emails make the lookup in the spec deterministic.

**Alternatives considered**: Leaving a mistaken line until expiry was rejected as a poor checkout. Capping an illegal percentage was rejected because it would hide bad seed data.
