# Feature Specification: Orders Module

**Feature Branch**: `001-orders-module`

**Created**: 2026-12-07

**Status**: Draft

**Input**: User description: "Add an Orders module to an existing shop that already has customers and products. Customers browse products and place orders of one or more products, identified by an existing email, with an optional eligible discount. Orders are for the United Kingdom and Ireland, with standard tax for the delivery country added to tax-exclusive prices. Customers review products, quantities, discounts, tax, and the amount payable. They can simulate a successful or unsuccessful payment. An order still unpaid 10 minutes after creation expires even if nobody is using the application. A successful payment is followed by a confirmation message that must not delay or undo the payment, including when delivery fails temporarily. A paid order can be fully refunded by a local simulation. People can list previous orders, open one order, see order and payment status, and take the actions that status allows. Customer registration, sign-in, access control, customer management, product management, real payment providers, real email delivery, and partial refunds are out of scope."

## Clarifications

### Session 2026-12-07

- Q: After payment succeeds, how should confirmation delivery status be shown and when should a failed delivery be tried again? → A: Show waiting, delivered, or undelivered on the order. Retry automatically one minute after each failure, up to three further attempts, even if the page is closed. Also offer an immediate simulated success or failure for the next attempt while it is waiting.
- Q: If a shopper selects the same product more than once in one order, how should that product appear? → A: A product can be selected only once. A later selection is refused, and the shopper changes the quantity on the existing line.
- Q: How many unsuccessful payment attempts can a shopper make before the order is paid or the payment window ends? → A: Any number of unsuccessful attempts until a successful payment or the 10-minute deadline.
- Q: If nobody simulates a delivery result, what happens to an automatic confirmation attempt? → A: Automatic attempts succeed. A simulated failure starts the one-minute retry path.

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Place an order and review what is owed (Priority: P1)

A shopper browses the products already in the shop, chooses one or more products and how many of each, and enters the email address of an existing customer. Before the order exists, the shopper sees each chosen product, the quantity, any discount, the tax, and the total amount payable. Placing the order saves it as awaiting payment and shows those same details again.

**Why this priority**: Nothing else in the module has an order to pay, confirm, refund, or look up until a shopper can place one and trust the total.

**Independent Test**: Using a known customer email and an in-range quantity of a priced product, place an order with no coupon and no payment. The saved order shows the lines, tax, and total, and can be reviewed on its own.

**Acceptance Scenarios**:

1. **Given** the shop already has products and a customer in the United Kingdom, **When** the shopper selects a product that has a pound price, enters a quantity the product can sell, enters that customer's email, and reviews the order, **Then** the review shows the product, quantity, zero discount, United Kingdom tax, and a total payable equal to the tax-exclusive merchandise amount plus that tax.
2. **Given** a reviewed order that meets the selling rules, **When** the shopper places it, **Then** the order is saved as awaiting payment, the payment is unpaid, the creation time is kept, and the shopper can open that order and see the same breakdown.
3. **Given** no customer has the entered email, **When** the shopper tries to place the order, **Then** the order is refused, the shopper is told that the email is not a customer, and no order is kept.
4. **Given** a product does not allow sale beyond the available quantity, **When** the shopper asks for more than that quantity, **Then** the line is refused and the shopper is told why.
5. **Given** a product allows sale when none remain, **When** the shopper asks for more than the available quantity, **Then** the line is accepted and included in the total.
6. **Given** a product is already on the order, **When** the shopper selects that same product again, **Then** the extra line is refused and the shopper is told to change the quantity on the existing line.

---

### User Story 2 - Apply an eligible discount (Priority: P2)

A shopper placing an order may enter one discount code that belongs to the customer. Eligible products are reduced by that percentage before tax. The review shows the discount separately from tax and the total payable.

**Why this priority**: Discounts change what the customer pays, but an order is still useful without one.

**Independent Test**: Place an order with one eligible code and confirm the review reduces only the qualifying lines. A second check with an expired or mismatched code refuses the order.

**Acceptance Scenarios**:

