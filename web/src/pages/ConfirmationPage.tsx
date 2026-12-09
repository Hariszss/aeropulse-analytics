import { Link, useNavigate } from 'react-router-dom';
import { BookingPage } from '../components/BookingPage';
import { FlightSummary } from '../components/FlightInfo';
import { PriceSummary } from '../components/PriceSummary';
import { STEP_PATHS } from '../domain/booking';
import { useBooking } from '../state/BookingContext';

export function ConfirmationPage() {
  const { state, dispatch } = useBooking();
  const navigate = useNavigate();
  const confirmation = state.confirmation!;

  function startNewBooking() {
    dispatch({ type: 'bookingReset' });
    navigate(STEP_PATHS.search);
  }

  return (
    <BookingPage step="confirmation" title="Your demo booking is confirmed" aside={<PriceSummary price={confirmation.price} fare={state.fare!} title="Amount (simulated)" />}>
      <div className="card confirmation-card">
        <p className="muted">Booking reference</p>
        <p className="reference" data-testid="booking-reference">
          {confirmation.reference}
        </p>
        <p className="muted small">
          Simulated reference for this demo only. No reservation exists and nothing was charged.
        </p>
      </div>

      <section className="card review-block" aria-labelledby="confirm-flights">
        <h2 id="confirm-flights" className="h3">
          Your trip
        </h2>
        {state.outbound && <FlightSummary flight={state.outbound} label="Outbound" />}
        {state.inbound && <FlightSummary flight={state.inbound} label="Return" />}
      </section>

      <p className="small">
        <Link to="/analytics">See the tracking events this booking created</Link>
      </p>

      <div className="step-actions">
        <button type="button" className="button button--primary" onClick={startNewBooking}>
          Start a new booking
        </button>
      </div>
    </BookingPage>
  );
}
