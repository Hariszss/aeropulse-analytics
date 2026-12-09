# Privacy and Data Governance

**Note:** this describes the project's design choices. It is not legal advice. Confirm consent
requirements for the regions the demo is shared in.

## 1. Data minimisation

- **No PII is collected.** The booking journey has no name, email, phone, passport or payment
  fields at all (verified by an end-to-end test in Stage 2). Passengers are only counted.
- Event parameters contain only controlled values (IDs, codes, enums, numbers) defined in the
  tracking plan. No free text from forms is tracked. Enforced by the tracking-plan validator (any parameter not in the plan is rejected) and the Playwright tracking tests.
- `user_pseudo_id` (GA4 cookie) and `demo_session_id` are pseudonymous identifiers. They never
  appear in public dashboards.
- Google Signals and ads features stay off. No advertising tags are used.

## 2. Consent

- **Google Consent Mode, Basic implementation.** All consent types default to `denied`. The GA4
  tags fire only after the visitor grants analytics consent in the banner.
- `ad_storage`, `ad_user_data` and `ad_personalization` are always `denied` (no advertising).
- A custom banner is used instead of a paid consent platform. Visitors can change their choice at
  any time through a "Privacy settings" link.
- **Without consent:** the demo works fully, the event inspector still shows local events (they
  stay in the browser), nothing is sent to Google, and the visitor sees the control variant and is
  not part of the experiment.
- **Trade-off:** Basic mode means non-consenting visitors are completely invisible in GA4. This is
  accepted, and every live KPI is defined as "among consented sessions".
- **Uncertainty:** whether a custom banner without a certified consent platform meets Google's
  requirements in every region has not been confirmed. This is low-risk for a non-commercial demo
  with no ads, but it is recorded as open.

## 3. Browser storage

| Key | Storage | Set when | Purpose |
|---|---|---|---|
| `aeropulse.booking.v1` | sessionStorage | During a booking (implemented, Stage 2) | Booking selections and confirmation, so a refresh does not lose or duplicate a booking. No personal data; cleared when the tab closes. |
| `aeropulse.consent.v1` | localStorage | The visitor makes a choice (implemented, Stage 4) | Remember the choice (status, date, plan version). Strictly necessary for consent itself. |
| `aeropulse.analytics.v1` | sessionStorage | Only while analytics consent is granted (implemented, Stage 4); deleted on withdrawal | Pseudonymous `demo_session_id`, `event_seq` counter and recorded transaction IDs (purchase dedupe) |
| Experiment visitor ID (planned) | localStorage | Only after analytics consent (A/B stage) | Stable experiment assignment |
| GA4 cookies (`_ga`, `_ga_*`) | Cookies | Only after analytics consent | GA4 measurement |

## 4. Data separation and labelling

| Dataset | Content | Origin label |
|---|---|---|
| `analytics_<property_id>` | GA4 export (created by Google) | `demo_live` event parameter on every event |
| `aeropulse_synthetic` | Generated data, loaded by Python | `data_origin = 'synthetic'` column |
| `aeropulse_marts` | Aggregates; table names end in `_live` or `_synthetic` | Column and table name |

Rules:
1. Synthetic events are never sent to GA4, including through the Measurement Protocol.
2. No table or chart mixes the two origins.
3. Every dashboard page and every reported number states its data origin.
4. Synthetic results are presented as demonstrations of method, never as findings about users.
5. Internal and QA traffic is flagged with `traffic_type` and excluded from KPIs.

## 5. Retention

- GA4 data retention: set to the minimum (2 months). This affects GA4 explorations, not the
  BigQuery export.
- BigQuery sandbox: tables expire after 60 days, which acts as the retention period for exported
  live data. Synthetic data can be regenerated from its seed.

## 6. Access and security

- Only the owner has access to the GA4 property, GTM container and Google Cloud project.
- Public Looker Studio reports use owner's credentials over **aggregate mart tables only**, never
  over raw event tables. Viewers can see only what the report shows.
- No secrets in Git. If a BigQuery service-account key is ever used, it is stored as a GitHub
  Actions secret with the least privilege needed.

## 7. Transparency

- A simulation notice is shown on every page (FR-08).
- A short privacy page explains what is collected, why, and how to withdraw consent.