1. **Given** the customer has an unexpired code for electronics, **When** the order contains electronics and furniture, **Then** only the electronics lines are discounted, furniture is not, tax is calculated after the discount, and the review shows the discount, tax, and total payable.
2. **Given** the customer has an unexpired code with no category, **When** the order contains any products, **Then** every line is discounted by that percentage.
3. **Given** the code is expired, belongs to another customer, does not match, or matches but no chosen product qualifies, **When** the shopper tries to place the order, **Then** the order is refused and the shopper is told why the code was not applied.

---

### User Story 3 - Simulate payment and automatic expiry (Priority: P3)

A shopper with an order awaiting payment can record a pretend successful payment or any number of pretend unsuccessful payments before the deadline. There is no real payment provider. If the order is still unpaid 10 minutes after it was created, its payment becomes expired on its own. Closing the application, or never opening it again, does not keep the order payable.

**Why this priority**: Payment is what turns a placed order into a completed sale, and expiry is what stops an unpaid order from staying open.

**Independent Test**: Place an order, record two failed attempts and then a successful one before 10 minutes, and confirm it is paid. Place a second order, record no success, and confirm that 10 minutes after creation the payment is expired even though no page was left open. The recorded expiry time is the creation time plus 10 minutes, not the time someone later views the order.

**Acceptance Scenarios**:

1. **Given** an order awaiting payment whose 10-minute deadline has not passed, **When** the shopper simulates an unsuccessful payment, **Then** the order stays awaiting payment, the payment shows that the latest attempt failed, and the original deadline does not move.
2. **Given** that order already has an unsuccessful attempt and the deadline has not passed, **When** the shopper simulates another unsuccessful payment, **Then** the order stays awaiting payment and the payment still shows that the latest attempt failed.
3. **Given** that same order is still before the deadline, **When** the shopper simulates a successful payment, **Then** the order is paid and the payment is paid.
4. **Given** an order awaiting payment and no successful payment, **When** 10 minutes have passed since creation and nobody has the application open, **Then** the order is expired and the payment is expired as of that deadline.
5. **Given** an order is expired, paid, or refunded, **When** someone tries to simulate a payment, **Then** the attempt is refused and the existing status stays as it was.
6. **Given** the deadline arrives before a success is recorded, **When** someone then tries to simulate success, **Then** the payment does not succeed and the order is expired.

---

### User Story 4 - Send confirmation without blocking payment (Priority: P4)

After a successful payment, the customer is sent a confirmation of the order details. The shopper sees the paid result while the confirmation is waiting, and that does not delay payment. If nobody simulates a failure, the automatic attempt succeeds and the confirmation becomes delivered. If a person simulates a failure while it is waiting, that failure is recorded instead of the automatic success, the order stays paid, and the next automatic attempt runs one minute later. That later attempt also succeeds unless failure is simulated again.

**Why this priority**: The customer needs a record of a paid order, but a message problem must not undo a payment that already succeeded.

**Independent Test**: Pay an order, leave the confirmation waiting, and see it become delivered on its own while the order stays paid. Pay a second order, simulate a delivery failure while it is waiting, and see the next attempt scheduled one minute later. Close the page and see that later attempt succeed on its own.

**Acceptance Scenarios**:

1. **Given** a successful payment has just been recorded, **When** the shopper is shown the result, **Then** the order is already paid, the confirmation is shown as waiting, and the shopper is not held until the confirmation is delivered.
2. **Given** a paid order, **When** the confirmation is produced, **Then** it is addressed to the customer email and includes the order reference, customer name, delivery country, currency, each product with quantity and tax-exclusive price, discounts, tax, and the total payable.
3. **Given** a confirmation is waiting and nobody simulates a failure, **When** the automatic attempt runs, **Then** it succeeds, the confirmation becomes delivered, and the order stays paid.
4. **Given** a confirmation is waiting, **When** a person simulates a delivery failure and further attempts remain, **Then** that failure is recorded instead of the automatic success, the order stays paid, the confirmation stays waiting, and the next automatic attempt is scheduled one minute later.
5. **Given** a failed attempt still has a retry remaining and nobody simulates another failure, **When** one minute passes with the page closed, **Then** the automatic attempt succeeds, the confirmation becomes delivered, and the order stays paid.
6. **Given** a confirmation is waiting, **When** a person simulates an immediate delivery success, **Then** the confirmation becomes delivered, the order stays paid, and no further delivery attempt runs.
7. **Given** the first attempt and three further attempts have all been simulated as failures, **When** the last failure is recorded, **Then** the confirmation is shown as undelivered, the order stays paid, and no delivery action remains.

