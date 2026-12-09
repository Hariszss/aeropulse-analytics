# Booking Application

The AeroPulse Air booking simulation in [`web/`](../web). A static React + TypeScript + Vite app,
with no backend and no external requests. Analytics tracking is **not** implemented yet.

## 1. Run, test, build

All commands run from `web/`. Requires Node.js ≥ 22.12 (CI and Cloudflare use 22.16.0).

| Task | Command |
|---|---|
| Install dependencies | `npm ci` |
| Development server | `npm run dev` → http://localhost:5173 |
| Type check | `npm run typecheck` |
| Unit tests (Vitest) | `npm test` |
| Install Playwright's Chromium (once) | `npm run e2e:install` |
| End-to-end tests (desktop + mobile Chromium), including a keyboard-only journey and an axe-core WCAG 2.1 A/AA scan | `npm run e2e` (builds and serves on http://localhost:4173) |
| Production build | `npm run build` → `web/dist/` |
| Preview the production build | `npm run preview` → http://localhost:4173 |
| Regenerate screenshots | `npm run screenshots` → `docs/screenshots/stage-2/` |

| Smoke-test a deployed site | `BASE_URL=<url> npx playwright test --grep-invert @screenshots` (PowerShell: `$env:BASE_URL='<url>'; npx playwright test --grep-invert "@screenshots"`) |

## Deployment (Stage 3, live)

- **Public URL:** https://aeropulse-analytics.pages.dev (Cloudflare Pages, free plan, no custom domain).
- **Cloudflare Pages settings:** production branch `main`, framework preset none, root directory
  `web`, build command `npm run build`, output directory `dist`, environment variable
  `NODE_VERSION=22.16.0` (set explicitly, because Cloudflare's docs do not say whether
  `.node-version` is read from the root directory). Cloudflare Web Analytics is not enabled.
- **Client-side routes:** no `404.html` is shipped, so Pages serves `index.html` for every unknown
  path (verified on the live site: direct loads of `/book/fare`, `/about` and others return 200).
  Unknown URLs therefore return HTTP 200 with the app's "Page not found" view.
- **CI:** `.github/workflows/ci.yml` runs `npm ci`, type check, Vitest, Playwright and the build
  on Node 22.16.0 (from `web/.node-version`) for every push to `main` and every pull request.

## 2. Structure

```text
web/src/
  domain/        Pure TypeScript business logic (no React), unit-tested
    airports.ts    10 airports: IATA code, city, country, IANA time zone, coordinates
    dates.ts       ISO dates, time-zone conversion (Intl), formatting
    flights.ts     Deterministic flight generation
    fares.ts       Fare families and their rules
    pricing.ts     Price calculation (integer cents)
    search.ts      Search criteria, defaults and validation (error codes)
    booking.ts     Booking state, reducer, step guards
    reference.ts   Booking reference generator
    storage.ts     sessionStorage load/save
  state/         BookingContext: React wrapper around the reducer
  components/    Layout, progress indicator, flight and price displays, fare selector
  pages/         One component per route
web/e2e/         Playwright tests and screenshot script
```

## 3. Pricing rules

All amounts are integer euro cents. Prices are fictional.

| Component | Rule |
|---|---|
| Base fare | Per flight: generated from distance (€29 + €0.055/km), day of week (Fri/Sun +10%, Tue/Wed −8%), departure time (peak +15%, early/late −10%) and a seeded variation (−15% to +25%). Rounded to .99, minimum €19.99. |
| Fare family | Added to the base fare **per passenger, per flight**: Light +€0, Standard +€35, Flex +€85. One fare family applies to every flight in the booking. |
| Taxes and airport charges | €21.50 **per passenger, per flight** (simulated). |
| Extra checked bags | Chosen **per passenger** (0–2), applying to **every flight** in the booking: €32 per bag per flight. Standard and Flex already include one checked bag. |
| Total | Σ passengers [Σ flights (base + fare surcharge + taxes) + extra bags × €32 × flights]. Equals fare + taxes + bags line items. |

Results show "from" prices: Economy Light plus taxes for one passenger on that flight.

## 4. Scheduling assumptions

- Flights are nonstop, 4–6 per route and day, departing between 06:10 and 21:15 local time.
- The same route, date and cabin always give the same flights (seeded random generator). The
  results do not depend on the passenger count or on today's date.
- Block time = 35 minutes + distance ÷ 780 km/h, rounded to 5 minutes. It is the same in both
  directions and ignores winds.
- Departure times are local to the origin airport and arrival times local to the destination.
  Conversion uses the browser's IANA time-zone data, so daylight-saving changes are handled.
  "+1" marks arrival on the next day.
- Flights departing less than 2 hours from now are hidden (this only affects today's date).
- Return date must be at least one day after the departure date. Bookings open up to 330 days
  ahead.
- Flight numbers (AP + 4 digits) depend only on route and time slot, like a timetable that
  repeats daily. Airport codes and coordinates are real public facts; all schedules and prices
  are generated, not copied.

## 5. Booking state

- One reducer (`domain/booking.ts`) holds: search, `searchId`, outbound and return flight, fare,
  extra bags per passenger, and confirmation.
- Selections are **absolute values**, and prices are **always derived** from them, so going back
  and forth or re-selecting cannot add a charge twice.
- A new search starts a new booking. Invalid or out-of-order actions are ignored.
- **Confirmation is idempotent.** The first `bookingConfirmed` stores the reference and a price
  snapshot, and locks the booking. Later confirmations are ignored; booking steps redirect to the
  confirmation page; the button is disabled after the first click.
- State is saved to `sessionStorage` (`aeropulse.booking.v1`). A refresh keeps the booking;
  closing the tab clears it. It contains no personal data and no persistent identifier.

## 6. Interaction points for Stage 3 tracking

No tracking code exists yet, so nothing can fire twice. Each future business event has one
code location, tied to a user action rather than to rendering (marked
`Stage 3 interaction point` in the code). Event names are provisional until the tracking plan
(the single source of truth, TD-04) is written.

| Business event | Provisional GA4 event | Location | Fires when |
|---|---|---|---|
| Page view | `page_view` (virtual) | Route change (Layout) | URL path changes |
| Search submitted | `search` | `SearchPage.handleSubmit` | Valid search submitted |
| Search validation failed | `search_validation_error` | `SearchPage.handleSubmit` | Submit with errors; send error codes only |
| Results displayed | `view_item_list` | `ResultsPage` | Loading finishes, once per `searchId` + leg |
| Flight selected | `select_item` | `ResultsPage.selectFlight` | Select clicked (outbound or return) |
| Fare selected | `select_fare` | `FarePage.choose` | Fare chosen |
| Baggage changed | `select_baggage` | `ExtrasPage.setBags` | Bag count set (absolute count) |
| Checkout started | `begin_checkout` | `ExtrasPage` "Continue to checkout" | Button clicked |
| Booking completed | `purchase` | `CheckoutPage.completeBooking` | First confirmation only; reference = `transaction_id` |

## 7. Known limitations

- Economy only; nonstop only; no seat selection or multi-city.
- The booking reference is random, not globally unique: without a backend there is no registry.
- Date inputs use the browser's native date picker, so the display format follows the browser
  locale.
- Prices are fixed per route and date; there is no inventory or price change over time.
