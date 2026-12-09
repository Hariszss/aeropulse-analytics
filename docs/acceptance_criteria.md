# Acceptance Criteria

Every criterion must be testable. Each one names how it is verified: **Auto** (automated test or
CI), **Manual** (a documented check in the repo) or **Owner** (needs the owner, usually
in a web console). Results are reported as PASS, FAIL or NOT VERIFIED.

## Stage 1 — Requirements and architecture

| ID | Criterion | Verification |
|---|---|---|
| S1-01 | All eight required documentation files exist | Manual: file listing |
| S1-02 | Every use case maps to KPIs defined in the KPI dictionary | Manual: cross-reference |
| S1-03 | KPI definitions are internally consistent (shared keys, attribution, deduplication; identities hold) | Manual review |
| S1-04 | The architecture supports a public interactive demo | Manual review |
| S1-05 | Free-tier limits and unresolved dependencies are documented with their verification status | Manual review |
| S1-06 | Synthetic and live demo data are separated by design | Manual review |
| S1-07 | Privacy and consent requirements are defined | Manual review |
| S1-08 | Future stages have testable acceptance criteria | This document |
| S1-09 | No paid services were activated | Manual: no cloud resources were created |
| S1-10 | No application features were implemented | Manual: repository contains only docs |

## Stage 2 — Functional booking application (local)

Scope changed by the owner: CI and deployment moved to the deployment stage (DEP-xx below).

| ID | Criterion | Verification |
|---|---|---|
| S2-01 | Type check, unit tests, e2e tests and production build succeed locally | Auto |
| S2-02 | One-way and return journeys complete search → flights → fare → extras → checkout → confirmation on desktop and mobile viewports | Auto (Playwright, 2 projects) |
| S2-03 | Same search input gives identical flights and prices | Auto (unit) |
| S2-04 | Totals = fare + taxes + bags = Σ per-passenger totals; checkout and confirmation totals match | Auto (unit + e2e) |
| S2-05 | The fictional/independent notice is visible on every page | Manual (screenshots) + Auto (home) |
| S2-06 | No input fields for personal or payment data | Auto (e2e) |
| S2-07 | Repeated confirmation clicks, refresh and back navigation never create a second booking or a duplicate charge | Auto (unit + e2e) |
| S2-08 | No requests leave the site | Auto (e2e) |
| S2-09 | No horizontal overflow on the mobile journey | Auto (e2e) + screenshots |
| S2-10 | Keyboard-only booking possible with visible focus; no axe-core WCAG 2.1 A/AA violations on any page | Auto (e2e) |

## Stage 3 — GitHub, CI and public deployment

| ID | Criterion | Verification |
|---|---|---|
| DEP-01 | GitHub Actions runs type check, unit tests, e2e tests and build on every push and PR | Auto |
| DEP-02 | The Cloudflare Pages production URL serves the app, and deep links work after a refresh | Owner + Manual |
| DEP-03 | Repository is public only after the secrets and private-data check, with the commit email decision made | Owner |

## Stage 3 — Tracking layer, consent, inspector, experiment

| ID | Criterion | Verification |
|---|---|---|
| S3-01 | `tracking_plan.json` validates against its schema and lists every MVP event with its required parameters | Auto |
| S3-02 | Scripted journeys generate exactly the expected events in order (event completeness rate = 100% at tier 1) | Auto (Playwright) |
| S3-03 | Every event has a unique `event_id`, consecutive `event_seq`, `demo_session_id`, `data_origin='demo_live'` | Auto |
| S3-04 | No PII: dataLayer payloads contain no passenger names or other form free text | Auto (e2e asserts on payloads) |
| S3-05 | Before consent, no request reaches GA4 domains. After consent is granted, requests are dispatched (tier 2). After it is denied, none are. | Auto (network interception) |
| S3-06 | Experiment assignment is deterministic per visitor ID, about 50/50 over 10,000 simulated IDs (SRM test p > 0.001), and only for consented users | Auto (unit) |
| S3-07 | The event inspector lists generated events and shows the "not proof of GA4 receipt" label | Auto (e2e) |
| S3-08 | CI never sends real GA4 hits | Auto (aborted routes asserted) |

## Stage 4 — GTM, GA4, BigQuery link

| ID | Criterion | Verification |
|---|---|---|
| S4-01 | GTM container published; its export is committed under `tracking/gtm/` | Owner + Manual |
| S4-02 | GA4 tags fire only when `analytics_storage` is granted (GTM Preview) | Owner |
| S4-03 | Every MVP event appears in GA4 DebugView with its required parameters (tier 3) | Owner, with a checklist |
| S4-04 | The enhanced-measurement page view on browser history changes is off, so page views are not double-counted | Owner + Auto (exactly one page_view per route change in dispatched hits) |
| S4-05 | GA4 → BigQuery daily export link exists in the sandbox project; billing is not enabled | Owner |
| S4-06 | A first `events_YYYYMMDD` table exists and contains the test events (tier 4) | Owner + SQL result (may be after Stage 4 closes) |

## Stage 5 — Synthetic data

| ID | Criterion | Verification |
|---|---|---|
| S5-01 | The same seed produces byte-identical output | Auto (pytest) |
| S5-02 | Every row has `data_origin='synthetic'`; the schema matches the documented data dictionary | Auto |
| S5-03 | Planted defects (missing, duplicate, out-of-order events) and the planted experiment effect are recorded in a ground-truth manifest | Auto |
| S5-04 | Data is loaded only into `aeropulse_synthetic`; nothing is sent to GA4 | Manual + Owner |

## Stage 6 — SQL models and data quality

| ID | Criterion | Verification |
|---|---|---|
| S6-01 | On synthetic data, each data quality check detects exactly the planted defect counts in the manifest | Auto (pytest) + SQL result |
| S6-02 | KPI values from SQL and Python match exactly on synthetic data | Auto / SQL result |
| S6-03 | The consistency checks in the KPI dictionary §5 pass, or failures are reported | SQL result |
| S6-04 | Marts exist separately for each data origin | Owner / SQL result |

## Stage 7 — A/B test analysis

| ID | Criterion | Verification |
|---|---|---|
| S7-01 | Sample-size function matches a reference calculation (for example statsmodels) | Auto |
| S7-02 | On synthetic data the 95% CI contains the planted true effect, and across repeated simulations of an A/A test the false-positive rate is about 5% | Auto |
| S7-03 | The SRM check runs before the result is reported and blocks it if it fails | Auto |
| S7-04 | The case study states that results are synthetic and lists limitations | Manual |

## Stage 8 — Dashboards

| ID | Criterion | Verification |
|---|---|---|
| S8-01 | Every dashboard page shows its data origin | Owner + Manual |
| S8-02 | Dashboard KPI values match the SQL mart values for the same period | Owner + SQL result |
| S8-03 | Public viewers can open the report without signing in, or the static fallback is live | Owner (private browser window) |
| S8-04 | No user-level identifiers appear in public dashboards | Manual |

## Stage 9 — Hardening

| ID | Criterion | Verification |
|---|---|---|
| S9-01 | All CI jobs pass on `main` | Auto |
| S9-02 | README status table matches the verified state of each component | Manual |
| S9-03 | Lighthouse accessibility score ≥ 90 on the main journey pages | Auto or Manual |
| S9-04 | No secrets in the repository (secret scan) | Auto |
