**# Spec 4 Requirements — Checkout (Commerce Foundation, Phase 2)**

\*\*Status:\*\* Requirements — DRAFT for review (revised per review findings). Not approved.

Design NOT authorized.

\*\*Depends on:\*\* foundation-design-system (Spec 1), catalogue-product-experience (Spec 2),

shopping-cart (Spec 3). \*\*Forward-depends on (contracts only):\*\* future Orders, Payments,

and Shipping specifications (see §4 and §25).

\*\*Source of truth:\*\* Ndalo Bloom Master Product Brief (§8 Cart and Checkout, §9 Payments,

§10 Orders, §33 Accessibility, §34 Security, §35 Architecture) + steering documents +

approved Spec 1/2/3 baseline.

*> This document defines \*\*requirements only\*\*. It introduces no schema, no design*

*> structure, no tasks, and no implementation. It does not invent the final order model,*

*> payment lifecycle, or shipping rules — those belong to the Orders, Payments, and Shipping*

*> specifications respectively (§4, §25). Checkout may define the \*\*contracts it needs\*\* and*

*> the \*\*expected behaviour\*\* at the boundaries, nothing more.*

\---

**## 1. Specification title**

Spec 4 — Checkout (Commerce Foundation, Phase 2).

**## 2. Purpose**

Let a guest customer convert an existing Shopping Cart (purchase intent) into a request to

create a \*\*pending order\*\*, by collecting the minimum delivery and contact information,

revalidating the cart server-side against trusted catalogue data, obtaining a trusted

delivery charge via a shipping quote contract, computing a server-authoritative total in

integer ZAR cents, capturing acceptance of applicable terms, and handing off safely to the

future Orders and Payments contracts. Checkout is the bridge between the Cart (Spec 3) and

Orders/Payments; it owns the \*\*collection, validation, review, and handoff\*\* experience, not

the order, payment, or shipping systems themselves.

**## 3. Business objective**

Convert assembled purchase intent into orders reliably, safely, and with minimal friction,

honouring the brand promise that "Checkout is sacred": clarity, trust, speed, mobile

usability, and accessibility. Checkout must be tamper-resistant (server-authoritative totals

and revalidation), must never lose a customer's entered information through normal validation

and navigation, and must not create duplicate orders. It must do all of this while deferring

payment processing, order persistence authority, and shipping-rate authority to their owning

specifications, so V1 can be built incrementally without a competing order/payment/shipping

model.

**## 4. Dependencies and cross-spec boundaries**

**### 4.1 Backward dependencies (already approved, must be preserved)**

