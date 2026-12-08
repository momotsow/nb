# Ndalo Bloom Decision Log

The handover pack requires a decision log and recorded assumptions. Status values: PROPOSED (my recommendation, needs owner OK), OPEN (owner must decide), ACCEPTED.
Last updated: 19 November 2026 (Spec 3 Definition of Done record added).

| ID | Decision / assumption | Status | Owner | Affects |
|---|---|---|---|---|
| D-01 | Specs 1 and 2 were not in the handover pack. Their requirements are reconstructed from references in Specs 3/4, the Brief and the Technical prompt. Spec 3 mentions an applied migration `20260918124342_catalogue_init`, but this repo has no migrations, so a fresh `catalogue_init` is created. | PROPOSED | Owner: confirm or supply originals | Specs 1, 2 |
| D-02 | Scaffold loads DM Sans. Brand Bible names Manrope. Proposal: switch to Manrope. Hex values and font licensing remain provisional until design sign-off. Implemented in `src/app/layout.tsx` (Manrope via `next/font/google`, `--font-manrope`) and flagged PROVISIONAL in code; new semantic token values (`--nb-focus/danger/success/border/muted`) are also provisional. | PROPOSED (implemented, provisional) | Owner / design | Spec 1 |
| D-03 | `prisma/schema.prisma` v0.1 draft is reduced to catalogue models for Spec 2. The full draft is archived at `docs/deferred/schema-v0.1-draft.prisma`. Other models return in their own specs. | PROPOSED | Owner | Spec 2 |
| D-04 | `.env.example` and `src/lib/env.ts` hard-code `PAYMENT_PROVIDER=bobpay`. The Technical prompt says no payment provider is chosen (Paystack and PayFast were also mentioned). Proposal: remove provider settings until the Payments spec. | OPEN (payment provider) | Owner | Spec 1, Payments |
| D-05 | Draft `saleCents` dropped (no sale-pricing requirement). Seed data is fictional, prefixed `SEED-`. The provisional launch boxes and planning prices (R699/R749/R899) are not used as data. | PROPOSED | Owner | Spec 2 |
| D-06 | Cart stores `lastSeenPriceCents` per line solely to detect price changes (FR-13). It is never displayed or used for totals. Re-baselined when the customer updates quantity or re-adds the line. Consequence: the "price updated" notice stays until then. | PROPOSED | Owner | Spec 3 |
| D-07 | Rate limiting uses a Postgres-backed counter behind a `RateLimiter` interface (serverless instances cannot share in-memory counters; no new infrastructure). Spec 2 search uses a dev-only in-memory placeholder until Spec 3 lands. | PROPOSED | Owner | Specs 2, 3 |
| D-08 | No inventory system exists. Spec 2 ships a read-only availability interface (`ReadOnlyStockAvailabilityProvider`), a `withFailClosed` wrapper and a deterministic stub for tests and seeded e2e. **Launch stance:** production cannot go live on the stub. With `APP_ENV=production` and no registered implementation, `getAvailabilityProvider` throws a clear error and never falls back to the stub (`src/integrations/availability/config.ts`, covered by `availability.test.ts`). An Inventory spec owns the real implementation (or a manually maintained availability source, if the owner chooses). **Launch blocker** until that exists. Boot-time guard: `src/instrumentation.ts` calls `assertAvailabilityConfiguredForBoot()` when the server starts (skipped during `next build`), so a production server with no registered implementation fails at startup. The lazy guard in `getAvailabilityProvider` remains as a second line of defence. A future Inventory spec must call `registerAvailabilityProvider()` before this runs. | OPEN (launch blocker) | Owner; Inventory spec | Specs 2, 3, 4 |
| D-09 | `search_performed` analytics carries query length and result count, not the raw query, to keep personal data out of analytics. | PROPOSED | Owner | Spec 2 |
| D-10 | Expired carts are ignored on read and purged opportunistically on mutation. No scheduler. | PROPOSED | Owner | Spec 3 |
| D-11 | Cart subtotal excludes lines flagged unavailable, so the customer never sees a figure that includes something they cannot buy. Source requirements say "subtotal" without stating this. | OPEN (needs confirmation) | Owner | Spec 3 |
| D-12 | Display-only discount/shipping placeholders (allowed as MAY) are not built. | PROPOSED | Owner | Spec 3 |
| D-13 | Cart 30-day retention slides on mutations only, because cookies cannot be set during render. | PROPOSED | Owner | Spec 3 |
| D-14 | Claims denylist (R7.2) starts as: cure, treat, heal, anxiety, insomnia, pain, plus common inflections (e.g. treatment, healing, cures, painful). Enforced by `src/lib/copy-rules.test.ts`; extend the `CLAIMS_DENYLIST` constant there. Scope is all `src` files except tests, stories, `.d.ts` and `generated`. Code comments are scanned too. | PROPOSED | Owner: approve or extend list | Spec 1 |

## Spec 1 Definition of Done record

Automated gates run locally, all passing: `format:check`, `lint`, `typecheck`, `test` (14 files, 116 tests, includes axe in both themes and keyboard tests), `build` (Next.js production build), `storybook:build`, `test:e2e` (5 Playwright tests with axe on home, 404 and theme toggle, both themes). CI workflow results are not verified here; they run on GitHub once pushed.

