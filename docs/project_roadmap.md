# Project Roadmap

Each stage starts only after the owner approves the previous one. Hours are focused development
estimates, not including owner console work or waiting for data. Acceptance criteria per stage
are in [acceptance_criteria.md](acceptance_criteria.md).

## MVP stages

| Stage | Scope | Est. hours | Owner actions needed | Status |
|---|---|---|---|---|
| 0 | Git init, project instructions | 0.5 | — | Done |
| 1 | Requirements, KPIs, architecture, governance docs | 2 | Review and approve | Implemented (awaiting approval) |
| 2 | Vite + React + TS scaffold; booking journey FR-01…FR-08, FR-13; deterministic flight data; unit tests; GitHub Actions CI; Cloudflare Pages deploy | 9 | Create GitHub repo; create Cloudflare account and connect the repo | Not started |
| 3 | `tracking_plan.json`; dataLayer module; consent banner (FR-09); event inspector (FR-11); experiment assignment and variant UI (FR-12); internal traffic flag (FR-14); Playwright tracking tests | 8 | — | Not started |
| 4 | GTM container and GA4 property configuration (step-by-step guide); Consent Mode setup; DebugView verification; **BigQuery export link**; GTM container export to repo | 4 | Create GA4 property, GTM container and Google Cloud sandbox project; follow the guide; confirm DebugView results | Not started |
| 5 | Python synthetic generator (seeded, planted defects, planted experiment effect); BigQuery load to `aeropulse_synthetic`; pytest | 6 | Run the load (or authorise local credentials) | Not started |
| 6 | SQL KPI models and marts; SQL + Python data quality checks; consistency checks from the KPI dictionary | 7 | Run queries in the BigQuery console if CI has no credentials | Not started |
| 7 | A/B test analysis (sample size, SRM, z-test, CIs) in Python; case study page (FR-16) | 5 | — | Not started |
| 8 | Looker Studio dashboards (business + data quality); dashboards page (FR-15) with static fallback | 5 | Build or approve the report and its sharing setting | Not started |
| 9 | Hardening: accessibility basics, performance, README and docs final pass, end-to-end review | 3 | Final review | Not started |
| | **Total** | **≈ 49.5** | | |

**Calendar note:** the first BigQuery export table appears roughly one day after the link is made
in Stage 4, and can be updated for about 72 hours. Stages 5–7 use synthetic data and can proceed
while live data accumulates. Live-data sections of Stages 6 and 8 need at least a few days of
exported data.

**Critical path for a working online MVP:** Stages 2 → 3 → 4. After Stage 4 the public demo is
live with verified tracking. Stages 5–9 add the analytics layer.

## Post-MVP backlog (not scheduled)

- Authoritative booking log (for example Cloudflare Workers + D1) to reconcile GA4 purchases
- Round trips, seat selection, multiple currencies
- Bayesian analysis, sequential testing, CUPED variance reduction
- Automated BigQuery checks in CI with a least-privilege service account
- GA4 Data API reporting automation
- Server-side tagging (only if a zero-cost option exists)
- WCAG AA audit, localisation
