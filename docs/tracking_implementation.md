# Tracking Implementation (Stage 4)

Status: **Implemented (verified locally)**. The data layer, consent handling and event inspector run in the
browser. **Google Tag Manager and GA4 are not connected yet** (Stage 5), so no event leaves the browser.

The event specification is [`tracking/tracking_plan.json`](../tracking/tracking_plan.json). This page explains
it; when the two differ, the JSON wins.

## 1. Data layer, GTM and GA4: who does what

| Piece | What it is | Here |
|---|---|---|
| **Data layer** | A JavaScript array (`window.dataLayer`). The website pushes structured facts into it ("a search happened, with these parameters"). It knows nothing about any analytics vendor. | Implemented: `web/src/analytics/` |
| **Google Tag Manager** | A tag container that listens to the data layer and decides which tags fire, with which values. Marketing and analytics changes then need no code deploy. | Stage 5 |
| **Google Analytics 4** | The analytics product that receives the hits GTM sends, then stores, reports and exports them to BigQuery. | Stage 5 |

The app never calls GA4 directly. That keeps the business events independent of the vendor, makes them
testable, and gives one place (GTM) to manage tags.

**Events and parameters.** An *event* is something that happened (`search`, `purchase`). *Parameters* describe
it (`origin: "AMS"`, `value: 921.96`). E-commerce events also carry GA4's standard `ecommerce.items` array, so
GA4's monetisation reports work without custom setup.

## 2. How an event is produced

```
user action ─► booking state change ─► event builder ─► validate against tracking plan
                                                          │
                  in-memory inspector entry ◄─────────────┤ (always, never stored)
                                                          │
                  window.dataLayer.push(...) ◄────────────┘ only if analytics consent = granted
                  (GTM picks it up in Stage 5)
```

- **Business events come from state changes, not from clicks or renders.** The booking context compares the
  booking before and after each action (`deriveBookingEvents`). If the booking logic ignores an action (a
  second "Complete demo booking" click, re-selecting the same fare), nothing changes and no event fires.
- **View events** (`page_view`, `view_item_list`, `begin_checkout`) fire once per browser history entry. React
  re-running an effect for the same entry is ignored; back/forward navigation still counts as a new view.
- **Every push is validated first.** Invalid events are blocked and shown in the inspector with the reason.
  The app keeps working.
- **Stale values cannot leak.** GTM merges all pushes into one data model, so before each event the app pushes
  `{ ecommerce: null, event_params: null }`, and event parameters sit in their own `event_params` object.

A pushed event looks like this (real format; IDs shortened):

```json
{
  "event": "purchase",
  "event_id": "9ef2036c-…",            "event_seq": 14,
  "demo_session_id": "598fbd24-…",     "event_timestamp": "2026-12-09T15:02:36.086Z",
  "data_origin": "demo_live",          "traffic_type": "qa",
  "tracking_plan_version": "1.0.0",    "page_type": "checkout",
  "event_params": { "search_id": "…", "trip_type": "return", "passengers": 2, "fare_family": "standard",
                    "extra_bags": 1, "is_simulated": true },
  "ecommerce": { "transaction_id": "S5HGF6", "currency": "EUR", "value": 921.96, "tax": 86.0, "items": [ … ] }
}
```

| Envelope field | Why it exists |
|---|---|
| `event_id` | Random UUID per event: duplicate detection. |
| `event_seq` | 1, 2, 3… per demo session: shows events that went missing after they were created. |
| `demo_session_id` | Random, pseudonymous, created **only after consent**, deleted on withdrawal. |
| `data_origin` | Always `demo_live`. Synthetic data never passes through this pipeline. |
| `traffic_type` | `qa` (automated browsers), `internal` (localhost), `external` (everyone else). Reports exclude `qa` and `internal`. |

## 3. Event inventory (10 events + 1 reserved)