\- \*\*Spec 1 (Foundation):\*\* design-system primitives, accessible form/state primitives,

  \`AuthService\` guest contract, \`AnalyticsProvider\` allow-list boundary, \`MediaProvider\`

  view-mapper, integer-ZAR-cents money convention, strict TypeScript, Zod-at-boundaries, the

  modular-monolith layering (UI → Application → Domain → Data/Integration → Providers), and

  the CI gates (\`secret-scan\`, \`quality-gates\`, \`db-verification\`).

\- \*\*Spec 2 (Catalogue):\*\* the catalogue remains the single source of truth for product,

  variant, price, and availability; the read-only availability boundary

  (\`ReadOnlyStockAvailabilityProvider\`); the five catalogue analytics events.

\- \*\*Spec 3 (Cart):\*\* the server-authoritative guest cart, its \`CartService\` /

  \`CartReadModel\` application contract, server-computed ZAR-cents subtotal, availability

  revalidation, keep-and-flag of unavailable lines, current-price + price-updated behaviour,

  the opaque http-only guest cart token/cookie, 30-day sliding retention, and the four cart

  analytics events. \*\*The cart remains purchase intent, not an order.\*\*

**### 4.2 Forward dependencies (contracts only — Checkout must NOT implement these)**

Checkout defines the \*\*shape and expected behaviour\*\* of three application-level contracts it

consumes, each owned by a future specification. Checkout MUST depend on an application-level

interface (provider-abstraction principle, Engineering Standards §15), never on a concrete

third-party SDK or a concrete persistence model.

\- \*\*DEP-ORDERS (future Orders spec):\*\* an \`OrderService\`-style contract that accepts a

  validated checkout submission and \*\*creates a pending order\*\*. The Orders spec — not

  Checkout — MUST eventually define authoritative order creation and persistence, the

  authoritative order model and states, server-side idempotency of order creation, and

  recovery from uncertain creation outcomes. Checkout only \*\*requests\*\* pending-order

  creation and reacts to a typed result.

\- \*\*DEP-PAYMENTS (future Payments spec):\*\* a \`PaymentService\`-style contract for

  \*\*payment initiation / handoff\*\* after a pending order exists. The Payments spec — not

  Checkout — MUST define payment-method selection, initiation, authoritative payment

  verification, callbacks/webhooks, and refund/reconciliation. Checkout only hands off and

  MUST treat payment as \*\*not yet verified\*\*.

\- \*\*DEP-SHIPPING (future Shipping spec):\*\* a \`ShippingQuoteService\`-style contract returning

  a \*\*trusted delivery charge\*\* (quote), delivery \*\*serviceability\*\*, and quote \*\*validity\*\*

  for a given deliverable address and cart. The Shipping spec — not Checkout — owns delivery

  serviceability rules, rate calculation, quote-validity rules, and courier-provider

  integration. Checkout only \*\*requests\*\* a quote and consumes the returned trusted charge.

**### 4.3 Boundary rule — stubs vs production (strengthened)**

\- \*\*BR-STUB-1:\*\* Test/development stubs or fakes of the Orders, Payments, and Shipping

  contracts MAY be used \*\*only\*\* for local development and \*\*deterministic automated tests\*\*,

  and \*\*only\*\* subject to later Design approval. This requirements document does not authorize

  building any stub; it records the boundary.

\- \*\*BR-STUB-2:\*\* Such stubs MUST \*\*never\*\* act as production-authoritative services. They MUST

  NOT be wired into any production/launch path and MUST NOT be treated as the source of truth

  for orders, payments, or shipping.

\- \*\*BR-STUB-3:\*\* \*\*Production launch readiness REQUIRES the real owning contracts\*\* (the

  Orders, Payments, and Shipping specifications' authoritative implementations) to be

  \*\*integrated and verified\*\* end to end. Checkout is not launch-ready on stubs alone (see

  §26 UQ-2).

\- \*\*BR-STUB-4:\*\* Checkout MUST NOT implement Orders, Payments, or Shipping \*\*inside Checkout\*\*

  to avoid or shortcut these dependencies. The authoritative implementations are the exclusive

  responsibility of their owning specifications.

\- Any decision to build dev/test stubs, and their exact shape, is a Design/Tasks matter subject

  to your approval.

**## 5. User problems being solved**

\- A guest customer wants to buy the items in their cart without creating an account.

\- The customer needs to provide where the order should be delivered and how to be contacted,

  with as little effort as possible and without losing what they typed.

\- The customer needs confidence that the price and availability are current and that the

  total shown (including delivery) is correct and will not be silently changed.

\- The customer needs to know the delivery charge before committing.

\- The customer needs to review and correct their details before submitting.

\- The customer must not be charged or committed twice by an accidental double submission.

\- The customer needs clear, recoverable feedback when something goes wrong (an item became

  unavailable, the address can't be delivered to, the quote expired, order creation failed).

**## 6. User personas / use cases**

\- \*\*Guest shopper ("The Busy Bloom", not signed in):\*\* the only Spec 4 persona. Reaches

  checkout from \`/cart\`, enters contact + South African courier delivery address, sees a

  server-computed summary (line items, subtotal, delivery charge, total), accepts applicable

  terms, reviews/corrects, and submits to request a pending order and proceed toward payment.

\- Spec 4 is \*\*guest-only\*\*. Authenticated customers, saved addresses, and persistent profiles

  are not a Spec 4 persona (§8 exclusions).

\- Use cases: begin checkout from a valid cart; enter/correct contact details; enter/correct a

  deliverable SA address; obtain a delivery quote; review the full server-authoritative

  summary; accept terms; submit; be routed toward payment handoff; recover from empty/expired

  cart, changed price, unavailable item, unsupported address, expired/failed quote, failed or

  uncertain order creation, and unverified payment.

**## 7. In-scope capabilities**

\*\*MUST include:\*\*

\- A guest checkout flow entered from the Spec 3 cart, requiring \*\*no\*\* account registration.

\- Collection of customer \*\*name, email address, and telephone number\*\* where required.

\- Collection and validation of a \*\*South African courier delivery address\*\*.

\- \*\*Server-side revalidation\*\* of the cart against current catalogue data: each line's

  product/variant existence and \`ACTIVE\` status, current price, and current availability —

  reusing Spec 2/Spec 3 trusted read paths. The client MUST NOT supply prices, availability,

  or totals.

\- A \*\*server-authoritative interim amount\*\* in integer ZAR cents, recomputed server-side as

  the revalidated cart subtotal + trusted delivery charge (from the shipping quote contract).

  This interim amount is \*\*not\*\* the final customer payable amount: no discount is computed

  (out of scope, §8) and \*\*tax treatment is unresolved\*\* (§26 UQ-1). Until UQ-1 is resolved,

  this interim amount MUST NOT be labelled or handed off as the final order total / final

  payable, and tax MUST NOT be assumed to be zero (FR-11, FR-12a). The \*\*final payable

  calculation and the production order handoff are BLOCKED on UQ-1\*\* (§26 UQ-1).

\- A clear, accessible \*\*checkout summary\*\*: per-line items, subtotal, and delivery charge, and

  the server-computed \*\*interim amount\*\* (subtotal + delivery), all server-computed and

  labelled in ZAR, with the interim amount clearly distinguished from a final payable total

  while UQ-1 is unresolved (FR-12/FR-12a).

\- A \*\*shipping-quote step\*\* via the trusted \`ShippingQuoteService\` contract covering: request

  a quote for the entered deliverable address + current cart; represent delivery

  \*\*serviceability\*\* (can/can't deliver here); respect quote \*\*validity\*\* (expiry); and

  \*\*handle provider failure\*\* gracefully (safe, recoverable error; no fabricated charge).

\- A \*\*review-and-correct\*\* step: the customer can review all entered information and the

  summary, and go back to correct contact details, delivery address, or cart-driven issues

  before final submission.

\- \*\*Explicit acceptance of applicable terms\*\* plus a \*\*separate privacy notice\*\*, and the

  capture of \*\*evidence of the accepted terms version\*\* (which version was accepted, and

  when), subject to applicable legal requirements (see §26 UQ-3).

\- A \*\*safe pending-order creation request\*\* through the Orders contract (DEP-ORDERS),

  reacting to a typed success / failure / uncertain-outcome result.

\- A \*\*payment handoff\*\* through the Payments contract (DEP-PAYMENTS) \*\*after\*\* a pending

  order exists, without implementing any payment processing; payment is treated as \*\*not yet

  verified\*\* at all times in this spec.

\- \*\*Duplicate-submission and idempotency protection\*\* at the checkout → order boundary so a

  repeated or concurrent submission of the same checkout does not create multiple pending

  orders.

\- Full \*\*validation, security, privacy, error-recovery, accessibility, responsive, and

  performance\*\* behaviour (see §13–§18, §23).

\- \*\*Checkout progression and abandonment analytics\*\* emitted only via the existing

  \`AnalyticsProvider\` allow-list, with \*\*no personal information\*\* in analytics payloads.

\*\*MAY include:\*\*

\- A lightweight, in-flow progress indicator (e.g. "details → delivery → review") provided it

  does not add friction or inaccessible motion.

\- Pre-submission preservation of entered details across refresh within the active checkout

  (short-lived), provided it does not constitute long-term retention of contact/address data

  (§9 decision 2, §14 privacy).

**## 8. Out-of-scope capabilities (belong to later specs) — MUST remain excluded**

Checkout MUST NOT implement any of the following:

\- \*\*Payments internals:\*\* payment-provider SDKs, payment initiation internals, callbacks/

  webhooks, verification logic, successful/failed/pending payment state ownership, refunds,

  or reconciliation. (Payments spec; Brief §9.)

\- \*\*Orders internals:\*\* an independent/competing order-management system, the authoritative

  order model/schema, order lifecycle/state ownership, order-history or order-detail screens,

  admin order views, or fulfilment. (Orders spec; Brief §10, §29.)

\- \*\*Shipping internals:\*\* courier-provider integrations, rate-rule ownership,

  serviceability-rule ownership, quote-validity-rule ownership, shipping labels, fulfilment,

  or tracking. (Shipping spec.)

\- \*\*Discounts:\*\* discount codes, promotions, promo codes, or loyalty discounts and their

  computation (§10 decision 6; Brief §29 Promotions).

\- \*\*Inventory operations:\*\* reservation, stock decrement/deduction, release, receiving,

  movements, or warehouses. Availability stays point-in-time advisory via the existing

  read-only provider (preserved from Spec 3 IB-1..IB-4).

\- \*\*Accounts:\*\* customer registration, authentication screens/flows, login, password reset,

  verification, saved/persistent addresses, persistent customer profiles, authenticated

  checkout, and \*\*guest-cart merging\*\*. (Accounts/Customers spec; Brief §11.)

\- \*\*Tax computation:\*\* no tax calculation or tax-inclusive final payable until UQ-1 is

  resolved and approved (§26 UQ-1).

\- \*\*Unrelated future features:\*\* AI (Bloom AI, Gift Finder, gift messages), gifting/gift

  messages, wishlist, loyalty, referrals, UGC, ritual experiences, or any other future spec.

**## 9. Confirmed product decisions (locked inputs to this spec)**

These are the decisions provided for Spec 4 and are treated as fixed inputs (not re-opened

here). Open items that still require resolution are recorded separately in §26.

\- \*\*Decision 1 — Delivery model:\*\* \*\*courier delivery only\*\* for V1. No collection/pickup,

  no in-store, no locker options in Spec 4.

\- \*\*Decision 2 — Guest information persistence:\*\* collect checkout contact/delivery details

  and \*\*preserve them through validation and normal navigation\*\* within the active checkout.

  Do \*\*not\*\* assume or implement long-term persistence of this data. The 30-day cart

  retention (Spec 3) does \*\*not\*\* grant permission to retain checkout contact/address data for

  30 days (see §14, §24).

\- \*\*Decision 3 — Checkout/order boundary:\*\* Checkout \*\*requests creation of a pending order\*\*

  through the future Orders contract (DEP-ORDERS); it does not create or own the order itself.

\- \*\*Decision 4 — Payment-method selection:\*\* final payment-method selection is \*\*deferred to

  the Payments specification\*\*. Checkout performs only the handoff after a pending order

  exists.

\- \*\*Decision 5 — Delivery pricing:\*\* use a \*\*trusted shipping quote/rate contract\*\*

  (DEP-SHIPPING); \*\*Shipping owns the rules\*\*. Checkout never invents a delivery charge.

\- \*\*Decision 6 — Discounts:\*\* discount codes and promotions are \*\*excluded\*\* from Spec 4.

\- \*\*Decision 7 — Terms/privacy:\*\* require \*\*acceptance of applicable terms\*\*, with a

  \*\*separate privacy notice\*\*, subject to applicable legal requirements; capture evidence of

  the accepted terms version (see UQ-3 for the unresolved legal/retention specifics).

**## 10. Functional requirements (uniquely identified, testable)**

**### Guest entry and session**

\- \*\*FR-1 (MUST):\*\* The system MUST allow a guest to begin checkout from an existing Spec 3

  guest cart \*\*without\*\* account registration or authentication, using the existing guest

  cart token to resolve the cart server-side.

\- \*\*FR-2 (MUST):\*\* If the resolved cart is \*\*empty or expired\*\* at checkout entry or at any

  server revalidation point, the system MUST NOT proceed to order creation and MUST present

  an accessible state directing the customer back to shopping/cart. (See AC for empty/expired.)

**### Customer information**

\- \*\*FR-3 (MUST):\*\* The system MUST collect the customer's \*\*name\*\* and \*\*email address\*\* and

  MUST collect a \*\*telephone number\*\* (see FR-3a for its required/optional status), validate

  the collected fields at the server boundary, and reject malformed values with safe, typed,

  customer-appropriate errors. Structural format validation (e.g. a well-formed email, a

  plausible South African telephone number) is refined in Design. The source documents

  (Master Product Brief §8 Cart and Checkout, §11 Customers; approved Spec 1/2/3) establish

  that \*\*name and email\*\* are needed for a guest order and contact, but they do \*\*not\*\*

  establish whether a telephone number is \*\*mandatory\*\*; that gap is recorded as a product

  decision (FR-3a, §26 UQ-4) rather than silently assumed.

\- \*\*FR-3a (MUST — telephone is an unresolved product decision):\*\* Whether the telephone

  number is \*\*required\*\* or \*\*optional\*\* at checkout is \*\*not\*\* established by the Brief or any

  approved spec and MUST NOT be silently decided (§26 UQ-4). The field MUST be collected

  either way; its required/optional enforcement MUST follow the resolved UQ-4 decision.

  Checkout MUST NOT invent courier-specific telephone validation rules; delivery/courier

  field needs are owned by the Shipping quote contract (DEP-SHIPPING) and the Shipping spec.

\- \*\*FR-4 (MUST):\*\* The system MUST \*\*preserve entered customer information through validation

  errors and normal navigation\*\* within the active checkout (Decision 2), without relying on

  long-term persistence.

**### Delivery address (South African courier)**

\- \*\*FR-5 (MUST):\*\* The system MUST collect a \*\*South African courier delivery address\*\* with

  the fields needed for courier delivery and quoting (as refined in Design), and MUST

  \*\*validate\*\* the address at the server boundary for structural correctness and completeness.

\- \*\*FR-6 (MUST):\*\* The system MUST treat \*\*delivery serviceability\*\* (whether the address can

  be delivered to) as a decision of the \*\*shipping quote contract\*\* (DEP-SHIPPING), not a

  Checkout-invented rule. An address that the quote contract reports as \*\*not serviceable\*\*

  MUST block progression with an accessible, recoverable message (see AC unsupported address).

\- \*\*FR-7 (MUST):\*\* The system MUST \*\*preserve the entered delivery address through validation

  errors and normal navigation\*\* within the active checkout (Decision 2).

**### Server-side revalidation and totals**

\- \*\*FR-8 (MUST):\*\* Before computing totals and before requesting order creation, the system

  MUST \*\*revalidate the cart server-side\*\* against current catalogue data: variant existence

  and \`ACTIVE\` product status, \*\*current price\*\*, variant correctness, and \*\*current

  availability\*\* (reusing Spec 2/Spec 3 trusted read paths and the read-only availability

  provider). The client MUST NOT influence any of these facts.

\- \*\*FR-9 (MUST):\*\* If revalidation finds a \*\*changed price\*\*, the system MUST use the

  \*\*current\*\* catalogue price, surface the change accessibly, and require the customer to see

  the updated total before submission (consistent with Spec 3 price-updated behaviour; the

  cart is not a price guarantee).

\- \*\*FR-10 (MUST):\*\* If revalidation finds an \*\*unavailable or no-longer-purchasable\*\* line,

  the system MUST NOT proceed with that line, MUST communicate it accessibly, and MUST route

  the customer to correct the cart (keep-and-flag consistent with Spec 3 FR-7). The system

  MUST NOT silently drop items or silently alter the order.

\- \*\*FR-11 (MUST):\*\* The system MUST compute a \*\*server-authoritative interim amount in integer

  ZAR cents\*\* by \*\*recomputing\*\* the revalidated cart \*\*subtotal\*\* and combining it with the

  \*\*trusted delivery charge\*\* from the quote contract, from trusted server-side sources only.

  This interim amount (subtotal + delivery) is \*\*not\*\* the final customer payable amount: no

  discount is computed in this spec (§10 decision 6) and tax treatment is \*\*unresolved\*\* (§26

  UQ-1). Until UQ-1 is resolved, the interim amount MUST NOT be presented, labelled, or handed

  off as the \*\*final order total / final payable amount\*\* (see FR-12a, §26 UQ-1).

\- \*\*FR-11b (MUST — final payable & production handoff BLOCKED on UQ-1):\*\* The computation of

  the \*\*final customer payable amount\*\* and the \*\*production handoff of a final payable to the

  Orders/Payments contracts\*\* are \*\*BLOCKED\*\* until the authoritative tax treatment (§26 UQ-1)

  is decided and approved. Checkout MUST NOT implement the final payable calculation, MUST NOT

  pass an incomplete amount to Orders as the final payable, and MUST NOT assume tax is zero or

  invent a tax rule. (Dev/test verification against stubs MAY use the interim amount provided

  it is clearly the interim amount and never the authoritative final payable — §4.3, UQ-2.)

\- \*\*FR-11a (MUST — single monetary-input policy):\*\* Monetary and availability facts are

  \*\*server-authoritative\*\*. If a client request contains any monetary field (unit price, line

  subtotal, subtotal, delivery charge, or total) or any availability value, the server MUST

  \*\*ignore\*\* that supplied value and \*\*recompute\*\* the authoritative value from trusted

  sources before any order-creation request. This is the \*\*single, consistent policy\*\*: such

  fields are \*\*not rejected\*\* (their presence MUST NOT, by itself, fail the request) and are

  \*\*never trusted\*\* — they are discarded and recomputed. (Malformed values of fields the

  server *\*does\** consume authoritatively — e.g. quantity, which drives subtotal — are handled

  by validation under V-2.) A client therefore cannot influence the actual order total under

  any circumstance.

\- \*\*FR-12 (MUST):\*\* The system MUST present a \*\*clear, accessible summary\*\* showing per-line

  items (name, variant, unit price, quantity, line subtotal), \*\*subtotal\*\*, \*\*delivery

  charge\*\*, and the \*\*server-computed interim amount (subtotal + delivery)\*\*, all server-

  computed and in ZAR. The interim amount MUST be clearly distinguished from a final payable

  total and MUST NOT be labelled "total to pay"/"final total" while UQ-1 is unresolved

  (FR-12a). No discount line appears (discounts are out of scope, §8).

\- \*\*FR-12a (MUST — tax display is conditional on UQ-1):\*\* While tax treatment is unresolved

  (§26 UQ-1), the summary MUST NOT present the interim amount (subtotal + delivery) as the

  final, tax-settled payable amount, MUST NOT display a tax line, and MUST NOT imply tax is

  zero or already included. How tax is ultimately represented in the summary and in the final payable

  is \*\*conditional on the resolved UQ-1 decision\*\* and MUST NOT be designed or computed before

  that decision. (No discount placeholder of any kind is permitted — §8.)

**### Shipping quote**

\- \*\*FR-13 (MUST):\*\* The system MUST obtain the \*\*delivery charge\*\* via the trusted

  \`ShippingQuoteService\` contract (DEP-SHIPPING) for the entered deliverable address and the

  current (revalidated) cart. Checkout MUST NOT compute, guess, or hardcode a delivery charge.

\- \*\*FR-14 (MUST):\*\* The system MUST respect \*\*quote validity\*\*: if the quote is \*\*expired or

  no longer valid\*\* at the point of total computation or submission, the system MUST

  re-request a quote (or block submission) rather than submit a stale charge, with accessible

  feedback (see AC expired quote).

\- \*\*FR-15 (MUST):\*\* The system MUST \*\*handle shipping-provider failure\*\* gracefully: on quote

  failure/timeout it MUST present a safe, recoverable error and MUST NOT fabricate a charge,

  proceed with an unknown delivery cost, or create an order with an unverified total.

**### Review and correction**

\- \*\*FR-16 (MUST):\*\* The system MUST provide a \*\*review step\*\* where the customer can see all

  entered information and the full server-authoritative summary, and can \*\*go back to correct\*\*

  contact details, delivery address, and cart-driven issues before final submission, without

  losing other entered data (Decision 2).

**### Terms and privacy**

\- \*\*FR-17 (MUST):\*\* The system MUST require \*\*explicit acceptance of applicable terms\*\* before

  submission, present a \*\*separate privacy notice\*\*, and \*\*capture evidence of the accepted

  terms version\*\* (the identifier/version accepted and the time of acceptance), subject to

  applicable legal requirements (Decision 7; §26 UQ-3). Missing acceptance MUST block

  submission with an accessible error.

**### Order handoff and idempotency**

\- \*\*FR-18 (MUST):\*\* On valid submission, the system MUST \*\*request creation of a pending

  order\*\* via the Orders contract (DEP-ORDERS), passing the server-authoritative, revalidated

  checkout data (contact, delivery address, revalidated line items with current prices in

  ZAR cents, the trusted delivery charge in ZAR cents, the server-computed \*\*interim amount\*\*

  (subtotal + delivery), and the accepted-terms evidence). The amount passed MUST be clearly

  the interim amount, \*\*not\*\* a final payable: passing a final payable amount is \*\*BLOCKED on

  UQ-1\*\* (FR-11b), and the production order handoff of a final payable MUST NOT occur until

  UQ-1 is resolved. Checkout MUST NOT itself persist or own the authoritative order.

\- \*\*FR-19 (MUST — Checkout's idempotency responsibility):\*\* Checkout MUST guard against

  \*\*repeat submissions\*\* of the same checkout (e.g. prevent a resubmit while a submission is

  in flight, and avoid re-triggering order creation on back/refresh) and MUST generate and

  pass a \*\*stable idempotency signal\*\* through to the Orders contract (DEP-ORDERS) that is the

  same for retries of the same logical submission. Checkout's own guard is a usability/safety

  measure; it is \*\*not\*\* the authoritative guarantee.

\- \*\*FR-19a (MUST — Orders owns the authoritative guarantee):\*\* The \*\*authoritative\*\* guarantee

  that repeated or concurrent requests carrying the same idempotency signal cannot create

  multiple pending orders is \*\*owned by the Orders spec\*\* (DEP-ORDERS). Checkout MUST NOT

  implement a competing authoritative deduplication mechanism, MUST NOT introduce a

  Checkout-owned order model, and MUST rely on the Orders contract for the final guarantee.

\- \*\*FR-20 (MUST):\*\* The system MUST handle the \*\*typed outcome\*\* of order creation:

  - \*\*success\*\* → proceed to payment handoff (FR-22);

  - \*\*failure\*\* → present a safe, recoverable error and preserve entered data (no duplicate

    order);

  - \*\*uncertain outcome\*\* (e.g. timeout where creation may or may not have occurred) → Checkout

    MUST NOT blindly retry in a way that could create a duplicate; any retry MUST reuse the

    \*\*same stable idempotency signal\*\* (FR-19) and Checkout MUST present a safe, recoverable

    state. The \*\*authoritative\*\* reconciliation/recovery of uncertain order-creation outcomes

    (deciding whether an order actually exists and resolving it) is \*\*owned by the Orders

    spec\*\* (DEP-ORDERS); Checkout MUST NOT build its own authoritative order-recovery

    mechanism and MUST behave safely (no duplicate, no false confirmation) in the meantime.

\- \*\*FR-21 (MUST):\*\* The system MUST treat the created order as \*\*pending\*\* and MUST NOT

  represent it as paid, confirmed, or fulfilled anywhere in Checkout.

**### Payment handoff (no processing)**

\- \*\*FR-22 (MUST):\*\* After a pending order exists, the system MUST \*\*hand off to the Payments

  contract\*\* (DEP-PAYMENTS) to initiate payment, \*\*without\*\* implementing payment processing,

  provider SDKs, callbacks, or verification. Payment-method selection is deferred to Payments

  (Decision 4).

\- \*\*FR-23 (MUST):\*\* The system MUST treat payment as \*\*not yet verified\*\* throughout

  Checkout. Checkout MUST NOT display payment success/confirmation; the authoritative payment

  outcome is owned by the Payments spec. (Order confirmation UX belongs to Orders/Payments.)

**### Analytics**

\- \*\*FR-24 (MUST):\*\* The system MUST emit \*\*checkout progression and abandonment\*\* analytics

  only via the existing \`AnalyticsProvider\` allow-list boundary, and the payloads MUST contain

  \*\*no personal information\*\* (no name, email, phone, or address; no raw contact/address data)

  and no client-authoritative monetary values. The five catalogue and four cart events MUST

  remain unchanged.

\- \*\*FR-24a (MUST — Design must define precise, testable triggers):\*\* Event names and payload

  fields MAY be finalised in the Design phase, but Design MUST define, for \*\*every\*\* new

  checkout analytics event, its \*\*precise trigger\*\* (the exact server/UI condition that emits

  it) and its \*\*meaning\*\*, so each event is deterministically testable (allow-list + emission

  tests). "Abandonment" MUST be defined only in terms of \*\*reliably observable\*\* signals (e.g.

  a server-observable step reached without a subsequent step, or an explicit customer action);

  the requirements MUST NOT imply that every browser close, tab close, or dropped/disconnected

  session can be reliably detected, because it cannot. Any abandonment metric that depends on

  the absence of a later event MUST be stated as an inference, not a guaranteed detection.

**## 11. Business rules**

\- \*\*BR-1:\*\* Checkout is \*\*guest-only\*\* in Spec 4; no account is created or required.

\- \*\*BR-2:\*\* Delivery is \*\*courier delivery only\*\* (Decision 1).

\- \*\*BR-3:\*\* The \*\*interim amount\*\* = revalidated cart subtotal + trusted delivery charge, in

  integer ZAR cents; \*\*no discount\*\* is computed (Decision 6) and \*\*no tax\*\* is computed while

  UQ-1 is unresolved. This interim amount is \*\*not\*\* the final customer payable; the final

  payable calculation and its production handoff are \*\*BLOCKED on UQ-1\*\* (FR-11, FR-11b).

\- \*\*BR-4:\*\* All money is \*\*integer ZAR cents\*\*, server-computed; the client never supplies or

  influences price, delivery charge, subtotal, interim amount, or final payable.

\- \*\*BR-5:\*\* The cart remains \*\*purchase intent\*\*; Checkout does not reserve or decrement stock

  and does not guarantee price/availability until an order is created by the Orders spec.

\- \*\*BR-6:\*\* The \*\*delivery charge is owned by Shipping\*\* (Decision 5); Checkout only consumes a

  trusted quote and respects its validity.

\- \*\*BR-7:\*\* \*\*Order creation is owned by Orders\*\* (Decision 3); Checkout only requests a

  pending order and reacts to the typed result.

\- \*\*BR-8:\*\* \*\*Payment processing/verification is owned by Payments\*\* (Decision 4); Checkout

  only hands off and treats payment as unverified.

\- \*\*BR-9:\*\* A single checkout submission MUST correspond to \*\*at most one\*\* pending-order

  creation (idempotency, FR-19).

\- \*\*BR-10:\*\* Checkout contact/address data MUST NOT be retained long-term on the basis of the

  30-day cart retention window (Decision 2; §24).

**## 12. Data requirements (conceptual only — no schema design here)**

\- \*\*Checkout submission (conceptual):\*\* the server-authoritative, revalidated set of facts

  handed to the Orders contract — contact (name, email, telephone), SA delivery address,

  revalidated line items with current prices and quantities, trusted delivery charge, the

  server-computed \*\*interim amount\*\* (subtotal + delivery) in ZAR cents (explicitly not a

  final payable while UQ-1 is unresolved — FR-11b), accepted-terms evidence (version +

  timestamp), and an idempotency signal. This is a \*\*request to Orders\*\*, not a Checkout-owned

  persistent order.

\- \*\*Accepted-terms evidence (conceptual):\*\* which terms version was accepted and when,

  retained to the extent and for the duration that applicable law/the Orders record requires

  (UQ-3). Checkout does not define the authoritative storage location (that is an

  Orders/legal/Design decision).

\- \*\*In-flight checkout state (conceptual):\*\* entered contact/address and quote context,

  preserved through validation and navigation for the active checkout only (Decision 2),

  \*\*not\*\* a long-term store of PII.

\- \*\*No new catalogue/cart truth:\*\* Checkout MUST NOT create a second source of product,

  price, or availability truth; it revalidates against catalogue/cart (ST-equivalent to Spec

  3 ST-1..ST-3).

\- No table/column/index/model design appears in this document (that is Design, and the

  authoritative order model is the Orders spec's).

**## 13. Validation requirements**

\- \*\*V-1 (MUST):\*\* All checkout inputs (contact fields, SA address fields, terms acceptance,

  cart/token references, and any client-sent identifiers) MUST be \*\*Zod-validated at the

  server boundary\*\* before use (consistent with Spec 1/2/3).

\- \*\*V-2 (MUST):\*\* The system MUST reject: malformed name/email/telephone; incomplete/malformed

  SA address; missing terms acceptance; malformed cart token or malformed idempotency signal.

  Client-supplied \*\*monetary fields and availability values are NOT in the reject set\*\* — they

  are handled by the single monetary-input policy (FR-11a): ignored and recomputed, never

  trusted. (V-2 governs fields the server validates; FR-11a governs fields the server never

  trusts. The two sets do not overlap, so no field is simultaneously "rejected" and "ignored".)

\- \*\*V-3 (MUST):\*\* Validation failures MUST produce \*\*safe, typed, customer-appropriate\*\* errors

  that do not leak internal detail, and MUST preserve already-entered data (FR-4, FR-7).

**## 14. Privacy requirements**

\- \*\*PR-1 (MUST):\*\* Checkout collects personal information (name, email, telephone, delivery

  address). This data MUST be handled per the Brief (§11, §34) and steering (Product

  Principles §12, Engineering Standards §6): minimal collection, protected in transit and at

  rest where persisted, and \*\*not retained long-term\*\* on the basis of the cart retention

  window (Decision 2; BR-10).

\- \*\*PR-2 (MUST):\*\* A \*\*separate privacy notice\*\* MUST be presented at checkout (Decision 7).

\- \*\*PR-3 (MUST):\*\* Analytics payloads MUST contain \*\*no personal information\*\* (FR-24).

\- \*\*PR-4 (MUST):\*\* Observability/logging MUST scrub PII (no contact/address data in logs or

  error reports), consistent with Spec 3 O-1.

\- \*\*PR-5 (unresolved specifics):\*\* the authoritative retention period, lawful basis, and

  acceptance-evidence requirements MUST be confirmed before implementation (§26 UQ-3).

**## 15. Error and edge-case requirements**

\- \*\*E-1 (MUST):\*\* \*\*Empty/expired cart\*\* at entry or revalidation → block order creation;

  accessible redirect to cart/shop (FR-2).

\- \*\*E-2 (MUST):\*\* \*\*Changed price\*\* → use current price, show the change, require the customer

  to see the updated total before submit (FR-9).

\- \*\*E-3 (MUST):\*\* \*\*Unavailable/no-longer-purchasable item\*\* → do not proceed with that line,

  keep-and-flag, route to correct the cart; never silently alter the order (FR-10).

\- \*\*E-4 (MUST):\*\* \*\*Invalid customer or delivery details\*\* → reject with safe errors, preserve

  entered data (FR-3, FR-5, V-3).

\- \*\*E-5 (MUST):\*\* \*\*Unsupported/non-serviceable delivery address\*\* → block progression with an

  accessible, recoverable message; serviceability is the quote contract's decision (FR-6).

\- \*\*E-6 (MUST):\*\* \*\*Unavailable or expired shipping quote\*\* → re-request or block; never submit

  a stale/fabricated charge (FR-13, FR-14, FR-15).

\- \*\*E-7 (MUST):\*\* \*\*Server-side total tampering attempt\*\* (client-supplied price/delivery/

  subtotal/total or availability) → \*\*ignored and recomputed\*\* server-side per the single

  monetary-input policy; the request is not failed merely for carrying such a field, and

  submission uses only server-authoritative values (FR-11, FR-11a, S-2).

\- \*\*E-8 (MUST):\*\* \*\*Missing terms acceptance\*\* → block submission with an accessible error

  (FR-17).

\- \*\*E-9 (MUST):\*\* \*\*Duplicate submission\*\* (repeat/concurrent) → at most one pending order via

  idempotency (FR-19, BR-9).

\- \*\*E-10 (MUST):\*\* \*\*Order-creation failure\*\* → safe, recoverable error; no duplicate order;

  entered data preserved (FR-20).

\- \*\*E-11 (MUST):\*\* \*\*Uncertain order-creation outcome\*\* → no blind retry that risks a

  duplicate; rely on idempotency signal; present a safe state (FR-20).

\- \*\*E-12 (MUST):\*\* \*\*Payment not yet verified\*\* → never shown as paid/confirmed; handoff only

  (FR-22, FR-23).

**## 16. Security requirements**

\- \*\*S-1 (MUST):\*\* Checkout MUST be \*\*server-authoritative\*\*: the server determines cart

  validity, prices, availability, delivery charge (via trusted quote), total, and order-

  creation request. The client cannot set or alter any monetary value or availability.

\- \*\*S-2 (MUST):\*\* The system MUST apply the \*\*single monetary-input policy\*\* (FR-11a): ignore

  any client-supplied price/subtotal/delivery/total or availability value and recompute from

  trusted sources (anti-tampering, E-7). No monetary/availability value is ever trusted from

  the client, so the client cannot influence the actual order total.

\- \*\*S-3 (MUST):\*\* All boundary inputs MUST be validated (V-1); no trust of client-provided

  monetary values or identity.

\- \*\*S-4 (MUST):\*\* Checkout submission and quote endpoints/actions MUST have \*\*rate limiting /

  abuse protection\*\* appropriate to the boundary (consistent with Spec 3 S-4), and the

  submission path MUST be protected against duplicate submission (FR-19).

\- \*\*S-5 (MUST):\*\* \*\*No secrets in client bundles\*\*; UI MUST NOT import Prisma or any provider

  SDK (Orders/Payments/Shipping included); provider interactions stay behind application-level

  interfaces (DEP-\* contracts; §21).

\- \*\*S-6 (MUST):\*\* Personal data MUST be protected in transit and handled per §14; PII MUST NOT

  appear in analytics, logs, URLs, or client-exposed error detail.

**## 17. Accessibility requirements**

\- \*\*A-1 (MUST):\*\* The entire checkout flow (forms, summary, review, terms acceptance,

  progression, error/empty states) MUST be \*\*fully keyboard operable\*\* with visible focus and

  correct semantics ("Checkout is sacred"; Brief §33; UX §11; reuse Spec 1 form/state

  primitives).

\- \*\*A-2 (MUST):\*\* Form fields MUST have programmatic labels, accessible validation-error

  association, and \*\*screen-reader-announced\*\* errors and important state changes (e.g. price

  updated, item unavailable, address not serviceable, quote expired, submission result).

\- \*\*A-3 (MUST):\*\* Empty, loading, error, serviceability, and payment-handoff states MUST be

  accessible (reuse Spec 1 state primitives).

\- \*\*A-4 (MUST):\*\* Reduced-motion MUST be honoured for any checkout transitions; \*\*axe\*\* checks

  in CI; manual assistive-technology verification in the Definition of Done. Checkout MUST NOT

  introduce motion/discovery features that impede the flow (UX §8).

**## 18. Performance requirements**

\- \*\*P-1 (MUST):\*\* Checkout MUST be \*\*server-first\*\* and efficient; minimal client JavaScript;

  Spec 1 Core Web Vitals budgets preserved ("luxury is never slow"; Brief §32).

\- \*\*P-2 (SHOULD):\*\* Server revalidation and summary computation MUST use \*\*bounded queries\*\*

  (no N+1), reusing Spec 2/3 read paths.

\- \*\*P-3 (SHOULD):\*\* Checkout SHOULD feel fast on mobile; shipping-quote latency MUST be handled

  with accessible loading states and MUST NOT block the UI indefinitely (FR-15 covers failure).

**## 19. Analytics requirements**

\- \*\*AN-1 (MUST):\*\* The five Spec 2 catalogue events and the four Spec 3 cart events MUST remain

  \*\*unchanged\*\*.

\- \*\*AN-2 (MUST):\*\* Spec 4 introduces a small, explicit set of \*\*checkout progression and

  abandonment\*\* events, added to the existing allow-list via the existing guard pattern. Each

  event's precise trigger and meaning MUST be defined in Design (FR-24a) so it is

  deterministically testable. No events outside the approved union may be emitted (allow-list

  + test). Abandonment events MUST rely only on reliably observable signals (FR-24a).

\- \*\*AN-3 (MUST):\*\* Analytics payloads MUST contain \*\*no personal information\*\* and MUST NOT

  carry client-supplied monetary values as if authoritative (FR-24, PR-3).

\- \*\*AN-4 (MUST):\*\* Analytics is \*\*never transactional truth\*\*; the application/order record is

  authoritative.

**## 20. SEO requirements**

\- \*\*SEO-1 (MUST):\*\* Checkout routes MUST be \*\*non-indexable\*\* (private/transient), consistent

  with the existing \`/search\` and \`/cart\` handling (robots disallow + route metadata). No

  canonical/JSON-LD/sitemap entries for checkout.

**## 21. Integration / provider requirements**

\- \*\*IP-1 (MUST):\*\* The Orders, Payments, and Shipping dependencies MUST be consumed via

  \*\*application-level interfaces\*\* (DEP-ORDERS / DEP-PAYMENTS / DEP-SHIPPING), following the

  established provider-abstraction principle (Engineering Standards §15; Brief §35, §36). No

  concrete third-party SDK may be imported into UI or Domain.

\- \*\*IP-2 (MUST):\*\* Availability MUST continue to be consumed via the existing

  \`ReadOnlyStockAvailabilityProvider\`; no inventory provider is introduced.

\- \*\*IP-3 (MUST):\*\* Catalogue facts and cart state MUST be read via the existing Spec 2/Spec 3

  trusted read paths; Checkout introduces no competing catalogue/cart data access.

\- \*\*IP-4 (MUST):\*\* No courier/payment third-party integration is implemented in Spec 4; those

  live behind their future interfaces and are owned by their specs.

**## 22. Architecture constraints (mandatory; preserved from Spec 1/2/3)**

\- Next.js \*\*App Router\*\* modular monolith; strict TypeScript; PostgreSQL + Prisma; dependency

  direction UI → Application → Domain → Data/Integration → Providers.

\- \*\*UI MUST NOT import Prisma or any provider SDK\*\*; Prisma confined to \`src/data\`; Domain is

  framework/provider-independent; Application orchestrates use-cases; Domain owns checkout

  business rules (totals composition rule, validation rules) with no I/O.

\- \*\*Zod at boundaries; money in integer ZAR cents.\*\*

\- No NestJS, no separate backend, no microservices, no unnecessary infrastructure.

\- Checkout read/summary models follow the Spec 2/3 pattern (typed, Zod-validated application

  contracts consumed by UI).

\- Catalogue remains the single source of truth for product/variant/price/availability; the

  cart remains purchase intent, not an order.

\- AI is out of scope in Spec 4.

**## 23. Testing requirements**

\- \*\*T-1 (MUST):\*\* \*\*Domain unit tests\*\* for checkout rules: interim-amount composition

  (subtotal + delivery charge in integer cents), monetary invariants (no floats),

  terms-acceptance rule, and any pure validation/decision logic. Tests MUST treat subtotal +

  delivery as the

  \*\*interim amount\*\*, not a final payable. No discount computation exists; no tax computation

  and no final-payable computation exist while UQ-1 is unresolved (so none is tested — FR-11b).

\- \*\*T-2 (MUST):\*\* \*\*Application tests\*\* (DB-free, with stubbed DEP-ORDERS/DEP-PAYMENTS/

  DEP-SHIPPING and stubbed catalogue/availability) for: cart revalidation (changed price,

  unavailable item), quote request/validity/failure handling, server-authoritative interim

  amount (subtotal + delivery; never asserted as a final payable while UQ-1 is unresolved),

  idempotent order-creation request (duplicate/concurrent → one pending order), typed

  success/failure/uncertain handling, and payment-handoff-after-pending-order (payment

  unverified).

\- \*\*T-3 (MUST):\*\* \*\*Integration tests\*\* (DB-backed, CI \`db-verification\`) to the extent

  Checkout persists anything of its own (e.g. idempotency/acceptance evidence, if any lands in

  this spec) and to verify revalidation against real Postgres via the existing read paths.

  Where authoritative persistence belongs to Orders, those tests are the Orders spec's; Spec 4

  tests MUST NOT assert a Checkout-owned authoritative order model. (Exact persistence surface

  is a Design decision; see §26 UQ-2.)

\- \*\*T-4 (MUST):\*\* \*\*Component/axe tests\*\* for checkout UI: forms, validation-error

  association, summary, review, terms acceptance, and empty/error/serviceability/quote-expired/

  handoff states.

\- \*\*T-5 (MUST):\*\* \*\*E2E journey\*\* (CI, seeded data), deterministic: add product → view cart →

  \*\*proceed to checkout → enter details → obtain delivery quote → review → accept terms →

  submit → pending-order handoff → routed toward payment (payment unverified)\*\*, using

  stubbed Orders/Payments/Shipping contracts as required to keep the journey deterministic.

  The required cart journey (add → view → update quantity → remove) from Spec 3 MUST remain

  green.

\- \*\*T-6 (MUST):\*\* \*\*Architecture boundary tests\*\* MUST cover new checkout UI/modules (no

  Prisma or provider-SDK imports in UI; Orders/Payments/Shipping consumed via interfaces only).

\- \*\*T-7 (MUST):\*\* \*\*Security tests\*\* proving (a) client-supplied monetary/availability fields

  are \*\*ignored and recomputed\*\* server-side (not merely rejected) so the client cannot

  influence the total (FR-11a), and (b) duplicate/concurrent submissions result in at most one

  pending order (Checkout guard + stable idempotency signal; the authoritative guarantee is

  Orders'). Checkout-side tests MAY use a stubbed Orders contract that asserts the same

  idempotency signal is received for retries.

\- \*\*T-8 (MUST):\*\* \*\*Analytics allow-list test\*\* proving only the approved event union (five

  catalogue + four cart + the new checkout events) can be emitted and that payloads carry no

  PII.

\- \*\*T-9 (MUST):\*\* \*\*Privacy test\*\* proving no PII is emitted to analytics or logs from the

  checkout path.

**## 24. Observability requirements**

\- \*\*O-1 (MUST):\*\* Checkout failures (validation, quote failure, order-creation failure/

  uncertain) MUST be observable via the existing server-side Sentry integration \*\*with PII

  scrubbing\*\* — never log contact/address data, tokens, or raw submission payloads.

\- \*\*O-2 (SHOULD):\*\* Key checkout steps (entry, quote obtained, submit requested, order-create

  result, payment handoff) SHOULD be traceable by safe, non-sensitive context (step name,

  typed error code, idempotency correlation id) to diagnose issues without logging PII.

**## 25. Migration / backward-compatibility requirements**

\- \*\*MG-1 (MUST):\*\* Any Checkout-owned persistence introduced in this spec MUST use the normal

  \*\*additive\*\* Prisma migration workflow (new migration, \*\*UTF-8 without BOM\*\*; never editing

  \`20260918124342_catalogue_init\` or the Spec 3 cart migration). Spec 4 MUST NOT introduce the

  authoritative order model (that is the Orders spec).

\- \*\*MG-2 (MUST):\*\* Spec 1/2/3 schema, contracts, the availability boundary, the cart

  token/retention behaviour, and the existing catalogue + cart analytics events MUST remain

  intact.

\- \*\*MG-3 (MUST):\*\* No inventory/availability tables may be introduced; the \`db\:verify\`

  forbidden-table checks MUST continue to pass.

\- \*\*MG-4 (MUST):\*\* CI (\`secret-scan\`, \`quality-gates\`, \`db-verification\`) MUST continue to pass;

  new DB-backed tests (if any) run in \`db-verification\`.

**## 26. Open questions / unresolved requirements (MUST remain visible; do NOT silently decide)**

\- \*\*UQ-1 — Tax treatment (BLOCKING for a launch-ready final total).\*\*

  \*\*Question:\*\* What is the authoritative tax treatment (e.g. VAT) required for the final

  payable total in V1? \*\*Impact:\*\* The server-computed subtotal + delivery charge is \*\*not\*\* a

  launch-ready final payable amount while tax treatment is unresolved; the amount shown and

  handed to Orders/Payments would be \*\*incomplete\*\* for launch until this is resolved.

  \*\*Constraint:\*\* Checkout MUST NOT silently assume tax is zero, MUST NOT present subtotal +

  delivery as the final tax-settled payable, and MUST NOT implement or design a tax

  calculation or a tax summary line without approval. All tax display behaviour is

  \*\*conditional on the resolved UQ-1 decision\*\* (FR-11, FR-12a). \*\*Resolved by:\*\* an explicit

  product/finance/legal decision before Checkout implementation; the authoritative tax

  computation may belong to Checkout, Orders, or a dedicated pricing concern — to be decided

  when UQ-1 is answered.

\- \*\*UQ-2 — Dependency sequencing / end-to-end verifiability.\*\*

  \*\*Question:\*\* In what order will the Orders, Payments, and Shipping contracts become

  available, and what is the authoritative shape of each? \*\*Impact:\*\* Complete end-to-end

  checkout verification (real pending-order creation, real quote, real payment initiation)

  \*\*depends\*\* on those contracts existing; until then, Checkout can only be verified against

  \*\*stubbed\*\* contracts (dev/test only, never production-authoritative — §4.3 BR-STUB-1..4).

  \*\*Production launch readiness REQUIRES the real owning contracts to be integrated and

  verified\*\* (BR-STUB-3). \*\*Constraint:\*\* Checkout MUST NOT independently expand its scope to

  implement Orders, Payments, or Shipping — inside Checkout or otherwise — to make itself

  end-to-end testable or to avoid the dependency (BR-STUB-4). \*\*Resolved by:\*\* the

  sequencing/availability of the Orders, Payments, and Shipping specifications (and

  confirmation of whether Spec 4 may ship, pre-launch, verified against dev/test stubs pending

  them).

\- \*\*UQ-3 — Terms, privacy, legal obligations, and acceptance evidence.\*\*

  \*\*Question:\*\* What are the actual terms and privacy documents, the applicable legal

  obligations (e.g. SA consumer/data-protection law), the required \*\*retention period\*\* for

  checkout contact/address data and accepted-terms evidence, and the required \*\*form of

  acceptance evidence\*\*? \*\*Impact:\*\* FR-17, §12 (accepted-terms evidence), §14 (retention), and

  PR-5 cannot be finalised for implementation without these facts; getting retention or

  acceptance evidence wrong has legal consequences. \*\*Constraint:\*\* MUST be confirmed before

  implementation; MUST NOT be silently decided. \*\*Resolved by:\*\* a product/legal decision,

  coordinated with the Orders spec (which owns the authoritative order record) and privacy

  requirements.

\- \*\*UQ-4 — Telephone number: required or optional?\*\*

  \*\*Question:\*\* Is the customer \*\*telephone number mandatory\*\* at checkout, or optional?

  \*\*Impact:\*\* Neither the Master Product Brief (§8, §11) nor any approved spec establishes

  this; FR-3/FR-3a collect the field but cannot finalise its required/optional enforcement, and

  the validation rules (V-2) and acceptance criteria depend on the answer. \*\*Constraint:\*\* MUST

  NOT be silently decided; Checkout MUST NOT invent courier-specific telephone rules (courier

  field needs are owned by Shipping, DEP-SHIPPING). \*\*Resolved by:\*\* a product decision,

  informed by what the eventual Shipping/courier contract and the Orders record actually

  require for contact/delivery.

**## 27. Acceptance criteria (testable scenarios)**

Written as Given/When/Then; each maps to the FRs/edge cases above and to §23 tests.

\- \*\*AC-1 Guest checkout (happy path, dev/test stubbed contracts):\*\* *\*Given\** a guest with a

  valid, available cart, *\*when\** they enter valid contact details and a serviceable SA address,

  obtain a valid delivery quote, review the summary, accept applicable terms, and submit,

  *\*then\** the system requests exactly one pending order via DEP-ORDERS carrying the

  server-authoritative \*\*interim amount\*\* (subtotal + delivery charge, ZAR cents) — explicitly

  \*\*not\*\* a final payable — hands off to DEP-PAYMENTS, and shows payment as \*\*not yet

  verified\*\*. This AC MUST NOT be interpreted as passing a final payable to Orders; the final

  payable and its production handoff remain \*\*BLOCKED on UQ-1\*\* (FR-11b), so this happy path is

  verifiable only against dev/test stubs (§4.3) pending UQ-1 and UQ-2.

  (FR-1,3,5,11,11b,12,12a,13,16,17,18,21,22,23)

\- \*\*AC-2 Empty/expired cart:\*\* *\*Given\** an empty or expired cart, *\*when\** the guest enters

  checkout or reaches server revalidation, *\*then\** order creation is blocked and an accessible

  message routes them back to cart/shop. (FR-2, E-1)

\- \*\*AC-3 Changed price:\*\* *\*Given\** a line whose catalogue price changed since add, *\*when\** the

  cart is revalidated at checkout, *\*then\** the current price is used, the change is announced

  accessibly, and the customer must see the updated total before submitting. (FR-9, E-2)

\- \*\*AC-4 Unavailable product:\*\* *\*Given\** a line that is now unavailable/not purchasable, *\*when\**

  revalidation runs, *\*then\** the system does not proceed with that line, flags it accessibly,

  and routes the customer to correct the cart (no silent drop). (FR-10, E-3)

\- \*\*AC-5 Invalid customer/delivery details:\*\* *\*Given\** malformed name/email/telephone or an

  incomplete/malformed SA address, *\*when\** the guest submits the step, *\*then\** the system rejects

  with safe, associated, screen-reader-announced errors and preserves entered data. (FR-3,4,5,7;

  V-2,3; E-4; A-2)

\- \*\*AC-6 Unsupported delivery address:\*\* *\*Given\** an address the quote contract reports as

  \*\*not serviceable\*\*, *\*when\** a quote is requested, *\*then\** progression is blocked with an

  accessible, recoverable message. (FR-6, E-5)

\- \*\*AC-7 Unavailable/expired shipping quote:\*\* *\*Given\** a quote that fails, times out, or has

  expired at total/submit time, *\*when\** Checkout needs the charge, *\*then\** it re-requests or

  blocks and never submits a stale/fabricated charge. (FR-13,14,15; E-6)

\- \*\*AC-8 Total tampering protection:\*\* *\*Given\** a client submission carrying a forged price,

  delivery charge, subtotal, total, or availability value, *\*when\** the server processes it,

  *\*then\** those values are \*\*ignored and recomputed\*\* from trusted sources before any order

  request (the request is not failed merely for carrying them), and the client cannot influence

  the actual total. (FR-11, FR-11a; S-1,2,3; E-7; T-7)

\- \*\*AC-9 Missing terms acceptance:\*\* *\*Given\** terms not accepted, *\*when\** the guest attempts to

  submit, *\*then\** submission is blocked with an accessible error. (FR-17, E-8)

\- \*\*AC-10 Duplicate submission:\*\* *\*Given\** a guest double-submits or submits concurrently with

  the same checkout, *\*when\** the requests reach the order boundary, *\*then\** at most one pending

  order is created (idempotency). (FR-19; BR-9; E-9; T-7)

\- \*\*AC-11 Successful pending-order handoff:\*\* *\*Given\** a valid submission, *\*when\** DEP-ORDERS

  returns success, *\*then\** Checkout proceeds to payment handoff and treats the order as pending

  (never paid/confirmed). (FR-18,20,21,22)

\- \*\*AC-12 Failed order creation:\*\* *\*Given\** DEP-ORDERS returns failure, *\*when\** Checkout handles

  it, *\*then\** a safe, recoverable error is shown, entered data is preserved, and no duplicate

  order is created. (FR-20; E-10)

\- \*\*AC-13 Uncertain order-creation outcome:\*\* *\*Given\** an uncertain result (e.g. timeout),

  *\*when\** Checkout handles it, *\*then\** it does not blindly retry in a way that could duplicate,

  relies on the idempotency signal, and presents a safe state. (FR-20; E-11)

\- \*\*AC-14 Payment not yet verified:\*\* *\*Given\** a pending order handed to DEP-PAYMENTS, *\*when\**

  Checkout renders the result, *\*then\** payment is shown as \*\*not yet verified\*\* and never as

  paid/confirmed. (FR-22,23; E-12)

\- \*\*AC-15 Analytics privacy:\*\* *\*Given\** checkout progression and abandonment, *\*when\** analytics

  events are emitted, *\*then\** only allow-listed events fire and \*\*no personal information\*\* (and

  no client-authoritative money) appears in payloads. (FR-24; AN-2,3; PR-3; T-8,9)

\- \*\*AC-15a Analytics triggers are reliably observable:\*\* *\*Given\** the checkout analytics events

  defined in Design, *\*when\** their triggers are exercised, *\*then\** each event fires on its

  precisely defined, reliably observable trigger, and no event claims to detect an

  unobservable signal such as a browser/tab close or a dropped connection; abandonment is

  expressed as an inference from the absence of a later step, not as guaranteed detection.

  (FR-24a; AN-2)

\- \*\*AC-16 Keyboard & screen-reader accessibility:\*\* *\*Given\** a keyboard-only or

  screen-reader user, *\*when\** they complete or recover from errors across the whole flow, *\*then\**

  all controls are operable with visible focus, labels, and announced errors/state changes, and

  reduced motion is honoured. (A-1..A-4; T-4)

\- \*\*AC-17 Telephone decision honoured:\*\* *\*Given\** the resolved UQ-4 decision, *\*when\** the guest

  submits with the telephone field empty, *\*then\** the system enforces the field as required or

  accepts it as optional \*\*according to that decision\*\* and never according to an invented

  courier rule. (While UQ-4 is unresolved, this AC cannot be finalised — recorded as pending.)

  (FR-3a; UQ-4)

**## 28. Definition of Done (for this spec, once implemented and approved)**

\- All MUST requirements satisfied and tested; every requirement traceable to a test.

\- DB-independent gates green: format, lint (incl. boundary rules), strict typecheck,

  unit/component/axe/architecture tests, production build, Storybook build, dependency audit.

\- DB-dependent gates green in CI \`db-verification\`: any additive migration deploy, seed, schema

  verify (still no inventory tables; forbidden-table checks pass), checkout integration tests

  (as applicable), and the checkout E2E journey (with stubbed Orders/Payments/Shipping as

  required), while the Spec 3 cart E2E remains green.

\- Server-authoritative interim-amount computation/revalidation proven by tests (client-supplied

  monetary/availability fields ignored and recomputed, per FR-11a); the interim amount (subtotal

  + delivery) is never asserted or handed off as a final payable; exactly one pending order per

  submission (Checkout guard + stable idempotency signal; Orders owns the authoritative

  guarantee) proven.

\- The \*\*final customer payable calculation and the production order handoff of a final

  payable\*\* remain \*\*NOT started\*\* and \*\*BLOCKED on UQ-1\*\* (FR-11b); implementation is not

  "done" for production until UQ-1 is resolved/approved and the final payable is correctly

  computed and handed off via the real Orders/Payments contracts (BR-STUB-3).

\- No PII in analytics/logs; privacy notice present; accepted-terms evidence captured per the

  resolved UQ-3 decision.

\- Boundaries intact: UI imports no Prisma/provider SDK; Orders/Payments/Shipping consumed via

  interfaces only; catalogue remains source of truth; cart remains intent; no inventory ops.

\- Only the approved analytics event union emitted; catalogue and cart events unchanged.

\- UQ-1 (tax), UQ-2 (dependency sequencing), UQ-3 (terms/privacy/retention/evidence), and UQ-4

  (telephone required/optional) explicitly \*\*resolved and approved\*\* before implementation is

  considered done. Production launch readiness additionally requires the real Orders, Payments,

  and Shipping contracts integrated and verified (BR-STUB-3).

\- Reviewed against Master Product Brief, Product Principles, UX & Design Principles,

  Engineering Standards, and AI Guidelines; no out-of-scope features.

\---

**## Scope boundary (summary)**

\- \*\*MUST include:\*\* guest checkout from the Spec 3 cart (no registration); contact (name +

  email required; telephone collected, required/optional pending UQ-4) collection +

  validation; SA courier delivery address collection + validation; server-side cart/price/

  variant/availability revalidation; a single monetary-input policy (client monetary/

  availability fields ignored and recomputed); a server-authoritative ZAR-cents \*\*interim

  amount\*\* (subtotal + trusted delivery charge) that is explicitly \*\*not\*\* the final payable

  (the final payable calculation and production handoff are BLOCKED on UQ-1 — FR-11b);

  clear line/subtotal/delivery/interim-amount summary; shipping quote via a trusted contract with

  serviceability, validity, and failure handling; review-and-correct; explicit terms

  acceptance + separate privacy notice + accepted-terms-version evidence; safe pending-order

  creation \*\*request\*\* via the Orders contract; payment \*\*handoff\*\* via the Payments contract

  (no processing); Checkout-side duplicate-submission guard + stable idempotency signal (Orders

  owns the authoritative guarantee); validation/security/privacy/error-recovery/accessibility/

  responsive/performance; checkout progression + abandonment analytics with \*\*no PII\*\* and

  reliably observable triggers.

\- \*\*MAY include:\*\* a lightweight accessible progress indicator; short-lived in-flow

  preservation of entered data. (No tax or discount placeholder: discounts are out of scope,

  and any tax display is conditional on the unresolved UQ-1 decision — FR-12a.)

\- \*\*MUST remain out of scope:\*\* payment-provider SDKs/initiation internals/webhooks/

  verification/refunds/reconciliation; an independent/competing order system, order model,

  order-history/detail/admin screens, or fulfilment; courier integrations/labels/tracking and

  shipping-rate/serviceability/validity \*\*rule ownership\*\*; discount codes/promotions/loyalty;

  inventory operations (reservation/decrement/release/warehouses); accounts/auth/registration/

  saved addresses/profiles/guest-cart merge; tax computation (pending UQ-1); AI/gifting/

  wishlist/loyalty/referrals/UGC and any other future spec.

**## 29. Prior-spec / architecture conflict check**

No genuine conflicts with the approved architecture or Spec 1/2/3 were found. Specifically:

\- \*\*Cart = intent, not order:\*\* preserved — Checkout only reads/revalidates the cart and

  requests a pending order; it does not convert the cart into an order itself (Spec 3 BR-6).

\- \*\*Source of truth:\*\* preserved — Checkout revalidates against catalogue/cart trusted read

  paths and never becomes a second source of price/availability truth (Spec 2; Spec 3

  ST-1..ST-3).

\- \*\*Money/boundaries/layering:\*\* preserved — integer ZAR cents, Zod at boundaries, UI free of

  Prisma/provider SDKs, modular monolith (Spec 1/2/3; Engineering Standards §2–§6).

\- \*\*Inventory boundary:\*\* preserved — no reservation/decrement; availability stays advisory via

  the read-only provider (Spec 3 IB-1..IB-4).

\- \*\*Analytics governance:\*\* preserved — new events added only via the existing allow-list;

  existing nine events unchanged; no PII (Spec 2/3 analytics rules).

\- \*\*Future-spec ownership:\*\* respected — Orders owns order creation/idempotency/uncertain-

  outcome recovery; Payments owns initiation/verification; Shipping owns serviceability/quotes/

  validity/charges. Checkout defines only the contracts it consumes (Brief §9, §10, §35).

The items requiring your decision are the \*\*four\*\* unresolved questions in §26:

1\. \*\*UQ-1\*\* — Tax treatment (blocks the final payable calculation and production order handoff).

2\. \*\*UQ-2\*\* — Orders, Payments, and Shipping dependency sequencing.

3\. \*\*UQ-3\*\* — Terms, privacy, legal obligations, retention, and acceptance evidence.

4\. \*\*UQ-4\*\* — Whether the telephone number is required or optional.

All four remain unresolved and are recorded, not decided.