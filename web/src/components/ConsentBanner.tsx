import { useEffect, useRef } from 'react';
import { Link } from 'react-router-dom';
import { tracker, useTracker } from '../analytics/runtime';

interface Props {
  /** True when the visitor reopened the banner from "Privacy settings". */
  reopened: boolean;
  onClose: () => void;
}

/**
 * Basic Consent Mode: analytics stays off until the visitor chooses. Accept and Reject are equally
 * prominent, and the booking works the same either way.
 */
export function ConsentBanner({ reopened, onClose }: Props) {
  const { consent } = useTracker();
  const headingRef = useRef<HTMLHeadingElement>(null);

  useEffect(() => {
    if (reopened) headingRef.current?.focus();
  }, [reopened]);

  if (consent !== 'unset' && !reopened) return null;

  function choose(status: 'granted' | 'denied') {
    tracker.setConsent(status);
    onClose();
  }

  return (
    <section className="consent" aria-labelledby="consent-title">
      <div className="container consent__inner">
        <div>
          <h2 id="consent-title" className="h3" tabIndex={-1} ref={headingRef}>
            Analytics consent
          </h2>
          <p className="small">
            With your consent, this demo records your booking steps as pseudonymous analytics events. It records no names,
            contact or payment details. Google Analytics is not connected yet, so nothing leaves your browser. The
            booking works the same if you reject. You can change your choice at any time under Privacy settings.
            {consent !== 'unset' && (
              <>
                {' '}
                Current choice: <strong>{consent === 'granted' ? 'accepted' : 'rejected'}</strong>.
              </>
            )}{' '}
            <Link to="/analytics">See the events</Link>
          </p>
        </div>
        <div className="consent__actions">
          <button type="button" className="button button--secondary" onClick={() => choose('granted')}>
            Accept analytics
          </button>
          <button type="button" className="button button--secondary" onClick={() => choose('denied')}>
            Reject analytics
          </button>
        </div>
      </div>
    </section>
  );
}
