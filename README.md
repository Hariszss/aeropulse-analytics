# AeroPulse Analytics

**Airline Digital Analytics & Experimentation Platform**

A public booking simulation for **AeroPulse Air, a fictional airline**, instrumented with real
industry tools: Google Tag Manager, Google Analytics 4, BigQuery, SQL, Looker Studio, Python
statistics, Playwright and GitHub Actions. It demonstrates the full digital analytics lifecycle:
tracking design, data collection, data quality validation, KPI reporting and A/B testing.

> **Simulation.** No real flights, prices, bookings or payments. Analytical results are labelled
> either `demo_live` (real interactions with this demo) or `synthetic` (generated data). The two
> are never mixed.

## Status

The project is built in stages. Current stage: **Stage 1, requirements and architecture**
(documentation only; no application code yet).

| Component | Status |
|---|---|
| Requirements, KPIs, architecture | Implemented (awaiting approval) |
| Booking simulation (React, TS, Vite) | Not started |
| Tracking layer, consent, event inspector | Not started |
| GTM / GA4 / BigQuery export | Not started |
| Synthetic data | Not started |
| SQL models and data quality | Not started |
| A/B test analysis | Not started |
| Looker Studio dashboards | Not started |
| Live demo URL | Not deployed |

## Documentation

| Document | Content |
|---|---|
| [Business requirements](docs/business_requirements.md) | Use cases, stakeholders, MVP functional requirements |
| [KPI dictionary](docs/kpi_dictionary.md) | Exact KPI formulas, levels and assumptions |
| [System architecture](docs/system_architecture.md) | Diagram, components, data flows, free-tier verification, fallbacks |
| [Technical decisions](docs/technical_decisions.md) | Decision records |
| [Privacy and data governance](docs/privacy_and_data_governance.md) | Consent, PII, data separation, retention |
| [Project roadmap](docs/project_roadmap.md) | Stages, estimates, post-MVP backlog |
| [Acceptance criteria](docs/acceptance_criteria.md) | Testable criteria for every stage |

## Constraints

- Zero cost: free tiers only, no billing accounts.
- No backend: a static app on Cloudflare Pages.
- No personal data collected; analytics only after consent.
- No fabricated results: every reported number comes from a real, reproducible run.
