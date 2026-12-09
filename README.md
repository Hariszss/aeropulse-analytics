# AeroPulse Analytics

**Airline Digital Analytics & Experimentation Platform**

[![CI](https://github.com/Hariszss/aeropulse-analytics/actions/workflows/ci.yml/badge.svg)](https://github.com/Hariszss/aeropulse-analytics/actions/workflows/ci.yml)

**Live demo: https://aeropulse-analytics.pages.dev**

An interactive booking simulation for **AeroPulse Air, a fictional European airline**, built as
the foundation for an end-to-end digital analytics portfolio: customer journey analysis, event
tracking and validation, data quality, commercial reporting and statistical A/B testing.

> **Independent educational portfolio project.** AeroPulse Air is fictional and not affiliated
> with any airline. All flights, schedules, prices and bookings are simulated. No reservation or
> payment is possible, and "revenue" in this project is never real airline revenue.

## Business objectives

Airline e-commerce teams need to know where customers drop out of the booking funnel, whether
their tracking data can be trusted, and whether interface changes really improve conversion. This
project recreates that environment with industry tools so each question can be answered
end to end:

1. Booking funnel and customer journey analysis
2. Conversion by device, route and acquisition channel
3. Technical event tracking and validation
4. Detection of missing, duplicate and inconsistent events
5. A/B testing of a fare-selection improvement
6. Marketing and simulated commercial reporting

Details: [business requirements](docs/business_requirements.md) and [KPI dictionary](docs/kpi_dictionary.md).

## Current status

| Capability | Status |
|---|---|
| Booking simulation: search, one-way/return, fares, baggage, checkout, confirmation | **Live** |
| Unit, end-to-end, keyboard and accessibility (axe-core) tests | **Live in CI** |
| Public deployment on Cloudflare Pages (free plan) | **Live** |
| Tracking plan (10 events), JavaScript data layer, consent banner (Basic Consent Mode), event inspector | **Implemented** (Stage 4; on the live site after the next deploy) |
| Google Tag Manager and Google Analytics 4 | Planned (not implemented) |
| BigQuery export, SQL models, data quality checks | Planned (not implemented) |
| Looker Studio dashboards | Planned (not implemented) |
| A/B test analysis | Planned (not implemented) |

The website sends **no data to any analytics service**. With consent, events go only to the page's
`window.dataLayer`; GTM and GA4 are not connected yet (Stage 5). Nothing marked "Planned" exists yet.
How tracking works: [docs/tracking_implementation.md](docs/tracking_implementation.md).

## Screenshots

| Search | Flight results |
|---|---|
| ![Flight search](docs/screenshots/stage-2/desktop-01-home-search.png) | ![Flight results](docs/screenshots/stage-2/desktop-02-results-outbound.png) |
| **Fare selection** | **Checkout** |
| ![Fare selection](docs/screenshots/stage-2/desktop-03-fare-selection.png) | ![Checkout](docs/screenshots/stage-2/desktop-05-checkout.png) |

| **Consent banner** | **Event inspector** |
| ![Consent banner](docs/screenshots/stage-4/01-consent-banner.png) | ![Event inspector](docs/screenshots/stage-4/02-event-inspector.png) |

Mobile views and the remaining steps: [docs/screenshots/stage-2](docs/screenshots/stage-2/).

## Technology

| Layer | Tools |
|---|---|
| Booking application | React 19, TypeScript, Vite, React Router, plain CSS |
| Testing | Vitest (unit), Playwright (end-to-end, desktop + mobile), axe-core (WCAG 2.1 A/AA) |
| CI/CD | GitHub Actions; Cloudflare Pages (static hosting, free plan) |
| Tracking | Typed `window.dataLayer` module validated against `tracking/tracking_plan.json`, Google Consent Mode commands |
| Planned analytics stack | Google Tag Manager, Google Analytics 4, BigQuery (sandbox), SQL, Looker Studio, Python |

## Architecture

```mermaid
flowchart LR
  GH["GitHub repository"] --> CI["GitHub Actions: type check, unit, e2e, build"]
  GH --> CF["Cloudflare Pages build (Node 22.16.0)"]
  CF --> APP["Static React app on pages.dev"]
  APP -. planned .-> DL["dataLayer"]
  DL -. planned .-> GTM["GTM"]
  GTM -. planned .-> GA4["GA4"]
  GA4 -. planned .-> BQ["BigQuery"]
  BQ -. planned .-> LS["Looker Studio"]
```

- No backend and no database: flights and prices are generated in the browser from a seed, so the
  same search always gives the same results.
- Business logic (pricing, validation, booking state) is plain TypeScript, separate from the
  React UI, and covered by unit tests.
- Booking state is kept only in `sessionStorage`; there are no personal-data fields at all.

More: [system architecture](docs/system_architecture.md), [booking application](docs/booking_application.md),
[technical decisions](docs/technical_decisions.md).

## Run locally

Requires Node.js ≥ 22.12 (CI and Cloudflare use 22.16.0).

```bash
cd web
npm ci
npm run dev           # http://localhost:5173
```

## Tests

```bash
cd web
npm run typecheck     # TypeScript
npm test              # Vitest unit tests
npm run e2e:install   # once: Playwright's Chromium
npm run e2e           # Playwright against a local production build (desktop + mobile)
npm run build         # production build → web/dist
```

Smoke-test the deployed site with the same suite (no local server is started):

```bash
BASE_URL=https://aeropulse-analytics.pages.dev npx playwright test --grep-invert @screenshots
```

## Limitations

- Simulation only: Economy, nonstop flights, ten airports, fictional prices in EUR.
- No backend, so bookings cannot be reconciled against an authoritative transaction record.
- Unknown URLs show the app's "Page not found" page with HTTP status 200 (static single-page
  hosting).
- Tracking stops at the data layer until GTM/GA4 are connected. The inspector shows only this browser
  tab's events and never claims GA4 receipt.
- Sequence numbers reveal lost events but cannot prove that every event was created (no backend).
- Analytics capabilities after the data layer are planned and listed above as such.

## Roadmap

Next: GTM and GA4 (validated with Tag Assistant and DebugView) → BigQuery and SQL funnel analysis →
one Looker Studio dashboard → one A/B test case study on labelled synthetic data.
See the [project roadmap](docs/project_roadmap.md) and [acceptance criteria](docs/acceptance_criteria.md).

## Documentation

| Document | Content |
|---|---|
| [Booking application](docs/booking_application.md) | Commands, deployment settings, pricing, state |
| [Tracking implementation](docs/tracking_implementation.md) | Data layer, events, consent, validation, worked example |
| [Business requirements](docs/business_requirements.md) | Use cases, stakeholders, functional requirements |
| [KPI dictionary](docs/kpi_dictionary.md) | KPI formulas, levels and assumptions |
| [System architecture](docs/system_architecture.md) | Components, data flows, free-tier checks, fallbacks |
| [Technical decisions](docs/technical_decisions.md) | Decision records |
| [Privacy and data governance](docs/privacy_and_data_governance.md) | Consent, PII, data separation |
| [Project roadmap](docs/project_roadmap.md) | Stages and estimates |
| [Acceptance criteria](docs/acceptance_criteria.md) | Testable criteria per stage |