---

### User Story 5 - Refund a paid order in full (Priority: P5)

A shopper can ask for a full refund of an order that was successfully paid. The refund is pretend-only and completes locally. The order then shows as refunded. Partial refunds are not offered.

**Why this priority**: Refunds apply only after a paid order exists, and they are a single, separate action.

**Independent Test**: Pay an order, request one full refund, and see the refunded status. Requesting a refund on an unpaid, expired, or already refunded order is refused.

**Acceptance Scenarios**:

1. **Given** an order is paid, **When** the shopper requests a full refund, **Then** the refund completes, the order is refunded, and the payment is refunded.
2. **Given** an order is awaiting payment, expired, or already refunded, **When** someone requests a refund, **Then** the request is refused and the status does not change.
3. **Given** a paid order, **When** the shopper looks at the available actions, **Then** the only refund offered is a full refund.

---

### User Story 6 - Review previous orders and take the next action (Priority: P6)

A person can see a list of orders already created, open one order, read its current order status and payment status, and use only the action that status allows.

**Why this priority**: Listing and follow-up make the earlier outcomes visible, after those outcomes exist.

**Independent Test**: Create several orders in different statuses and open the list. Each row identifies the order and its statuses. Opening one shows the full breakdown and only the actions that status allows.

**Acceptance Scenarios**:

1. **Given** at least one order exists, **When** a person opens the order list, **Then** each order shows its reference, customer email, creation time, order status, payment status, and total payable, with the newest order first.
2. **Given** the list, **When** a person opens one order, **Then** they see the products, quantities, discounts, tax, total payable, order status, and payment status.
3. **Given** an order awaiting payment before the deadline, **When** the person views it, **Then** they can simulate success or failure and cannot refund it.
4. **Given** a paid order whose confirmation is waiting, **When** the person views it, **Then** they can request a full refund and can simulate confirmation success or failure, and they cannot simulate another payment.
5. **Given** an expired or refunded order, **When** the person views it, **Then** they can read it and are offered no payment or refund action.
6. **Given** no orders exist, **When** a person opens the list, **Then** the list explains that there are no orders yet and how to place one.

---

### Edge Cases

