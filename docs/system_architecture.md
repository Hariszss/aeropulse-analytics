# System Architecture

**Status:** Stage 1 design. Nothing below has been built or provisioned yet.
Decisions and their reasons are in [technical_decisions.md](technical_decisions.md).

## 1. Principles

- **Static front end, no backend.** The booking simulation runs entirely in the browser. Flights
  and prices are generated in the browser from a seed, so the same search always gives the same
  results.
- **The app only writes to `window.dataLayer`.** GTM decides what is sent to GA4. The app never
  calls `gtag()` directly.
- **One expected-event spec** (`tracking/tracking_plan.json`) is read by the app, by Playwright and
  by the SQL/Python checks.
- **Live and synthetic data never share a pipeline.** Live data goes GA4 → BigQuery export.
  Synthetic data goes Python → BigQuery load job, into a separate dataset.

## 2. Diagram

```mermaid
flowchart LR
  subgraph DEV["Development and delivery"]
    GH["GitHub repository"]
    GHA["GitHub Actions CI: lint, unit tests, Playwright, pytest"]
    GH --> GHA
  end

  subgraph BROWSER["Visitor browser"]
    UI["React + TypeScript booking simulation"]
    CB["Consent banner"]
    DL["window.dataLayer"]
    INS["Event inspector (local events only)"]
    UI --> DL
    CB --> DL
    DL --> INS
  end

  SPEC["tracking/tracking_plan.json (expected-event spec)"]

  GHA -->|"deploy on main"| CF["Cloudflare Pages (static hosting)"]
  CF -->|"serves app"| UI

  DL --> GTM["Google Tag Manager web container"]
  GTM -->|"only if analytics consent granted"| GA4["Google Analytics 4 property"]
  GA4 -->|"daily export, about 1-3 days delay"| BQL[("BigQuery sandbox: analytics_PROPERTYID (demo_live)")]

  PYG["Python: seeded synthetic generator"] -->|"load job"| BQS[("BigQuery sandbox: aeropulse_synthetic")]

  BQL --> SQL["SQL models and data quality checks"]
  BQS --> SQL
  SQL --> MART[("BigQuery: aeropulse_marts, one table set per data origin")]
  MART --> LS["Looker Studio dashboards"]
  MART --> PYS["Python: A/B test statistics"]
  PYS --> CASE["Experiment case study"]
  MART -->|"fallback: exported aggregates as JSON"| STATIC["Static dashboard page in app"]
  LS -->|"embed or link"| UI

  SPEC -.-> UI
  SPEC -.-> GHA
  SPEC -.-> SQL
```

## 3. Components

| Component | Technology | Responsibility | MVP |
|---|---|---|---|
| Booking simulation | React, TypeScript, Vite | Journey FR-01…FR-07, deterministic flight data | Yes |
| Tracking layer | TypeScript module + `window.dataLayer` (implemented, Stage 4; see tracking_implementation.md) | Validates against the plan, then pushes spec events with `event_id`, `event_seq`, `demo_session_id`, `data_origin='demo_live'`, `traffic_type` | Yes |
| Consent | Custom banner + Google Consent Mode (Basic) | Default denied. GA4 fires only after consent. | Yes |
| Event inspector | React panel (Analytics page) | Shows locally generated events with schema and dataLayer status; GA4 receipt and BigQuery export shown as not connected/not verified. Implemented (Stage 4). | Yes |
| Experiment | TypeScript module | Deterministic 50/50 assignment for consented users; `experiment_exposure` event | Yes |
| Tag management | Google Tag Manager (web) | GA4 configuration and event tags, consent checks. Container exported to `tracking/gtm/`. | Yes |
| Analytics | Google Analytics 4 | Collection, DebugView, Realtime | Yes |
| Hosting | Cloudflare Pages | Static hosting, preview deploys | Yes |
| CI | GitHub Actions | Lint, unit tests, Playwright, pytest on every push and PR | Yes |
| Warehouse | BigQuery sandbox | GA4 export, synthetic dataset, marts | Yes |
| Synthetic generator | Python | Seeded data with planted defects and a planted experiment effect | Yes |
| SQL layer | BigQuery Standard SQL | KPI models, funnel, data quality checks | Yes |
| Statistics | Python (SciPy / statsmodels) | Sample size, SRM, z-test, confidence intervals | Yes |
| Dashboards | Looker Studio | Business and data quality reports | Yes, with fallback |

**Proposed repository layout** (created stage by stage):

```text
web/                 React + Vite app (src/, unit tests)
web/e2e/             Playwright tests (inside the web package, one package.json)
tracking/            tracking_plan.json, fixtures/ (invalid events), GTM container export (Stage 5)
analytics/           Python: synthetic/, quality/, stats/, tests/
sql/                 models/, quality/
docs/                documentation
.github/workflows/   CI
```

## 4. Data flows

1. **Live flow:** user action → dataLayer push (always, for the inspector) → GTM → GA4 *only if
   analytics consent is granted* → BigQuery daily export table `events_YYYYMMDD`.
2. **Synthetic flow:** `python -m analytics.synthetic --seed N` → files → BigQuery **load job**
   into `aeropulse_synthetic`. It never touches GA4. Every row has `data_origin = 'synthetic'`.
