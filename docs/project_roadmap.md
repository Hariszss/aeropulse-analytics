# Project Roadmap

Each stage starts only after the owner approves the previous one. Hours are focused development
estimates, not including owner console work or waiting for data. Acceptance criteria per stage
are in [acceptance_criteria.md](acceptance_criteria.md).

In Stage 2 the owner asked for a shorter timeline. The plan below is re-scoped for a fast path to
a **public, tracked demo**; the remaining stage contents are a proposal until each stage prompt
confirms them.

## MVP stages

| Stage | Scope | Est. hours | Owner actions needed | Status |
|---|---|---|---|---|
| 0 | Git init, project instructions | 0.5 | — | Done |
| 1 | Requirements, KPIs, architecture, governance docs | 2 | Review and approve | Done (approved) |
| 2 | Functional booking app (React, TS, Vite); unit + e2e tests; screenshots; keyboard and axe checks | 3–4 (target) | Approve Node.js install | Done (approved) |
| 3 | Deploy: public GitHub repo, GitHub Actions CI, Cloudflare Pages (https://aeropulse-analytics.pages.dev) | 1–1.5 | Create GitHub repo and Cloudflare Pages project (done) | Implemented (awaiting approval) |
| 4 | Tracking layer: `tracking_plan.json`, dataLayer module, consent banner, event inspector, internal traffic flag, Playwright tracking tests | 3–4 | — | Not started |
| 5 | GTM + GA4 configuration guide, Consent Mode, DebugView verification, **BigQuery export link** | 2 | Create GA4 property, GTM container, Google Cloud sandbox project; follow the guide | Not started |
| 6 | Synthetic data (Python, seeded, planted defects and effect), BigQuery load | 3–4 | Run the load | Not started |
| 7 | SQL KPI models, data quality checks | 4 | Run queries in BigQuery | Not started |
| 8 | A/B test: variant B + assignment, statistical analysis on synthetic data, case study page | 4 | — | Not started |
| 9 | Looker Studio dashboards, dashboards page with static fallback, final docs pass | 4 | Build or approve the report and its sharing | Not started |
| | **Remaining after Stage 3** | **≈ 20–22** | | |

**Fastest path to a public tracked demo:** Stages 4 → 5, about 5–6 focused hours plus about
1 hour of owner console work. After Stage 3 the booking app is public (untracked); after Stage 5
it sends consented events to GA4.

**Calendar note:** the first BigQuery export table appears roughly one day after the link is made
(Stage 5) and can be updated for about 72 hours. Stages 6–8 use synthetic data and can proceed
while live data accumulates.

## Post-MVP backlog (not scheduled)

- Authoritative booking log (for example Cloudflare Workers + D1) to reconcile GA4 purchases
- Multi-city, further cabin classes, seat selection, multiple currencies
- Bayesian analysis, sequential testing, CUPED variance reduction
- Automated BigQuery checks in CI with a least-privilege service account
- GA4 Data API reporting automation
- Server-side tagging (only if a zero-cost option exists)
- WCAG AA audit, localisation