Keyboard notes (automated only): focus visibility and Enter/Space activation of primitives are covered by component keyboard tests; skip link, theme toggle persistence and no-flash are covered by Playwright. No manual pass in a real browser has been recorded.

Screen-reader review: **PENDING human sign-off.** No NVDA, JAWS, VoiceOver or TalkBack testing was done. axe clean results do not replace it. Spec 1 Definition of Done is not fully met until a person records this pass.

## Spec 2 Definition of Done record

Run locally on Windows. The shell had `DATABASE_URL` pointing at a local Postgres on :5432 that was not running (no Docker or psql installed). So the DB gates ran against the Neon dev database from `.env`, the same database the CI `db-verification` job uses. The owner approved this.

| Gate | Command | Result |
|---|---|---|
| Format | `npm run format:check` | Pass |
| Lint | `npm run lint` | Pass |
| Typecheck | `npm run typecheck` | Pass |
| Migration on empty Postgres | `npx prisma migrate deploy` (Neon dev DB had no catalogue tables beforehand) | Pass: `20260101000000_catalogue_init` applied |
| Migration re-run | `npx prisma migrate deploy` again | Pass: no pending migrations |
| Seed | `npm run db:seed` | Pass: 4 products, 6 variants |
| No inventory tables | `npm run db:verify` | Pass: 9 tables match the allowed set |
| Unit, application, component, axe, keyboard, architecture, copy-rules, SEO snapshot, analytics allow-list, integration tests | `npm test` with `TEST_DATABASE_URL` set | Pass: 23 files, 267 tests, 0 skipped |
| Build | `npm run build` | Pass |
| Storybook | `npm run storybook:build` | Pass |
| E2E (stub journey, fail-closed banner, axe, Spec 1 smoke) | `npm run test:e2e` | Pass: 10/10 |
| Dependency audit | `npm audit --audit-level=high` | Pass at the high threshold. 4 moderate advisories remain (via `glob` > `minimatch`). |

Notes:
- Without `TEST_DATABASE_URL`, the 17 Postgres integration tests are skipped by design, and `npm test` reports 250 passed, 17 skipped.
- The first integration run had one timeout: the "empty, no-result, out-of-range and operator-like input" search test hit the 5 s default. That test makes about 7 sequential round trips to the remote Neon database (us-east-2). The suite now sets a 30 s per-test timeout (`src/data/catalogue/catalogue-data.test.ts`). No assertions changed.
- CI results on GitHub (`quality-gates`, `db-verification`) were not observed here. Requirements section 7 asks for both CI jobs green, so this stays open until a pushed run is checked.
- D-08 finding (lazy production guard) resolved afterwards with a boot-time check in `src/instrumentation.ts`. See D-08.

### Manual assistive-technology (AT) notes

Automated coverage that ran and passed: axe (wcag2a/2aa/21aa) on shop, product (stub and fail-closed) and search pages in Playwright; vitest-axe on catalogue components in both themes; component keyboard tests for VariantSelector (arrow keys), ProductGallery thumbnails, Filters and Pagination; the disabled add-to-cart is described by its explanation; live-region announcement of availability on variant change at component level.

Manual checks, all **PENDING human verification**. None were done. Automated results do not replace them.

- [ ] Keyboard-only pass in a real browser: shop > filters > pagination > collection > product > variant change > add-to-cart (disabled and enabled) > search. Check focus order, visible focus and no traps.
- [ ] Screen reader on the product page (NVDA + Firefox/Chrome on Windows, VoiceOver + Safari on macOS/iOS). Confirm a variant change announces price and availability once, without repeats.
- [ ] Screen reader on the fail-closed banner: it is announced, and the disabled add-to-cart explains why.
- [ ] Screen reader on search: the result count status is announced after submit, and the no-results state is announced.
- [ ] Gallery: alt text is meaningful, and thumbnail controls are named and operable by keyboard and touch (TalkBack on Android).
- [ ] 200% zoom and 320 px reflow on shop and product pages, in both themes.
- [ ] Reduced-motion preference respected on loading skeletons.

Spec 2 Definition of Done is **not fully met** until a person records the manual AT pass above, both CI jobs are confirmed green.

## Spec 3 Definition of Done record

Run locally on Windows. The shell had no `DATABASE_URL` (it exists only in `.env`). The owner **explicitly authorised** using the Neon dev database from `.env` for the cart migration and DB gates. `DATABASE_URL` was loaded from `.env` into the shell, and `TEST_DATABASE_URL` was set to the same dev database (no separate test database exists). No reset or data-deleting commands were used. Secret values are not recorded here.