- An email that differs only by capital letters, or by spaces at the ends, still matches the existing customer. An email that matches no customer does not create an order.
- A quantity of zero, a negative quantity, or a fractional quantity is refused.
- The same product can appear only once on an order. Selecting it again is refused. The shopper changes the quantity on the existing line, and the available-quantity check uses that quantity.
- An order with no products is refused.
- A product with no price in the customer's order currency cannot be added. Other products in a currency the customer does not use are not priced in that currency on the order.
- A customer whose delivery country is neither the United Kingdom nor Ireland cannot place an order. Existing customers are only in those two countries; this rule covers any later record that is not.
- The customer's stored delivery country decides the tax rate. The customer's stored order currency decides which price is used. Those two facts are not inferred from each other.
- A code with no category discounts every line, including products that themselves have no category. A furniture or electronics code does not discount a product with no category, and does not discount the other category.
- Entering a code is optional. An order with no code has no merchandise discount.
- Only one code can be applied. A second code is not accepted on the same order.
- The 10-minute period starts at creation and is not reset by a failed attempt, a page refresh, or the application being closed.
- A successful payment recorded at the deadline or later does not win. The deadline is exactly 10 minutes after creation.
- Any number of unsuccessful payment attempts are allowed until a successful payment or the deadline. Two successful payments cannot be recorded for the same order. A refund cannot be requested twice.
- A paid total of zero, after a 100 percent discount, still requires a successful payment before the order is paid, and can then be refunded in full.
- After payment, the order shows the confirmation as waiting, delivered, or undelivered. The first attempt starts without delaying the paid result. An automatic attempt succeeds unless a person simulates a failure for that waiting attempt first. That simulated failure takes precedence over the automatic success.
- A simulated failure schedules the next automatic attempt one minute later, including when the page is closed, until three further attempts have been used. Each of those attempts succeeds on its own unless failure is simulated again. An immediate simulated success delivers the confirmation and stops the schedule.
- Once the confirmation is delivered or undelivered, no delivery action is offered. A refund does not cancel or resend the confirmation.
- Placing, paying, expiring, or refunding an order does not change the customer's name, coupons, completed-order count, or abandoned-order count, and does not change a product's price, stock figure, or permission to sell when none remain.
- The shopper is told, in plain language, when a price is missing, a code is rejected, stock is insufficient, the email is unknown, the payment window has closed, or a refund is not allowed, and what they can do next.

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: The shopper MUST be able to browse the products already provided with the shop and match an order to an existing customer by email, without creating, editing, or deleting those records. Products shown for sale MUST include the name, short description, category when it has one, available quantity, whether sale is allowed when none remain, and each tax-exclusive price that exists.
- **FR-002**: The shopper MUST be able to build an order of one or more products, each with its own whole-number quantity of at least 1. Each product MUST appear on at most one line. Selecting a product that is already on the order MUST be refused, and the shopper MUST be told to change the quantity on the existing line.
- **FR-003**: The shopper MUST enter an email address to place an order. The address MUST match an existing customer after ignoring capital letters and spaces at the ends. If it does not match, the order MUST be refused and nothing about that attempt MUST be kept as an order.
- **FR-004**: The order MUST use the matched customer's delivery country and order currency. An order MUST be refused when the delivery country is not the United Kingdom or Ireland.
- **FR-005**: A product line MUST be refused when that product has no tax-exclusive price in the order currency.
- **FR-006**: A product line MUST be refused when the quantity is above the available quantity and the product does not allow selling when none remain. The line MUST be accepted when the product does allow that, even if the quantity is above the available quantity.
- **FR-007**: Before the order is placed, the shopper MUST be able to review the products, quantities, discounts, tax, and total payable. After it is placed, those same figures MUST remain available on the order.
- **FR-008**: The shopper MUST be able to apply at most one discount code. The code is optional. It MUST be accepted only when it belongs to the matched customer, is not expired, and matches the customer's code exactly after spaces at the ends are removed. Matching MUST respect capital letters.
- **FR-009**: A code with no category MUST discount every line. A code for furniture or electronics MUST discount only lines of that category. A product with no category MUST receive a discount only from a code that has no category.
- **FR-010**: If a code is entered and no line qualifies, or the code is otherwise not acceptable, the order MUST be refused and the shopper MUST be told why. The order MUST NOT be placed with the code silently ignored.
- **FR-011**: Discount MUST be a percentage of the tax-exclusive line amount for each qualifying line. Tax MUST be calculated on the line amount after that discount. Every line on a United Kingdom order MUST use a 20 percent tax rate. Every line on an Ireland order MUST use a 23 percent tax rate.
- **FR-012**: Amounts MUST be calculated in pence or cents. Each line's discount MUST be rounded to the nearest penny or cent, and each line's tax MUST be rounded the same way, with an exact half rounded away from zero. Order totals MUST be the sum of the rounded lines. The total payable MUST equal the tax-exclusive merchandise total, minus the discounts, plus the tax.
- **FR-013**: A newly placed order MUST be awaiting payment, with payment status unpaid, and MUST keep a unique reference and the creation time. Lines, quantities, and the applied code MUST NOT change after placement.
- **FR-014**: While an order is awaiting payment and the deadline has not passed, the shopper MUST be able to simulate any number of unsuccessful payments and one successful payment. Further unsuccessful attempts MUST remain available until that success or the deadline. No real payment provider is contacted.
- **FR-015**: An unsuccessful attempt MUST leave the order awaiting payment, MUST show that the latest attempt failed, and MUST NOT change the creation time or the deadline.
- **FR-016**: A successful attempt recorded strictly before the deadline MUST mark the order paid and the payment paid. An attempt at or after the deadline MUST NOT mark the order paid.
- **FR-017**: If no successful payment is recorded, then at 10 minutes after creation the order MUST become expired and the payment MUST become expired. That moment MUST be the deadline itself. It MUST happen without a shopper keeping the application open and without anyone viewing the order at that moment.
- **FR-018**: Expired, paid, and refunded orders MUST refuse further payment attempts.
- **FR-019**: After a successful payment, a confirmation addressed to the customer email MUST be created with the order reference, customer name, delivery country, currency, and the reviewed breakdown of products, quantities, discounts, tax, and total payable. The order MUST show that confirmation as waiting, delivered, or undelivered. The first delivery attempt MUST start without delaying payment, and showing the paid result MUST NOT wait for delivery.
- **FR-020**: A failure to deliver the confirmation MUST NOT change a paid order or a paid payment. An automatic attempt MUST succeed unless a person simulates a failure for that waiting attempt first, and that simulated failure MUST take precedence over the automatic success. While the confirmation is waiting, a person MUST be able to simulate immediate success or failure. A simulated failure MUST schedule the next automatic attempt for one minute later when attempts remain, and that attempt MUST run even if the page is closed and MUST succeed unless failure is simulated again. There is one first attempt plus up to three further attempts. Success MUST set the confirmation to delivered and MUST stop further attempts. When those attempts have all failed, the confirmation MUST be shown as undelivered and no delivery action MUST remain. No external email service is required; delivery MAY be simulated.
- **FR-021**: A shopper MUST be able to request a full refund of a paid order. The refund is simulated locally, completes successfully, and MUST mark both the order and the payment refunded.
- **FR-022**: A refund MUST be refused unless the order is paid. Partial refunds MUST NOT be offered or recorded. A second full refund of the same order MUST be refused.
- **FR-023**: A person MUST be able to view previous orders, newest first. Each entry MUST show the reference, customer email, creation time, order status, payment status, and total payable. Opening an order MUST show the full breakdown and the current statuses.
- **FR-024**: The only actions offered on an order MUST be: simulate successful payment and simulate unsuccessful payment while it is awaiting payment before the deadline; request a full refund while it is paid; simulate confirmation success and simulate confirmation failure while the confirmation is waiting; and no payment, refund, or delivery action outside those cases.
- **FR-025**: When there is nothing to show, when work is still finishing, or when an action is refused, the screen MUST say what happened and the next step the person can take. Each screen in this module MUST have one primary task.
- **FR-026**: A shopper MUST be able to complete browsing, review, placement, payment, refund, and order lookup on a phone, a tablet, and a desktop computer. The page MUST NOT require horizontal scrolling, and the primary action MUST remain reachable.
- **FR-027**: The orders module MUST NOT create or edit customers or products, MUST NOT sign anyone in, and MUST NOT use completed-order count or abandoned-order count to allow or refuse an order.

