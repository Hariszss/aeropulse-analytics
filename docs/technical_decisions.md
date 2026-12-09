# Technical Decisions

Short decision records. Status values: **Accepted** (approved with Stage 1), **Proposed** (to be
confirmed in the stage named), **Superseded**.

| ID | Decision | Status |
|---|---|---|
| TD-01 | Static single-page app, no backend or database | Accepted |
| TD-02 | Cloudflare Pages hosting, GitHub Pages as fallback | Accepted |
| TD-03 | The app writes only to `window.dataLayer`; GTM owns all tags | Accepted |
| TD-04 | `tracking_plan.json` is the single expected-event spec | Accepted |
| TD-05 | Custom integrity parameters on every event | Accepted |
| TD-06 | Virtual page views pushed by the app | Accepted |
| TD-07 | Consent Mode Basic with a custom banner | Accepted |
| TD-08 | BigQuery sandbox, load jobs only, separate datasets per origin | Accepted |
| TD-09 | Seeded synthetic data with planted defects and effects | Accepted |
| TD-10 | User-level, frequentist, fixed-horizon A/B test | Accepted |
| TD-11 | Looker Studio over aggregate marts, static fallback | Accepted |
| TD-12 | Vitest, Playwright and pytest; CI on GitHub Actions | Accepted (Stage 2; CI workflow not yet created) |
| TD-13 | Simulated prices in a single currency (EUR) | Accepted (changed from USD in Stage 2) |
| TD-14 | Public GitHub repository, after a secrets and private-data check | Accepted (not yet published) |
| TD-15 | `.gitattributes` normalises text files to LF | Accepted |
| TD-16 | Domain logic in pure TypeScript modules, separate from React | Accepted |
| TD-17 | Booking state: one reducer, derived prices, sessionStorage only | Accepted |
| TD-18 | URL route per booking step (React Router), guarded by booking state | Accepted |
| TD-19 | Build on Node 22 LTS (`.node-version`), develop on Node 22+ | Accepted |
| TD-20 | Tracking layer: events from state changes, validate before push, consent-gated dataLayer | Accepted (Stage 4) |

Owner approvals at the start of Stage 2: EUR, the "AeroPulse Air" brand, Basic Consent Mode
(TD-07), the fare-comparison experiment (TD-10), Vitest (TD-12), the static React architecture
(TD-01) and a public repository (TD-14).

---

### TD-01 Static single-page app, no backend
- **Context:** zero cost, 48-hour MVP, public demo.
- **Decision:** React + TypeScript + Vite SPA. Flights and prices are generated in the browser
  from a seed (route + date), so results are reproducible without a server.
- **Alternatives:** a serverless API with a database (more realistic, but more work, more
  free-tier risk, and more to secure).
