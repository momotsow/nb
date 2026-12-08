# Manual assistive-technology (AT) test script: catalogue (Spec 2)

Purpose: close the "PENDING human verification" items in `docs/decision-log.md` (Spec 2 Definition of Done record). Automated axe and keyboard tests do not replace this pass.

Time needed: about 90 to 120 minutes. Parts A, B and F need no extra software.

## 0. Setup

1. Seed and build, then run two servers: normal stub stock, and availability forced to fail.

   ```powershell
   npm run db:seed
   npm run build
   # Terminal 1: normal stub availability
   npm run start -- --hostname 127.0.0.1 --port 3100
   # Terminal 2: availability forced to fail
   $env:AVAILABILITY_STUB_MODE = "fail"; npm run start -- --hostname 127.0.0.1 --port 3101
   ```

   `APP_ENV` must not be `production` in either terminal, or the server refuses to start (D-08 boot guard).

2. Seed data (fictional). Products and stub stock:
   - Sample Candle (`seed-sample-candle`): Small = in stock, Large = low stock.
   - Sample Diffuser: one variant (100ml) = out of stock.
   - Sample Soap and Sample Body Butter: see `seedAvailabilityFixtures` in `prisma/seed-data.ts`.
   - Collection `seed-sample-collection`; categories `seed-home`, `seed-body`.
   - Only four products exist, so pagination probably will not appear. Mark pagination items N/A if so.

3. URLs: normal = `http://127.0.0.1:3100`, fail-closed = `http://127.0.0.1:3101`.

4. Tools:
   - Windows: NVDA (free, nvaccess.org) with Firefox and Chrome.
   - macOS or iOS: VoiceOver with Safari.
   - Android: TalkBack with Chrome. Bind the servers to all interfaces and use your PC's LAN IP.
   - Any desktop browser for zoom and reduced-motion checks.

5. For every failure record: page, step ID, expected, actual, browser and AT versions.

## A. Keyboard only (no mouse, no screen reader)

Keys: Tab, Shift+Tab, Enter, Space, arrows, Esc.

| ID | Steps | Expected |
|---|---|---|
| A1 | Open `/shop`, press Tab once. | "Skip to main content" link appears with a visible focus ring. Enter moves focus to the main content. |
| A2 | Tab through header, filters ("Filter and sort products"), product list, footer. | Focus order matches visual order. Visible focus ring everywhere. No traps. |
| A3 | Use the filters and sort with the keyboard only. | Operable with Enter or Space. After applying, focus is not thrown to the top without reason. |
| A4 | Pagination, if shown. | Previous, numbered and Next controls are operable. Otherwise N/A. |
| A5 | Visit `/collections/seed-sample-collection` and `/categories/seed-home`; open Sample Candle from each. | Same as A2. |
| A6 | On `/products/seed-sample-candle`, Tab to the gallery thumbnails. | Reachable, operable with Enter or Space. Main image changes. Ring visible. |
| A7 | Tab to the variant selector, use arrow keys. | Arrows move between Small and Large. Selected variant is visually clear. Price and availability update (Large shows low stock). |
| A8 | On Sample Diffuser (out of stock), Tab to "Add to cart". | Button is disabled and an explanation is available next to it. On Candle Small it is enabled. |
| A9 | `/search`: type "Diffuser", press Enter. | URL becomes `/search?q=Diffuser`; Sample Diffuser listed. |
| A10 | Search `zzzznomatch`. | "No results found" is shown. |
| A11 | Open `/products/does-not-exist`. | "We could not find that" message and a keyboard-reachable "Browse the shop" link. |
| A12 | Fail-closed server: `/products/seed-sample-candle`. | Banner "Availability is temporarily unavailable". Add to cart disabled. No "In stock" text. |
| A13 | Toggle the theme by keyboard, repeat A2 on one page. | Focus rings visible in light and dark. |

## B. Zoom, reflow, text spacing, forced colours

Pages: `/shop`, `/products/seed-sample-candle`, `/search?q=Candle`. Both themes.

| ID | Steps | Expected |
|---|---|---|
| B1 | Zoom to 200%. | No lost content, no overlap, no horizontal scroll of main content. |
| B2 | Zoom to 400% (about 320 CSS px wide). | Single-column reflow, all controls usable. |
| B3 | Apply a text-spacing extension (line height 1.5, paragraph 2x, letter 0.12em, word 0.16em). | No clipped or overlapping text. |
| B4 | Windows contrast theme (forced colours). | Focus ring, selected variant, disabled button and banner remain distinguishable. |

## C. NVDA + Firefox (repeat key items with NVDA + Chrome)

Keys: H heading, D landmark, K link, B button, F form field, Insert+F7 elements list, Insert+Space toggles browse/focus mode.

