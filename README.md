# AeroPulse Analytics

**Airline Digital Analytics & Experimentation Platform**

A booking simulation for **AeroPulse Air, a fictional European airline**, built to demonstrate
the digital analytics lifecycle with real industry tools: tracking design, Google Tag Manager,
Google Analytics 4, BigQuery, SQL, Looker Studio, data quality validation and A/B testing.

> **Independent educational portfolio project.** AeroPulse Air is fictional and not affiliated
> with any airline. All flights, prices and bookings are simulated; no reservation or payment is
> possible. Analytical results will be labelled `demo_live` (real interactions with this demo) or
> `synthetic` (generated data), and the two are never mixed.

## Status

| Component | Status |
|---|---|
| Requirements, KPIs, architecture | Done (Stage 1) |
| Booking simulation (React, TypeScript, Vite) | Implemented and tested locally (Stage 2) |
| Public deployment (Cloudflare Pages) and CI | Not started |
| Tracking layer, consent, event inspector | Not started |
| GTM / GA4 / BigQuery export | Not started |
| Synthetic data, SQL, data quality | Not started |
| A/B test analysis | Not started |
| Looker Studio dashboards | Not started |

The app currently sends **no data to any analytics service**.

## Run locally

Requires Node.js ≥ 22.12.

```bash
cd web
npm ci
npm run dev          # http://localhost:5173
npm test             # unit tests (Vitest)
npm run e2e:install  # once: Playwright's Chromium
npm run e2e          # end-to-end tests, desktop + mobile (Playwright)
npm run build        # production build → web/dist
```

Details, pricing rules and scheduling assumptions: [docs/booking_application.md](docs/booking_application.md).
Screenshots: [docs/screenshots/stage-2/](docs/screenshots/stage-2/).

## Documentation

| Document | Content |
|---|---|
| [Booking application](docs/booking_application.md) | Commands, structure, pricing, state, tracking interaction points |
| [Business requirements](docs/business_requirements.md) | Use cases, stakeholders, MVP functional requirements |
| [KPI dictionary](docs/kpi_dictionary.md) | Exact KPI formulas, levels and assumptions |
| [System architecture](docs/system_architecture.md) | Diagram, components, data flows, free-tier verification, fallbacks |
| [Technical decisions](docs/technical_decisions.md) | Decision records |
| [Privacy and data governance](docs/privacy_and_data_governance.md) | Consent, PII, data separation, retention |
| [Project roadmap](docs/project_roadmap.md) | Stages, estimates, post-MVP backlog |
| [Acceptance criteria](docs/acceptance_criteria.md) | Testable criteria for every stage |

## Constraints

- Zero cost: free tiers only, no billing accounts or paid APIs.
- No backend: a static app.
- No personal data collected; analytics only after consent (from the tracking stage).
- No fabricated results: every reported number comes from a real, reproducible run.
