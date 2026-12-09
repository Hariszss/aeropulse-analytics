import { useEffect, useRef, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { checkoutEvent } from '../analytics/bookingEvents';
import { tracker } from '../analytics/runtime';
import { BookingPage } from '../components/BookingPage';
import { FlightSummary } from '../components/FlightInfo';
import { PriceSummary, TotalBar } from '../components/PriceSummary';
import { STEP_PATHS } from '../domain/booking';
import { getFare } from '../domain/fares';
import { generateBookingReference } from '../domain/reference';
import { useBooking } from '../state/BookingContext';

export function CheckoutPage() {
  const { state, dispatch, price } = useBooking();
  const navigate = useNavigate();
  const submitted = useRef(false);
  const [submitting, setSubmitting] = useState(false);
  const fare = getFare(state.fare!);
  const passengers = state.search!.passengers;
  const location = useLocation();

  // begin_checkout: once per display of this page (history key), never for an already confirmed booking.
  useEffect(() => {
    if (price && !state.confirmation) tracker.track(checkoutEvent(state, price, location.key));
  }, [state, price, location.key]);

  function completeBooking() {
    // Guard against double clicks within the same render; the reducer also ignores a second confirmation.
    if (submitted.current || state.confirmation) return;
    submitted.current = true;
    setSubmitting(true);
    dispatch({ type: 'bookingConfirmed', reference: generateBookingReference(), confirmedAt: new Date().toISOString() });
    navigate(STEP_PATHS.confirmation, { replace: true });
  }

  return (
    <BookingPage step="checkout" title="Review and complete your demo booking" aside={<PriceSummary price={price!} fare={state.fare!} />}>
      <section className="card review-block" aria-labelledby="review-flights">
        <h2 id="review-flights" className="h3">
          Flights
        </h2>
        {state.outbound && <FlightSummary flight={state.outbound} label="Outbound" />}
        {state.inbound && <FlightSummary flight={state.inbound} label="Return" />}
      </section>

      <section className="card review-block" aria-labelledby="review-details">
        <h2 id="review-details" className="h3">
          Fare and extras
        </h2>
        <dl className="detail-list">
          <div>
            <dt>Fare</dt>
            <dd>{fare.name}</dd>
          </div>
          <div>
            <dt>Passengers</dt>
            <dd>{passengers === 1 ? '1 adult' : `${passengers} adults`}</dd>
          </div>
          {state.extraBags.map((bags, i) => (
            <div key={i}>
              <dt>Passenger {i + 1}</dt>
              <dd>
                {fare.includedCheckedBags > 0 ? `${fare.includedCheckedBags} included` : 'No included'} checked bag
                {bags > 0 ? ` + ${bags} extra` : ''}
              </dd>
            </div>
          ))}
        </dl>
      </section>

      <div className="callout" role="note">
        <strong>This is a simulation.</strong> No reservation is created and no payment is taken. We do not ask for
        names, contact details, passport or payment information.
      </div>

      <TotalBar price={price!} />
      <div className="step-actions">
        <button type="button" className="button button--ghost" onClick={() => navigate(STEP_PATHS.extras)}>
          Back to extras
        </button>
        <button
          type="button"
          className="button button--primary button--large"
          onClick={completeBooking}
          disabled={submitting}
          aria-disabled={submitting}
        >
          {submitting ? 'Completing…' : 'Complete demo booking'}
        </button>
      </div>
    </BookingPage>
  );
}