### Key Entities

- **Customer**: An existing person who can be the buyer of an order. Relevant facts are the name, email, delivery country (United Kingdom or Ireland), order currency (pounds or euro), and that person's discount codes. Completed-order count and abandoned-order count are existing facts and are not part of placing or updating an order.
- **Discount code**: A code held by one customer. It is either expired or not, has a percentage, and applies either to all products or only to furniture or only to electronics.
- **Product**: An existing item that can be bought. Relevant facts are the name, short description, category (furniture, electronics, or none), available quantity, whether it may be sold when none remain, and its tax-exclusive prices in pounds, euro, or both. A missing price means that currency is not sold for that product.
- **Order**: A placed purchase for one customer. It has a reference, creation time, delivery country, currency, order status (awaiting payment, paid, expired, or refunded), the lines sold, at most one discount code, and the resulting discount, tax, and total payable.
- **Order line**: One product on an order, with a quantity, the tax-exclusive unit price in the order currency, the line discount, and the line tax. A product appears on at most one line. The quantity is changed on that line.
- **Payment**: The payment standing of one order: unpaid, failed (the latest attempt failed and the order is still payable), paid, expired, or refunded. Failed is shown while the order status remains awaiting payment.
- **Payment attempt**: A simulated success or failure against one order, recorded before the deadline. Several failures may be recorded. One success ends payment. It does not contact a payment provider.
- **Confirmation**: The message prepared for the customer after payment. The order shows it as waiting, delivered, or undelivered. It records how many attempts have run and when the next attempt is due. An automatic attempt succeeds unless a simulated failure was recorded for it while waiting. A simulated failure makes the next attempt due one minute later while retries remain. It does not decide whether the order is paid.
- **Refund**: A single full reversal of one paid order, simulated locally. There is no partial refund.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: A shopper who already knows a customer email can select products, review the amount payable, and place the order in under 3 minutes.
- **SC-002**: Every attempt to place an order with an email that is not an existing customer is refused, and in 100 percent of those attempts no order is kept.
- **SC-003**: For every placed order, the reviewed total payable equals the tax-exclusive merchandise total, minus eligible discounts, plus tax at 20 percent for the United Kingdom or 23 percent for Ireland, using the stated rounding.
- **SC-004**: Every order with no successful payment is expired once 10 minutes have passed since creation, including when the application was closed for that whole period. The expiry is recorded at that deadline, not at a later visit.
- **SC-005**: After a simulated successful payment, the shopper sees the paid outcome and the confirmation waiting without waiting for delivery. With no simulated failure, the confirmation becomes delivered. A simulated failure is followed by a successful automatic attempt one minute later, including when the page is closed, unless failure is simulated again. In 100 percent of delivery failures, the order remains paid.
- **SC-006**: A paid order can be fully refunded in one request, and the refunded status is visible immediately afterward. No paid order offers a partial refund.
- **SC-007**: From the order list, a person can open any previous order and see both its current order status and its current payment status on the first view.
- **SC-008**: The same shopper can place an order, pay or refund it, and find it again on a phone-width screen and on a desktop-width screen without horizontal scrolling.