3. **Modelling:** SQL reads one origin at a time → `aeropulse_marts` tables named `*_live` and
   `*_synthetic`.
4. **Reporting:** Looker Studio reads the marts. Each page is labelled with its data origin.
5. **CI tests never send to the real GA4.** Playwright intercepts and records GA4 network requests
   and then aborts them.

## 5. Tracking verification tiers

An event is only as verified as the highest tier with evidence. Documentation uses these labels.

| Tier | Meaning | Evidence |
|---|---|---|
| 0. Specified | In `tracking_plan.json` | The spec file |
| 1. Generated | Pushed to `window.dataLayer` | Playwright assertion, event inspector |
| 2. Dispatched | The browser sent a GA4 `/g/collect` request containing it | Playwright network interception, GTM Preview |
| 3. Received | GA4 processed it | GA4 DebugView or Realtime (owner check) |
| 4. Exported | A row in the BigQuery export | SQL query result |

The event inspector shows tier 1 only, and says so.

## 6. Free-tier verification (checked 2026-12-09)

| Service | Finding | Status | Source |
|---|---|---|---|
| Cloudflare Pages | **In use (Stage 3)**, no payment method. Free plan: 500 builds/month, 1 concurrent build, 20-minute build timeout, 20,000 files, unlimited bandwidth and requests | Verified (official docs) | [Pages limits](https://developers.cloudflare.com/pages/platform/limits) |
| GitHub Actions | Standard GitHub-hosted runners are free and unlimited for **public** repositories. Private repos on GitHub Free get 2,000 minutes/month. | Verified (official docs) | [GitHub-hosted runners](https://docs.github.com/en/actions/reference/runners/github-hosted-runners), [billing](https://docs.github.com/en/billing/concepts/product-billing/github-actions) |
| GA4 → BigQuery sandbox | Export to a sandbox project is allowed without billing. Daily export is capped at 1M events/day for standard properties (far above demo volume). | Verified (official docs) | [GA4 BigQuery Export](https://support.google.com/analytics/answer/9358801), [setup](https://support.google.com/analytics/answer/9823238) |
| BigQuery sandbox expiry | Tables, views and partitions expire after **60 days** | Verified (official docs) | [Sandbox](https://docs.cloud.google.com/bigquery/docs/sandbox) |
| BigQuery sandbox quotas | 10 GB storage, 1 TB queries per month | Likely; reported by Google pages and third parties, but the exact current figures were not read directly | Same |
| BigQuery sandbox DML / streaming | DML (`INSERT`/`UPDATE`/`DELETE`) and streaming inserts are not available | **Uncertain**, third-party sources only. The design does not depend on them. | — |
| GA4 streaming (intraday) export in sandbox | Streaming export is billed per GB, so it is assumed unavailable without billing | **Uncertain**, assumed unavailable | — |
| `CREATE TABLE AS SELECT` in sandbox | Needed to build mart tables | **Uncertain**, to test in the warehouse stage. Fallback: views. | — |
| Looker Studio public sharing | A report can be shared with "anyone with the link". With **owner's credentials**, viewers see the data through the owner's access, and their queries run on the owner's project. | Verified (official docs); quota impact is an inference | [Data credentials](https://docs.cloud.google.com/looker/docs/studio/data-credentials-article) |
| GTM, GA4, Looker Studio | Free products, no billing account | Generally known; confirm at account setup | — |

**Export delays:** GA4 daily export tables usually appear the day after collection, and late
events can update a table for up to about 72 hours. Same-day verification therefore uses GA4
DebugView or Realtime, not BigQuery. The export starts from the day the link is created and does
not backfill history. **The BigQuery link should be created as early as possible** (Stage 5) so
data accumulates. Because tables expire after 60 days, live data in BigQuery is a rolling 60-day
window.

## 7. Fallbacks

| If this cannot be done within MVP constraints | Free fallback |
|---|---|
| Cloudflare Pages deployment | GitHub Pages (public repository) |
| GA4 → BigQuery link (permissions or quota) | Live verification via GA4 DebugView and Explorations, documented with screenshots. BigQuery analysis on synthetic data only. |
| Mart tables via CTAS | BigQuery views, or tables loaded from Python with load jobs |
| Public Looker Studio report | A static dashboard page in the app, built from aggregate JSON exported by Python, plus report screenshots marked with their date |
| Embedding Looker Studio | A link that opens the report in a new tab |
| BigQuery from GitHub Actions (needs a service-account key) | Run BigQuery SQL checks manually or locally. CI runs Python checks on local synthetic files only. |
| Live experiment volume | The statistical analysis runs on synthetic data; live data proves the instrumentation only |

## 8. Environments and configuration

| Environment | Where | GA4 traffic |
|---|---|---|
| Local dev | `vite dev` | GTM loads only if `VITE_GTM_ID` is set. Default: not set, so nothing is sent. |
| CI | GitHub Actions | GA4 requests intercepted and aborted |
| Preview | Cloudflare Pages preview URLs | Sent with `traffic_type='internal'` |
| Production | Cloudflare Pages production URL | Real visitors, with consent |

The GTM container ID is public by nature (it appears in page source), so it is configuration, not
a secret. Any BigQuery service-account key is a secret and is never committed.