| Event | GA4 type | Fires when | Business question it answers |
|---|---|---|---|
| `page_view` | automatic name, sent by GTM | A page or step is displayed | How far into the funnel do visitors get? |
| `search` | recommended | Valid search submitted (new `search_id`) | Which routes, dates and party sizes are in demand? |
| `search_validation_error` | custom | Search submitted with errors (codes only) | Where does the search form cause friction? |
| `view_item_list` | recommended | Flight results loaded (per leg) | Do searches return results? At what prices? |
| `select_item` | recommended | A different flight is chosen | What share of searches leads to a selection? Which list positions win? |
| `select_fare` | custom | A different fare family is chosen | What is the fare mix? (A/B test outcome later) |
| `add_to_cart` / `remove_from_cart` | recommended | A passenger's extra-bag count goes up / down | How often are bags added, and kept? |
| `begin_checkout` | recommended | Checkout page displayed | How many reach checkout, and how many abandon it? |
| `purchase` | recommended | The booking turns from unconfirmed to confirmed | Conversion rate, average booking value, revenue per session (all **simulated**). |
| `experiment_exposure` | custom, **reserved** | Not emitted until the A/B stage | Which variant did a visitor see? |

`select_fare` and `search_validation_error` are custom because GA4 has no recommended event for choosing a fare
family or for form errors. The fare also reaches GA4's standard reports as `item_variant` on checkout and
purchase items.

Left out on purpose (scope reduction): sort and "change search" clicks. They are easy to add later and are not
needed for the funnel KPIs.

## 4. Money rules (no double counting)

- The app calculates in integer **cents**. It converts to EUR decimals only when building an event.
- **Flight item** = one passenger on one flight: base fare + fare surcharge + taxes, with `quantity` = passengers.
- **Baggage item** = one extra bag on every flight of the booking (€32 × flights), with `quantity` = bags.
- `value` = Σ price × quantity = the total shown on screen. `tax` is informational and already included.
- `transaction_id` = the booking reference. The validator checks every one of these rules (`value_mismatch`,
  `quantity_mismatch`, `bag_limit`, `trip_type_mismatch`, …).

## 5. Consent (Basic Consent Mode)

- On page load the app pushes Google's consent default: `analytics_storage`, `ad_storage`, `ad_user_data` and
  `ad_personalization` all **denied**.
- A banner offers **Accept analytics** and **Reject analytics** with identical styling. "Privacy settings" in
  the footer and the Analytics page let visitors change or withdraw their choice at any time.
- **Before consent, or after rejection:** nothing is pushed to the data layer and no identifier is created. The
  local inspector still lists events, without IDs, in memory only.
- **No retroactive tracking:** events created before consent are never pushed later.
- **Withdrawal:** pushes `consent update → denied`, deletes the analytics session from sessionStorage, and stops
  all further pushes.
- **Storage:**
  - `aeropulse.consent.v1` (localStorage) stores only the choice and its date.
  - `aeropulse.analytics.v1` (sessionStorage, consent only) holds the session ID, the sequence counter and
    recorded transaction IDs.
- This is a sensible, documented implementation, **not a legal certification**. Open points before Stage 5:
  - The privacy text must name Google as a recipient once GA4 is live.
  - Whether GTM's own loading counts as analytics needs a decision; the plan is to load it in Basic mode, only
    after consent.
  - GA4 data retention must be set.

## 6. How the tracking is validated

| Level | Tool | What it proves | Status |
|---|---|---|---|
| 1. Created correctly | Unit tests + validator against the tracking plan | Each event has the right parameters, types, values and money. 17 deliberately broken fixtures are all detected. | Done |
| 2. Pushed correctly | Playwright reads `window.dataLayer` during real bookings | Exact event order, valid payloads, one purchase, consent respected, no external requests | Done |
| 3. Sent and received | GTM Preview / Tag Assistant, GA4 DebugView | Tags fire with consent, and GA4 receives the parameters | Stage 5 |
| 4. Stored | SQL on the GA4 BigQuery export | Duplicates, gaps, ordering and value checks on stored data | Later stage |

Anyone can run a quick manual check: complete a booking, open **Analytics**, expand an event; or type
`dataLayer` in the browser console.

