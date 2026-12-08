<!--
Sync Impact Report
- Version change: 1.0.0 → 1.1.0
- Modified principles:
  - I. Clean Code (expanded with function size, nesting limits, visual spacing, explicit named domain types, union types, and React loop component extraction)
  - II. Simple UX (expanded with layout spacing and realistic seed data requirements)
- Added sections: none
- Removed sections: none
- Follow-up TODOs: none
-->

# Fena Assessment Constitution

## Core Principles

### I. Clean Code

Code MUST be readable by a reviewer who did not write it. Each module and
function MUST have one responsibility and stay concise (ideally under
25–30 lines). Complex service methods (such as order creation, pricing, or
validation) MUST be decomposed into small, well-named private helper
methods or pure domain functions. Nesting MUST NOT exceed 2 levels; early
returns (guard clauses) MUST be used instead of deeply nested `if/else`
blocks.

A blank line MUST be placed before and after loops (`for`, `while`,
`.forEach`, `.map`) and complex conditional blocks (`if/else`, `switch`) to
give logical steps visual breathing room.

Inline anonymous object types inside TypeScript interfaces or type aliases
MUST NOT be used; nested object structures MUST be extracted into named
domain types (e.g., `OrderLine`, `OrderConfirmation`). Finite states and
domain fields (such as `orderStatus`, `paymentStatus`, `currency`,
`deliveryCountry`, and confirmation `status`) MUST be typed as strict
TypeScript union types rather than plain `string`.

Rendering loops (`.map()`) inside React components MUST extract list item
markup into dedicated, focused child components (e.g., `ProductItem`,
`OrderRow`) placed in their own separate component files rather than
colocating them in the parent component file.

Names MUST state what the code does. Duplicated logic MUST be extracted
once it appears in a second place. Dead code, commented-out code, and
unused exports MUST NOT be committed. A unit MUST be understandable and
testable without reconstructing the whole application.

Rationale: concise, strictly typed, and modular code prevents hidden
defects and makes the required Jest suites easier to write and trust.

### II. Simple UX

Each screen MUST present one primary task. Labels, buttons, and messages
MUST use plain language. Empty, loading, and error states MUST state what
happened and the next action the user can take. A new control or step MUST
change the user's outcome; otherwise it MUST NOT be added.

Interfaces MUST maintain clean visual breathing room with consistent
padding, margins, and grid or flex gaps between cards, forms, and action
buttons rather than cramped, unstyled raw HTML elements. Local seed data
MUST include a realistic catalog (at least 8–12 distinct products across
available categories with varied stock levels and prices) so catalog
browsing, coupons, and out-of-stock states can be properly exercised.

Rationale: extra UI increases mistakes and support cost without adding
capability, while cramped layouts or sparse demo data obscure core flows.

### III. Responsive Design

Layouts MUST remain usable at mobile, tablet, and desktop widths without
horizontal page scrolling. Content MUST reflow. Primary actions MUST stay
reachable with both touch and a pointer. Text MUST remain readable without
requiring zoom beyond the browser default. A separate mobile-only product
MUST NOT be introduced to satisfy this principle.

Rationale: the same React interface is the product at every viewport.

### IV. Minimal Dependencies

A runtime dependency MUST NOT be added when Node.js, TypeScript, React, or
an existing dependency already provides the behavior. Every new dependency
MUST name its purpose in the implementation plan before it is installed.
Development-only packages MUST stay out of production dependencies.
Transitive risk MUST be reviewed before a dependency is accepted.

Rationale: each dependency is code this project must trust, upgrade, and
explain.

### V. Jest Unit Testing (SUPREME)

Jest unit tests MUST cover both the React frontend and the Node.js and
TypeScript backend. Every behavior change MUST include Jest unit tests for
the frontend code and the backend code it affects. Tests MUST fail before
the implementation that makes them pass when the behavior is new or
changed. A change whose behavior cannot be exercised by a Jest unit test
MUST NOT be merged.

This principle supersedes Principles I–IV and any other guidance, including
plans, task lists, templates, skills, reviews, and contributor preference,
when they conflict. Jest MUST remain the test runner. Another runner MUST
NOT replace it. Dropping, skipping, or narrowing a Jest unit test to
satisfy clean code, simpler UX, responsive layout, or fewer dependencies is
forbidden.

Rationale: executable unit tests are the only check that both sides of the
stack still do what the specification says.

## Technology Stack

- Backend MUST be implemented in Node.js and TypeScript.
- Frontend MUST be implemented in React.
- Unit tests for frontend and backend MUST run under Jest.
- A library or framework outside this stack MUST be justified under
  Principle IV and MUST NOT displace Jest, React, Node.js, or TypeScript.

## Quality Gates

- The Jest unit-test suites for frontend and backend MUST both pass before
  a change is merged.
- A failing or missing Jest unit test blocks the change even when the
  change improves cleanliness, UX, responsiveness, or dependency count.
- Reviewers MUST reject code that adds a production dependency without the
  justification required by Principle IV.
- Reviewers MUST reject interface changes that break a required viewport or
  add a step that does not change the user's outcome.

## Governance

This constitution is the authority for implementation plans, task lists, and
reviews in this repository. Principle V outranks every other principle and
every external practice when two rules disagree. Other documents MUST be
updated to match this constitution; this constitution MUST NOT be weakened
to match them.

Amendments MUST be proposed in writing with a reason, a semantic version
bump, and the migration effect on existing plans. MAJOR bumps remove or
redefine a principle. MINOR bumps add a principle or materially expand a
rule. PATCH bumps clarify wording without changing a rule. An amendment
takes effect only after it is recorded in this file with an updated
**Last Amended** date.

Every plan and review MUST verify compliance, starting with Principle V.
Complexity that is not required by the specification or by these principles
MUST be removed or explicitly justified in the plan.

Runtime guidance for day-to-day work is this file:
`.specify/memory/constitution.md`.

**Version**: 1.1.0 | **Ratified**: 2026-12-07 | **Last Amended**: 2026-12-08