| Gate | Command | Result |
|---|---|---|
| Format | `npm run format:check` | Pass |
| Lint (incl. boundary rules) | `npm run lint` | Pass |
| Typecheck | `npm run typecheck` | Pass |
| Unit, component, axe, keyboard, architecture, copy-rules, analytics allow-list, cart DB integration | `npm test` with `TEST_DATABASE_URL` set | Pass: 31 files, 393 tests passed, 0 skipped (the 20 cart DB integration tests ran) |
| Build | `npm run build` | Pass |
| Storybook | `npm run storybook:build` | Pass |
| Dependency audit | `npm audit --audit-level=high` | Pass: `npm audit` reports 0 vulnerabilities (re-run after the fix below). CI failed earlier because a new advisory flagged `cross-spawn` 7.0.0 - 7.1.0 as critical (command and argument injection on Windows) and `glob` <= 14.0.5 / `minimatch` 7.0.0 - 11.0.9 as moderate. Fix: `npm audit fix` moved `cross-spawn` 7.0.6 to 7.1.2 and `minimatch` 11.0.9 to 11.0.11 (lockfile only); `package.json` override `"glob": "14.0.8"` replaces `glob` 13.0.7, a dev-only dependency of Storybook's docgen plugin. No direct dependency changed. Gates re-run after the fix: lint, typecheck, format:check, test (393/393), build, storybook:build and e2e (14/14) all pass. |
| E2E | `npm run test:e2e` with `DATABASE_URL` set | Pass: 14 of 14. The 3 earlier `e2e/cart.spec.ts` failures (add/update/remove, persistence across reload, unavailable item flagged) now pass with no code change. Root cause was the missing database in the earlier run, not a code defect. |
| Migration `cart_init` deploy and re-run | `prisma migrate deploy` (twice) | Pass, exit 0 both times. 2 migrations found. Both runs reported "No pending migrations to apply", so `cart_init` was already applied to the dev database before this run. Idempotent re-run is confirmed; a first-time apply was **not** observed in this run. |
| Seed | `npm run db:seed` | Pass: 4 products, 6 variants |
| Schema verify | `npm run db:verify` | Pass: 12 tables match the allowed set |
| CI `secret-scan`, `quality-gates`, `db-verification` | GitHub | **PENDING** (not observed; runs on GitHub once pushed) |

All automated local gates are green. **The Spec 3 Definition of Done is still NOT fully met.** Open items needing a person or GitHub: manual AT pass (`docs/manual-at-test-script.md` section G), owner acknowledgement of C1-C5 and D-11, and CI runs.
Analytics allow-list (checked in `src/integrations/analytics/events.ts`): exactly nine events. Five Spec 2 catalogue events (`product_viewed`, `search_performed`, `collection_viewed`, `category_viewed`, `product_relationship_clicked`) plus four cart events (`add_to_cart`, `cart_viewed`, `cart_quantity_updated`, `remove_from_cart`). `git diff` against HEAD shows only 16 added lines in that file, so the catalogue schemas are unchanged.

### Clarifications recorded (from `.kiro/specs/shopping-cart/requirements.md`; owner acknowledgement still PENDING)

- C1 (FR-13): `lastSeenPriceCents` stored per line for price-change detection only. See D-06.
- C2 (FR-8): 30-day retention slides on mutations only. See D-13.
- C3 (S-4): Postgres-backed fixed-window rate limiter behind `RateLimiter`. See D-07.
- C4: Expired carts ignored on read, purged on mutation, no scheduler. See D-10.
- C5 (E-6): "Max quantity reached" is a typed action result announced via a live region.
- D-11 (subtotal excludes unavailable lines) stays OPEN. D-12 (no display-only discount/shipping placeholders) stays PROPOSED.

### Manual assistive-technology notes (Spec 3)

Automated coverage that passed: axe on cart components (stories/component tests), keyboard tests for the cart UI, and the live-region announcements at component level. The axe check of the `/cart` page in Playwright is part of the cart e2e spec, which passed.

Manual checks, all **PENDING human verification**. None were done:

- [ ] Keyboard-only pass in a real browser: product > add to cart > cart > change quantity > remove > clear > empty state.
- [ ] Screen reader (NVDA + Firefox/Chrome; VoiceOver + Safari) announces add result, max-quantity notice, quantity change, removal, price-updated and unavailable notices once each.
- [ ] Quantity control is operable and named by keyboard, touch and screen reader.
- [ ] 200% zoom and 320 px reflow on `/cart`, both themes.
- [ ] Reduced-motion respected.

## Open business decisions carried from the handover (unresolved, not decided here)

- Spec 4 UQ-1 tax/VAT treatment; UQ-2 Orders/Payments/Shipping contracts and order; UQ-3 terms, privacy and retention; UQ-4 telephone required. Spec 4 stays blocked on these.
- Payment provider, courier provider, auth provider, hosting/DB vendor, analytics vendor, error-reporting vendor, media vendor, AI provider.
- Final brand assets: logo master file, Figma frames, hex values, fonts.
- Product formulations, claims, prices, packaging and suppliers.

## Notes on the existing repo (not changed by these specs yet)

- `.env` exists on disk and is git-ignored. Spec 1 task 1 verifies it is not tracked.
- `next.config.ts` has `cacheComponents` and `partialPrefetching` on. Designs account for this.
- The Spec 4 Tasks draft (`Latest_Project_Update_2026-11-10_A/B.txt`, identical files) references a Design document that was not in the pack.