**What can be detected where:**

| Problem | Locally (now) | Needs GA4 / BigQuery |
|---|---|---|
| Missing parameter, wrong type, invalid value, wrong currency, invalid money | ✔ validator blocks it | ✔ re-check stored data |
| Value ≠ items, passenger quantity mismatch, stale parameter | ✔ | ✔ |
| Duplicate `event_id` / `transaction_id`, wrong funnel order | ✔ within one tab | ✔ across sessions and days |
| Event lost between browser and GA4 (ad blocker, network, consent) | ✘ | ✔ as `event_seq` gaps |
| Event the app never created (code bug on an untested path) | Only via tests | ✘ (see below) |

**Why sequence gaps cannot prove completeness.** `event_seq` shows when an event that *was created* never
arrived. If the code never creates an event, no number is used, so no gap appears. If a session's last events
are lost, the gap is invisible too. Real completeness needs an independent record of what *should* have
happened, such as server-side booking records. This demo has no backend, so the tracking plan plus automated
journeys act as that reference for known paths only.

## 7. Worked example: one booking from search to purchase

Real numbers from the app's deterministic pricing. Return AMS→ATH, 23–30 Dec 2026, 2 passengers, Economy
Standard, 1 extra bag. These are the examples stored in the tracking plan.

| # | Visitor action | Event | Key values |
|---|---|---|---|
| 1 | Accepts analytics, submits search | `search` | `search_term` AMS-ATH, `trip_type` return, `passengers` 2, `days_to_departure` 14 |
| 2 | Outbound results load | `page_view`, `view_item_list` | 5 flights (the plan example shows 2); AP8092 listed from €181.49 (€159.99 fare + €21.50 tax) |
| 3 | Picks AP8092 | `select_item` | `index` 1, price 181.49 |
| 4 | Return results, picks AP2171 | `page_view`, `view_item_list`, `select_item` | AP2171 from €177.49 |
| 5 | Chooses Economy Standard | `page_view`, `select_fare` | `price_per_passenger` 428.98 (both flights, taxes included) |
| 6 | Adds a bag for passenger 1 | `page_view`, `add_to_cart` | bag item €64.00 (€32 × 2 flights), quantity 1 |
| 7 | Opens checkout | `page_view`, `begin_checkout` | `value` 921.96 |
| 8 | Completes the demo booking | `purchase` | `transaction_id` S5HGF6, `value` 921.96, `tax` 86.00 |

Purchase items: AP8092 216.49 × 2 + AP2171 212.49 × 2 + bag 64.00 × 1 = **€921.96**, matching the total on
screen. Refreshing the confirmation page afterwards adds a `page_view`, never a second `purchase`.

**How this feeds the analysis (later stages):**
- **Funnel:** sessions with `search` → `select_item` → `select_fare` → `begin_checkout` → `purchase`, by
  device and route.
- **Conversion:** sessions with `purchase` ÷ sessions; checkout abandonment = 1 − purchases ÷ `begin_checkout`.
- **Commercial:** average booking value and extra-bag attach rate from purchase items, all simulated EUR.
- **Experiment:** `experiment_exposure` (assignment) joined to `select_fare` and `purchase` (outcomes).

## 8. Files

| File | Role |
|---|---|
| `tracking/tracking_plan.json` | Event specification and examples (single source of truth) |
| `tracking/fixtures/invalid_events.json` | Deliberately broken events and sequences for data-quality tests |
| `web/src/analytics/validate.ts` | Field, business-rule and sequence checks |
| `web/src/analytics/bookingEvents.ts` | Builds events from booking state (money converted here) |
| `web/src/analytics/tracker.ts` | Consent, pseudonymous session, dataLayer pushes, dedupe, inspector log |
| `web/src/analytics/runtime.ts` | Browser wiring, `usePageView`, traffic type |
| `web/src/pages/AnalyticsPage.tsx`, `web/src/components/ConsentBanner.tsx` | Inspector and consent UI |
