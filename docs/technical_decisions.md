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
| TD-12 | Vitest, Playwright and pytest; CI on GitHub Actions | Proposed (Stage 2) |
| TD-13 | Simulated prices in a single currency (USD) | Accepted |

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
- **Proposed experiment:** fare selection shown as a side-by-side comparison table (B) versus
  stacked cards (A). Final hypothesis and minimum detectable effect are set in Stage 3 and Stage 7.

### TD-11 Dashboards
- **Decision:** Looker Studio reports read only small aggregate mart tables, with owner's
  credentials and link sharing. If public access or embedding fails, the app shows a static
  dashboard built from aggregate JSON exported by Python.
- **Why:** owner's credentials let anonymous viewers see the report, but every viewer query runs
  on the owner's sandbox quota. Small marts keep that cost negligible and avoid exposing raw
  events.

### TD-12 Testing and CI (proposed)
- **Decision:** Vitest for TypeScript unit tests (native to Vite), Playwright for end-to-end and
  tracking tests, pytest for Python. GitHub Actions runs all three on every push and pull
  request. Playwright aborts GA4 requests after recording them.
- **Why:** each is the standard tool for its layer and free. A public repository gets unlimited
  standard-runner minutes.
- **To confirm in Stage 2:** Vitest (not in the original tool list) and repository visibility.

### TD-13 Single currency
- **Decision:** all simulated prices in USD. No currency conversion.
- **Why:** GA4 purchase events need a currency, and one currency keeps revenue KPIs simple.