- **Consequence:** no authoritative booking record, so GA4 purchases cannot be fully reconciled.
  Documented in [business_requirements.md §5](business_requirements.md#5-known-structural-limitation-no-authoritative-transaction-record).

### TD-02 Cloudflare Pages
- **Decision:** deploy from the GitHub repository. Preview deploys for branches.
- **Why:** free static hosting with no bandwidth limit (verified), Git integration, SPA routing
  support.
- **Fallback:** GitHub Pages.

### TD-03 dataLayer only; GTM owns tags
- **Decision:** the app calls a small `track()` helper that pushes to `window.dataLayer`. Tag
  logic, the GA4 measurement ID and consent checks live in GTM.
- **Why:** this is the standard industry separation. Marketing and analytics can change tags
  without a code deploy, and the dataLayer contract can be tested independently of GA4.

### TD-04 Single expected-event spec
- **Decision:** `tracking/tracking_plan.json` defines events, required parameters, allowed values
  and ordering rules. TypeScript types, Playwright tests and the SQL/Python checks all derive
  from it.
- **Why:** event completeness must be measured against something independent of what GA4
  received. One file prevents the app, the tests and the documentation from drifting apart.

### TD-05 Integrity parameters on every event
- **Decision:** every event carries `event_id` (UUID v4), `event_seq` (an integer per demo
  session, starting at 1), `demo_session_id`, `data_origin='demo_live'`, `traffic_type` and
  `app_version`.
- **Why:** GA4 has no native unique event ID. These parameters make duplicates (repeated
  `event_id`) and losses (gaps in `event_seq`) measurable in BigQuery.
- **Note:** high-cardinality parameters such as `event_id` are **not** registered as GA4 custom
  dimensions. The BigQuery export includes all event parameters whether or not they are
  registered.

### TD-06 Virtual page views
- **Decision:** the app pushes a `page_view` on each route change. GA4 enhanced measurement's
  "page changes based on browser history events" option is turned off.
- **Why:** in an SPA both mechanisms would fire on the same change and double-count page views.

### TD-07 Consent Mode Basic, custom banner
- **Decision:** defaults `denied`; GA4 tags wait for consent; no advertising consent ever granted.
- **Why:** simplest, most privacy-protective option, and no paid consent platform.
- **Trade-off:** non-consenting visitors are invisible; no GA4 behavioural modelling. Acceptable
  for a demo.

### TD-08 BigQuery sandbox, load jobs only
- **Decision:** a Google Cloud project with **no billing account**. GA4 daily export goes into
  `analytics_<id>`. Synthetic data is loaded with batch load jobs into `aeropulse_synthetic`.
  Marts go into `aeropulse_marts`.
- **Why:** free. Load jobs avoid DML and streaming, which may be unavailable in the sandbox.
- **Constraints:** 60-day table expiry; quotas of about 10 GB storage and 1 TB queries per month;
  no intraday export assumed. Whether CTAS works is tested in Stage 6, with views as the fallback.

### TD-09 Seeded synthetic data
- **Decision:** a Python generator writes GA4-like event rows (same column names as the analysis
  models need) with `data_origin='synthetic'`. It plants known defects (dropped, duplicated and
  out-of-order events) and a known experiment effect, and writes a ground-truth manifest.
- **Why:** gives volume for analysis, and turns data quality and statistics code into something
  testable: the checks must find exactly what was planted.

### TD-10 A/B test design
- **Decision:** unit = user (browser). Deterministic assignment from a hash of `ap_visitor_id` and
  the experiment ID. 50/50. Only consented users take part; others always see control. Primary
  metric: user conversion after first exposure. Fixed horizon, two-proportion z-test, SRM gate.
- **Why:** the randomisation unit matches the analysis unit, so observations are independent. A
  fixed-horizon frequentist test is the industry baseline and easy to explain.
- **Approved experiment:** control (A) = the Stage 2 fare cards (one card per fare, inclusions
  listed per card); variant (B) = a feature-by-feature comparison table across the three fares.
  `FareSelector` already takes a `layout` prop for this; variant B and randomisation are added in
  the experiment stage. Final hypothesis and minimum detectable effect are set then.

### TD-11 Dashboards
- **Decision:** Looker Studio reports read only small aggregate mart tables, with owner's
  credentials and link sharing. If public access or embedding fails, the app shows a static
  dashboard built from aggregate JSON exported by Python.
- **Why:** owner's credentials let anonymous viewers see the report, but every viewer query runs
  on the owner's sandbox quota. Small marts keep that cost negligible and avoid exposing raw
  events.

### TD-12 Testing and CI
- **Decision:** Vitest for TypeScript unit tests (native to Vite), Playwright for end-to-end and
  tracking tests, pytest for Python. GitHub Actions runs all three on every push and pull
  request. Playwright aborts GA4 requests after recording them.
- **Why:** each is the standard tool for its layer and free. A public repository gets unlimited
  standard-runner minutes.
- **Status:** Vitest and Playwright are in use (Stage 2). The GitHub Actions workflow is created
  with the deployment stage.

### TD-13 Single currency
- **Decision:** all simulated prices in EUR (owner decision, Stage 2; originally USD). Integer
  cents internally, formatted with `Intl.NumberFormat`. No currency conversion.
- **Why:** GA4 purchase events need a currency, and one currency keeps revenue KPIs simple.

### TD-14 Public repository
- **Decision:** the GitHub repository will be public, which also gives unlimited CI minutes.
- **Before publishing:** scan for secrets and private data (done in Stage 2: none in the files;
  no file contains a local user path). Commits use the owner's GitHub no-reply
  email (local repository config; history rewritten before any push). A local Windows path in early project instructions
  versions was removed from history (owner-approved rewrite) before the first push.

### TD-15 Line endings
- **Decision:** `.gitattributes` with `* text=auto eol=lf`; images marked binary.
- **Why:** consistent diffs between Windows development and Linux CI/Cloudflare builds.

### TD-16 Domain logic separate from UI
- **Decision:** `web/src/domain/` holds pure TypeScript (airports, dates/time zones, flight
  generation, fares, pricing, validation, booking reducer, booking reference, storage). React
  components only render state and dispatch actions.
- **Why:** business rules are unit-tested without a browser, the same rules can be reused by
  tests and later by tracking code, and UI changes (such as the experiment variant) cannot
  change prices by accident.

### TD-17 Booking state
- **Decision:** a single `useReducer` in `BookingContext`. Selections are stored as absolute
  values (chosen fare, bag count per passenger); prices are always recalculated from them. The
  confirmed booking stores a price snapshot and locks the state. State is saved to
  `sessionStorage` only.
- **Why:** recalculation makes double charging impossible by construction; locking makes
  confirmation idempotent (repeated clicks, refreshes and back navigation cannot create a second
  booking); session scope keeps a refresh safe without any persistent identifier.

### TD-18 Routing
- **Decision:** one URL per step (`/book/flights/outbound`, `/book/fare`, …) with React Router.
  A `StepGuard` redirects deep links to the first incomplete step. Cloudflare Pages serves
  `index.html` for unknown paths when no `404.html` exists (SPA mode), so deep links work.
- **Why:** each step is a distinct, trackable page view in Stage 3.
- **To verify at deployment:** SPA fallback behaviour on the live Cloudflare Pages URL.

### TD-19 Node.js version
- **Decision:** `web/.node-version` pins Node 22.16.0 (LTS) for the Cloudflare build; all
  dependencies support Node ≥ 22.12. Local development used Node 26.14.0 LTS (installed in
  Stage 2 with winget).

### TD-20 Tracking layer design (Stage 4)
- **Decision:**
  - Booking events are derived from booking **state transitions** (before vs. after each action), not from
    clicks or renders.
  - Every event is validated against `tracking_plan.json` before it is pushed.
  - Events reach `window.dataLayer` only with analytics consent. Without consent they appear only in the
    in-memory inspector.
  - A `{ecommerce: null, event_params: null}` reset push precedes each event.
- **Why:** an ignored action (double click, refresh, revisiting a page) cannot create an event, so purchases
  cannot be duplicated. Invalid or stale data is caught at the source, and consent is enforced in code,
  not only in GTM.
- **Trade-offs:**
  - Validation code ships to the browser (the plan adds about 25 KB before compression).
  - A refreshed checkout page sends a second `begin_checkout`, which is standard GA4 behaviour.
  - GTM is still needed to send anything (Stage 5).
