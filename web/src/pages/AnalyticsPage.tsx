import { Link } from 'react-router-dom';
import { tracker, usePageView, useTracker } from '../analytics/runtime';
import type { EntryStatus, InspectorEntry } from '../analytics/tracker';

const STATUS_TEXT: Record<EntryStatus, { label: string; tone: 'ok' | 'muted' | 'warn' }> = {
  pushed: { label: 'Pushed to dataLayer', tone: 'ok' },
  not_pushed_no_consent: { label: 'Not pushed: no consent', tone: 'muted' },
  blocked_invalid: { label: 'Blocked: failed validation', tone: 'warn' },
  blocked_duplicate: { label: 'Blocked: duplicate', tone: 'warn' },
};

const PLANNED = [
  {
    title: 'Google Tag Manager and Google Analytics 4',
    text: 'GTM reads the data layer and sends consented events to GA4. Validated with Tag Assistant and GA4 DebugView.',
  },
  { title: 'BigQuery and SQL funnel analysis', text: 'GA4 export to the free BigQuery sandbox, with SQL models for the booking funnel.' },
  { title: 'Looker Studio dashboard', text: 'One dashboard on funnel conversion and simulated booking value, labelled by data origin.' },
  {
    title: 'A/B experiment case study',
    text: 'A fare-selection layout test with sample-size planning and significance testing, on clearly labelled synthetic data.',
  },
];

function Badge({ tone, children }: { tone: 'ok' | 'muted' | 'warn' | 'off'; children: string }) {
  return <span className={`badge badge--${tone}`}>{children}</span>;
}

function EventRow({ entry }: { entry: InspectorEntry }) {
  const status = STATUS_TEXT[entry.status];
  const valid = entry.issues.length === 0;
  return (
    <li className="card event-entry" data-testid="inspector-event" data-event={entry.name} data-status={entry.status}>
      <div className="event-entry__head">
        <time className="muted small" dateTime={entry.time}>
          {new Date(entry.time).toLocaleTimeString('en-GB', { hour12: false })}
        </time>
        <code className="event-entry__name">{entry.name}</code>
        <span className="small">{entry.trigger}</span>
        <span className="event-entry__badges">
          <Badge tone={valid ? 'ok' : 'warn'}>{valid ? 'Schema valid' : `${entry.issues.length} schema issue${entry.issues.length > 1 ? 's' : ''}`}</Badge>
          <Badge tone={status.tone}>{status.label}</Badge>
        </span>
      </div>
      {!valid && (
        <ul className="event-entry__issues small">
          {entry.issues.map((issue, i) => (
            <li key={i}>
              <code>{issue.code}</code> at <code>{issue.path}</code>: {issue.message}
            </li>
          ))}
        </ul>
      )}
      <details>
        <summary>Parameters (JSON)</summary>
        <pre className="event-entry__json">{JSON.stringify(entry.payload, null, 2)}</pre>
      </details>
    </li>
  );
}

export function AnalyticsPage() {
  usePageView('Analytics');
  const { consent, entries } = useTracker();
  const granted = consent === 'granted';

  return (
    <div className="container prose-page">
      <h1 className="page-title">Analytics</h1>
      <p>
        This inspector lists the tracking events your own browser has created in this tab while you booked. It is a local,
        educational view: it shows no other visitors' data, is not saved, and disappears when you reload or close the tab.
      </p>

      <h2>Where the events go</h2>
      <ol className="pipeline" aria-label="Tracking pipeline status">
        <li>
          <span>1. Created and validated against the tracking plan in your browser</span>
          <Badge tone="ok">Active</Badge>
        </li>
        <li>
          <span>
            2. Pushed to the data layer (<code>window.dataLayer</code>)
          </span>
          <Badge tone={granted ? 'ok' : 'off'}>{granted ? 'Active: consent given' : 'Off: no analytics consent'}</Badge>
        </li>
        <li>
          <span>3. Sent to Google Analytics 4 by Google Tag Manager</span>
          <Badge tone="off">Not connected</Badge>
        </li>
        <li>
          <span>4. Received by GA4</span>
          <Badge tone="off">Not verified</Badge>
        </li>
        <li>
          <span>5. Exported to BigQuery</span>
          <Badge tone="off">Not connected</Badge>
        </li>
      </ol>
      <p className="small muted">
        Analytics consent: <strong data-testid="consent-status">{consent === 'granted' ? 'accepted' : consent === 'denied' ? 'rejected' : 'not chosen yet (off)'}</strong>.{' '}
        {granted ? (
          <button type="button" className="link-button link-button--inline" onClick={() => tracker.setConsent('denied')}>
            Withdraw consent
          </button>
        ) : (
          <button type="button" className="link-button link-button--inline" onClick={() => tracker.setConsent('granted')}>
            Accept analytics
          </button>
        )}
        . Events created without consent are shown here but are never pushed, not even after you accept later.
      </p>

      <div className="inspector-head">
        <h2>
          Events in this tab <span className="muted">({entries.length})</span>
        </h2>
        <button type="button" className="button button--ghost" onClick={tracker.clearEntries} disabled={entries.length === 0}>
          Clear display
        </button>
      </div>
      {entries.length === 0 ? (
        <div className="card empty-inspector">
          <p>No events yet.</p>
          <p>
            <Link to="/">Make a demo booking</Link>, then come back here to see each step's event and its parameters.
          </p>
        </div>
      ) : (
        <ol className="event-list" data-testid="inspector-list">
          {entries.map((entry) => (
            <EventRow key={entry.localId} entry={entry} />
          ))}
        </ol>
      )}
      <p className="small muted">
        Event definitions: <a href="https://github.com/Hariszss/aeropulse-analytics/blob/main/tracking/tracking_plan.json">tracking plan</a>{' '}
        and <a href="https://github.com/Hariszss/aeropulse-analytics/blob/main/docs/tracking_implementation.md">implementation guide</a>.
        All amounts are simulated EUR, not real revenue.
      </p>

      <h2>Planned next</h2>
      <ul className="plan-list">
        {PLANNED.map((item) => (
          <li key={item.title} className="card">
            <div className="plan-list__head">
              <h3 className="h3">{item.title}</h3>
              <span className="badge">Planned</span>
            </div>
            <p>{item.text}</p>
          </li>
        ))}
      </ul>
    </div>
  );
}
