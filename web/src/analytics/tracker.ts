import type { TrackRequest } from './bookingEvents';
import { plan, type PageType, type TrafficType } from './plan';
import { validateDataLayerEvent, validateEventBody, type Issue } from './validate';

export type ConsentStatus = 'unset' | 'granted' | 'denied';

/**
 * What happened to an event locally. There is deliberately no "received by GA4" status:
 * nothing in the browser can prove that, so the inspector never claims it.
 */
export type EntryStatus = 'pushed' | 'not_pushed_no_consent' | 'blocked_invalid' | 'blocked_duplicate';

export interface InspectorEntry {
  localId: number;
  name: string;
  time: string;
  trigger: string;
  status: EntryStatus;
  issues: Issue[];
  payload: Record<string, unknown>;
}

export interface TrackerSnapshot {
  consent: ConsentStatus;
  entries: readonly InspectorEntry[];
}

interface StorageLike {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem(key: string): void;
}

export interface TrackerDeps {
  dataLayer: unknown[];
  /** Holds only the consent choice. */
  localStorage?: StorageLike;
  /** Holds the analytics session, only while consent is granted. */
  sessionStorage?: StorageLike;
  now: () => Date;
  uuid: () => string;
  trafficType: TrafficType;
  pageType: () => PageType;
}

interface AnalyticsSession {
  demo_session_id: string;
  last_seq: number;
  purchased: string[];
}

export const CONSENT_KEY = 'aeropulse.consent.v1';
export const SESSION_KEY = 'aeropulse.analytics.v1';
const MAX_ENTRIES = 200;

/** Google's gtag() pushes its `arguments` object; GTM only treats that shape as a consent command. */
function gtagArgs(..._args: unknown[]): IArguments {
  return arguments;
}

function readJson<T>(store: StorageLike | undefined, key: string): T | null {
  try {
    const raw = store?.getItem(key);
    return raw ? (JSON.parse(raw) as T) : null;
  } catch {
    return null;
  }
}

function writeJson(store: StorageLike | undefined, key: string, value: unknown) {
  try {
    store?.setItem(key, JSON.stringify(value));
  } catch {
    // Storage can be full or blocked (private mode); analytics must never break the booking.
  }
}

export interface Tracker {
  track(request: TrackRequest): void;
  setConsent(status: 'granted' | 'denied'): void;
  clearEntries(): void;
  getSnapshot(): TrackerSnapshot;
  subscribe(listener: () => void): () => void;
}

export function createTracker(deps: TrackerDeps): Tracker {
  const { dataLayer } = deps;
  const listeners = new Set<() => void>();
  const lastDedupeKey = new Map<string, string>();
  // Purchases seen in this page load, whatever the consent state. Persisted copies live in the session.
  const purchasedInMemory = new Set<string>();
  let localId = 0;

  const stored = readJson<{ status: ConsentStatus }>(deps.localStorage, CONSENT_KEY)?.status;
  let snapshot: TrackerSnapshot = {
    consent: stored === 'granted' || stored === 'denied' ? stored : 'unset',
    entries: [],
  };

  // Consent Mode: everything denied by default, before any tag could run; then the stored choice, if any.
  dataLayer.push(gtagArgs('consent', 'default', { analytics_storage: 'denied', ad_storage: 'denied', ad_user_data: 'denied', ad_personalization: 'denied' }));
  if (snapshot.consent === 'granted') {
    dataLayer.push(gtagArgs('consent', 'update', { analytics_storage: 'granted' }));
    ensureSession();
  } else {
    deps.sessionStorage?.removeItem(SESSION_KEY);
  }

  function emit(next: Partial<TrackerSnapshot>) {
    snapshot = { ...snapshot, ...next };
    listeners.forEach((l) => l());
  }

  function ensureSession(): AnalyticsSession {
    const existing = readJson<AnalyticsSession>(deps.sessionStorage, SESSION_KEY);
    if (existing?.demo_session_id) return existing;
    const created: AnalyticsSession = { demo_session_id: deps.uuid(), last_seq: 0, purchased: [] };
    writeJson(deps.sessionStorage, SESSION_KEY, created);
    return created;
  }

  function log(request: TrackRequest, status: EntryStatus, issues: Issue[], payload: Record<string, unknown>, at: Date) {
    const entry: InspectorEntry = { localId: ++localId, name: request.name, time: at.toISOString(), trigger: request.trigger, status, issues, payload };
    emit({ entries: [...snapshot.entries, entry].slice(-MAX_ENTRIES) });
  }

  function track(request: TrackRequest) {
    if (request.dedupeKey !== undefined) {
      if (lastDedupeKey.get(request.name) === request.dedupeKey) return;
      lastDedupeKey.set(request.name, request.dedupeKey);
    }

    const at = deps.now();
    const body: Record<string, unknown> = { event: request.name, page_type: deps.pageType(), event_params: request.params };
    if (request.ecommerce) body.ecommerce = request.ecommerce;

    const issues = validateEventBody(request.name, request.params, request.ecommerce);
    if (issues.length) return log(request, 'blocked_invalid', issues, body, at);

    const transactionId = request.name === 'purchase' ? String(request.ecommerce?.transaction_id) : null;
    const session = snapshot.consent === 'granted' ? ensureSession() : null;
    if (transactionId && (purchasedInMemory.has(transactionId) || session?.purchased.includes(transactionId))) {
      return log(request, 'blocked_duplicate', [{ code: 'duplicate_transaction_id', path: 'ecommerce.transaction_id', message: `${transactionId} was already recorded` }], body, at);
    }
    if (transactionId) purchasedInMemory.add(transactionId);

    // No consent: shown in the local inspector only. Never pushed, now or later.
    if (!session) return log(request, 'not_pushed_no_consent', [], body, at);

    const event: Record<string, unknown> = {
      event: request.name,
      event_id: deps.uuid(),
      event_seq: session.last_seq + 1,
      demo_session_id: session.demo_session_id,
      event_timestamp: at.toISOString(),
      data_origin: 'demo_live',
      traffic_type: deps.trafficType,
      tracking_plan_version: plan.plan_version,
      page_type: body.page_type,
      event_params: request.params,
      ...(request.ecommerce ? { ecommerce: request.ecommerce } : {}),
    };
    const envelopeIssues = validateDataLayerEvent(event);
    if (envelopeIssues.length) return log(request, 'blocked_invalid', envelopeIssues, event, at);

    writeJson(deps.sessionStorage, SESSION_KEY, {
      ...session,
      last_seq: session.last_seq + 1,
      purchased: transactionId ? [...session.purchased, transactionId] : session.purchased,
    });
    // Clear the previous event's parameters first: GTM merges pushes, so old values would otherwise linger.
    dataLayer.push({ ecommerce: null, event_params: null });
    dataLayer.push(event);
    log(request, 'pushed', [], event, at);
  }

  function setConsent(status: 'granted' | 'denied') {
    writeJson(deps.localStorage, CONSENT_KEY, { status, updated_at: deps.now().toISOString(), plan_version: plan.plan_version });
    dataLayer.push(gtagArgs('consent', 'update', { analytics_storage: status }));
    if (status === 'granted') ensureSession();
    else deps.sessionStorage?.removeItem(SESSION_KEY); // Withdrawal deletes the pseudonymous session.
    emit({ consent: status });
  }

  return {
    track,
    setConsent,
    clearEntries: () => emit({ entries: [] }),
    getSnapshot: () => snapshot,
    subscribe(listener) {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
  };
}
