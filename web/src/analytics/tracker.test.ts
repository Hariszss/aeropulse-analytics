import { describe, expect, it } from 'vitest';
import { plan } from './plan';
import type { TrackRequest } from './bookingEvents';
import { CONSENT_KEY, createTracker, SESSION_KEY } from './tracker';
import { validateSequence } from './validate';

class MemoryStorage {
  data = new Map<string, string>();
  getItem = (k: string) => this.data.get(k) ?? null;
  setItem = (k: string, v: string) => void this.data.set(k, v);
  removeItem = (k: string) => void this.data.delete(k);
}

function setup(storedConsent?: 'granted' | 'denied') {
  const local = new MemoryStorage();
  const session = new MemoryStorage();
  if (storedConsent) local.setItem(CONSENT_KEY, JSON.stringify({ status: storedConsent }));
  const dataLayer: unknown[] = [];
  let n = 0;
  const tracker = createTracker({
    dataLayer,
    localStorage: local,
    sessionStorage: session,
    now: () => new Date('2026-12-09T10:00:00Z'),
    uuid: () => `00000000-0000-4000-8000-${String(++n).padStart(12, '0')}`,
    trafficType: 'qa',
    pageType: () => 'search',
  });
  /** Event objects only (not consent commands or the reset pushes). */
  const events = () => dataLayer.filter((x): x is Record<string, unknown> => !!x && typeof x === 'object' && 'event' in x);
  const consentCommands = () => dataLayer.filter((x) => Object.prototype.toString.call(x) === '[object Arguments]').map((a) => Array.from(a as IArguments));
  return { tracker, dataLayer, local, session, events, consentCommands };
}

const pageView = (path = '/'): TrackRequest => ({ name: 'page_view', trigger: 'test', params: { page_path: path, page_title: 'T' } });
const purchase = (): TrackRequest => {
  const ex = plan.events.purchase!.example!;
  return { name: 'purchase', trigger: 'test', params: ex.event_params as Record<string, unknown>, ecommerce: ex.ecommerce as Record<string, unknown> };
};

describe('consent', () => {
  it('is denied by default: consent default is pushed, events are not, and no identifiers are stored', () => {
    const { tracker, events, consentCommands, local, session } = setup();
    tracker.track(pageView());
    expect(tracker.getSnapshot().consent).toBe('unset');
    expect(consentCommands()[0]).toEqual(['consent', 'default', { analytics_storage: 'denied', ad_storage: 'denied', ad_user_data: 'denied', ad_personalization: 'denied' }]);
    expect(events()).toEqual([]);
    expect(local.data.size).toBe(0);
    expect(session.data.size).toBe(0);
    // The local preview still shows it, without any identifiers.
    const entry = tracker.getSnapshot().entries[0]!;
    expect(entry.status).toBe('not_pushed_no_consent');
    expect(entry.payload).not.toHaveProperty('event_id');
    expect(entry.payload).not.toHaveProperty('demo_session_id');
  });

  it('accepting starts a pseudonymous session and pushes later events with a contiguous sequence', () => {
    const { tracker, events, consentCommands, session, dataLayer } = setup();
    tracker.setConsent('granted');
    tracker.track(pageView('/'));
    tracker.track(pageView('/about'));
    expect(consentCommands().at(-1)).toEqual(['consent', 'update', { analytics_storage: 'granted' }]);
    expect(events().map((e) => [e.event_seq, e.traffic_type, e.data_origin])).toEqual([
      [1, 'qa', 'demo_live'],
      [2, 'qa', 'demo_live'],
    ]);
    expect(JSON.parse(session.getItem(SESSION_KEY)!).demo_session_id).toBe(events()[0]!.demo_session_id);
    // Every event is preceded by a reset push, so earlier parameters cannot leak into it.
    const idx = dataLayer.indexOf(events()[1]);
    expect(dataLayer[idx - 1]).toEqual({ ecommerce: null, event_params: null });
    expect(validateSequence(events())).toEqual([]);
  });

  it('never pushes events retroactively when consent is given later', () => {
    const { tracker, events } = setup();
    tracker.track(pageView('/'));
    tracker.track(pageView('/about'));
    tracker.setConsent('granted');
    expect(events()).toEqual([]);
    tracker.track(pageView('/analytics'));
    expect(events().map((e) => (e.event_params as { page_path: string }).page_path)).toEqual(['/analytics']);
  });

  it('withdrawal stops pushing and deletes the session; the choice is remembered', () => {
    const { tracker, events, session, local } = setup();
    tracker.setConsent('granted');
    tracker.track(pageView());
    tracker.setConsent('denied');
    tracker.track(pageView('/about'));
    expect(events()).toHaveLength(1);
    expect(session.getItem(SESSION_KEY)).toBeNull();
    expect(JSON.parse(local.getItem(CONSENT_KEY)!).status).toBe('denied');
    expect(tracker.getSnapshot().entries.at(-1)!.status).toBe('not_pushed_no_consent');
  });

  it('a stored acceptance applies on the next page load and continues the same session', () => {
    const first = setup();
    first.tracker.setConsent('granted');
    first.tracker.track(pageView());
    const sessionData = first.session.getItem(SESSION_KEY)!;

    const reloaded = setup('granted');
    reloaded.session.setItem(SESSION_KEY, sessionData);
    // Recreate with the carried-over session (simulates a refresh in the same tab).
    const again = createTracker({
      dataLayer: reloaded.dataLayer,
      localStorage: reloaded.local,
      sessionStorage: reloaded.session,
      now: () => new Date(),
      uuid: () => crypto.randomUUID(),
      trafficType: 'qa',
      pageType: () => 'search',
    });
    again.track(pageView());
    expect(reloaded.events().at(-1)!.event_seq).toBe(2);
    expect(reloaded.events().at(-1)!.demo_session_id).toBe(JSON.parse(sessionData).demo_session_id);
  });
});

describe('duplicate and invalid events', () => {
  it('a purchase with the same transaction_id is pushed only once', () => {
    const { tracker, events } = setup('granted');
    tracker.track(purchase());
    tracker.track(purchase());
    expect(events().filter((e) => e.event === 'purchase')).toHaveLength(1);
    expect(tracker.getSnapshot().entries.map((e) => e.status)).toEqual(['pushed', 'blocked_duplicate']);
  });

  it('invalid payloads are blocked and shown with their issues, without throwing', () => {
    const { tracker, events } = setup('granted');
    const bad = purchase();
    tracker.track({ ...bad, ecommerce: { ...bad.ecommerce, currency: 'USD' } });
    expect(events()).toEqual([]);
    const entry = tracker.getSnapshot().entries[0]!;
    expect(entry.status).toBe('blocked_invalid');
    expect(entry.issues.map((i) => i.code)).toContain('invalid_currency');
  });

  it('an identical consecutive view (same dedupe key) is recorded once; a new key counts again', () => {
    const { tracker, events } = setup('granted');
    tracker.track({ ...pageView(), dedupeKey: 'k1' });
    tracker.track({ ...pageView(), dedupeKey: 'k1' });
    tracker.track({ ...pageView(), dedupeKey: 'k2' });
    expect(events()).toHaveLength(2);
  });

  it('clearing the display does not touch the dataLayer', () => {
    const { tracker, events } = setup('granted');
    tracker.track(pageView());
    tracker.clearEntries();
    expect(tracker.getSnapshot().entries).toEqual([]);
    expect(events()).toHaveLength(1);
  });
});