## Assumptions

- The shop already contains the assessment's customers and products. This module reads them and does not replace customer or product management. No sample people or catalogue items are invented beyond that provided set.
- Sign-in and access control are out of scope. Knowing an existing customer's email is enough to place an order for that customer. The order list shows every order created in this shop, because the assessment does not define separate staff or customer accounts.
- United Kingdom standard tax is 20 percent. Ireland standard tax is 23 percent. Both apply to every product on the order. Prices already provided exclude tax and are in pence or cents.
- A qualifying line discount is `percentage` of the tax-exclusive line total, rounded to the nearest penny or cent, halves away from zero. Tax is that same rounding of `tax rate` times the discounted line. Example: a £10.00 tax-exclusive line, quantity 2, is £20.00. A 10 percent discount is £2.00. United Kingdom tax on £18.00 is £3.60. The payable total is £21.60. A 10 percent discount on £0.05 is half a penny and rounds to £0.01.
- A code is compared exactly after trimming spaces, and capital letters matter. The shopper cannot stack codes.
- Available quantity is checked only to accept or refuse a line. This module does not reduce that quantity, change prices, or update the customer's completed-order or abandoned-order counts.
- An order cannot be edited after it is placed. A mistake is handled by leaving it unpaid until it expires, or by refunding it after payment. A new order is placed for a different purchase.
- The payment window is exactly 10 minutes from the creation time. Any number of failed attempts are allowed inside that window, and they do not extend it. "Failed" means the shopper chose to simulate an unsuccessful attempt, not a random external outage.
- Confirmation delivery is simulated and does not call a real email service. The order shows it as waiting, delivered, or undelivered. The first attempt starts when payment becomes paid, without delaying that result. An automatic attempt succeeds unless a person first simulates a failure for that waiting attempt. A simulated failure is followed by another automatic attempt one minute later, up to three further attempts, even if the page is closed, and that attempt succeeds unless failure is simulated again. A simulated success while it is waiting delivers it immediately. After the allowed failures, the status is undelivered.
- Refund simulation always succeeds for a paid order and always fails for any other status. It does not send its own confirmation.
- A zero payable total, such as after a 100 percent discount, is still paid through the same simulated success before the order counts as paid.
- Empty and refused states always include the next useful step, such as browsing products, correcting the email, removing a code, or returning to the order list.
- Partial refunds, real payment providers, real email delivery, customer registration, customer editing, product editing, and more than these two countries are outside this module.