| ID | Page and steps | Expected |
|---|---|---|
| C1 | `/shop`: Insert+F7, check Headings and Landmarks. | One h1 "Shop". Logical heading levels. Landmarks: banner, main, navigation, footer. |
| C2 | `/shop`: K through product links. | Each link has a meaningful name. Price and availability (In stock, Low stock, Out of stock) are read with the product. |
| C3 | `/shop`: images. | Meaningful alt text or silent if decorative. No filenames. |
| C4 | `/shop`: filters. | Each control has a name and state. A result change after filtering is announced or discoverable. Write down what you hear. |
| C5 | Pagination, if shown. | Navigation named "Pagination". Current page announced as current. "Previous page" and "Next page" named. |
| C6 | `/products/seed-sample-candle`: read top to bottom. | One h1 "Sample Candle". Price, scent notes, story and related products in logical order. |
| C7 | Gallery. | Region "Sample Candle images". Thumbnails read like "Show image 1 of N: (alt)" with current state. |
| C8 | Variant selector: arrow Small to Large and back, 3 changes. | Group has a name. Selected state announced. Price and availability announced once per change, no repeats, no silence. Write down exactly what is spoken. |
| C9 | Sample Diffuser: move to Add to cart. | Announced as unavailable/disabled and the reason is read. |
| C10 | Fail-closed server, `/products/seed-sample-candle`. | Banner is announced on load or found immediately. Add to cart unavailable with reason. Nothing says "In stock". |
| C11 | Fail-closed server, `/shop`. | Each product shows the unavailable message, no stock claims. |
| C12 | `/search`: field is "Search products". Submit "Diffuser". | Result count status (for example "1 result") announced without unexpected focus loss. |
| C13 | `/search?q=zzzznomatch`. | "No results found" is announced or immediately reachable. |
| C14 | `/products/does-not-exist`. | Message has a heading; "Browse the shop" link named properly. |
| C15 | Throttle to Slow 3G, reload `/shop`. | Skeleton is hidden from AT or a single "Loading" status; real content then announced. |
| C16 | Theme toggle. | Name and state announced and updated. |

## D. VoiceOver + Safari (macOS, then iOS)

macOS: Cmd+F5; VO is Ctrl+Option; VO+U rotor; VO+Space activates. iOS: Settings > Accessibility > VoiceOver; swipe to move, double-tap to activate, two-finger twist for the rotor.

Repeat C1, C2, C6, C7, C8, C9, C10, C12, C13. Note any differences from NVDA. Pay most attention to C8, since live-region announcements vary most between AT.

## E. TalkBack + Chrome (Android)

| ID | Steps | Expected |
|---|---|---|
| E1 | Candle page: swipe through gallery thumbnails. | Named with state. Double-tap changes the image. Targets comfortably tappable (aim 44x44 px, WCAG 2.2 minimum 24x24). |
| E2 | Change variant by double-tap. | Price and availability announced once. |
| E3 | Diffuser: swipe to Add to cart. | Announced as disabled with reason. |
| E4 | `/shop` and `/search`: swipe through results. | Names and availability read per product. |

## F. Reduced motion and theme

| ID | Steps | Expected |
|---|---|---|
| F1 | Turn on OS "reduce motion" (Windows: Settings > Accessibility > Visual effects > Animation effects off). Reload `/shop` with Slow 3G. | Loading skeleton does not animate. |
| F2 | Switch theme light, dark, system. Reload each. | No flash of the wrong theme. Contrast looks adequate. |

## G. Cart (Spec 3)

Run with seeded data and the stub availability provider. Needs a working database. Repeat key items with NVDA + Firefox and VoiceOver + Safari.

| ID | Steps | Expected |
|---|---|---|
| G1 | `/products/seed-sample-candle`: Tab to Add to cart, press Enter. | Result is announced once ("Added to your cart."). Focus stays on the button. Header cart badge count updates and is named. |
| G2 | Add the max quantity (99) of one variant, then add again. | Max-quantity notice is announced and the count does not exceed 99. |
| G3 | Open `/cart` by keyboard. | Page has one h1. Lines are in a list or table with names. Skip link works. |
| G4 | Change a line quantity with the QuantityControl (keyboard only). | Control has an accessible name and value. New line subtotal and cart subtotal are announced once. No focus loss. |
| G5 | Remove a line. | Removal is announced. Focus moves to a sensible target (next line or heading). |
| G6 | Clear the cart. | Empty state is announced. Focus lands on the empty-state heading or "Browse the shop" link. |
| G7 | Cart with an unavailable line (stub). | Unavailable notice is announced, associated with its line, and excluded from the subtotal (D-11). |
| G8 | Cart with a changed price. | "Price updated" notice is announced and visible, not colour-only. |
| G9 | Reload `/cart` and navigate away and back. | Cart persists. |
| G10 | 200% zoom and 320 px reflow on `/cart`, both themes. | No loss of content or function. Focus rings visible. |
| G11 | TalkBack: swipe through `/cart`, change quantity, remove. | Same announcements as G4 and G5. Targets at least 24x24 px. |
## Results (fill in)

| ID | Pass / Fail / N/A | Browser + AT + version | Notes |
|---|---|---|---|
| A1 to A13 | | | |
| B1 to B4 | | | |
| C1 to C16 | | | |
| D (listed items) | | | |
| E1 to E4 | | | |
| F1 to F2 | | | |
| G1 to G11 | | | |

Tester: ______  Date: ______  Device/OS: ______

## When done

1. For each failure, note it and tell me; I will log fixes as tasks.
2. In `docs/decision-log.md`, under "Manual assistive-technology (AT) notes", tick each item that passed and add tester, date and tools. Leave failures unticked.
3. This DoD item is met only when every item passes or the owner accepts a documented exception.
