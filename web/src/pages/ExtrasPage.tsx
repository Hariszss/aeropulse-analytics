import { useNavigate } from 'react-router-dom';
import { BookingPage } from '../components/BookingPage';
import { PriceSummary, TotalBar } from '../components/PriceSummary';
import { STEP_PATHS } from '../domain/booking';
import { getFare } from '../domain/fares';
import { formatEur } from '../domain/money';
import { EXTRA_BAG_PER_SEGMENT_CENTS, MAX_EXTRA_BAGS_PER_PASSENGER } from '../domain/pricing';
import { useBooking } from '../state/BookingContext';

export function ExtrasPage() {
  const { state, dispatch, price } = useBooking();
  const navigate = useNavigate();
  const fare = getFare(state.fare!);
  const segments = price!.segments;
  const segmentText = segments === 1 ? 'the flight' : `both flights (${segments} segments)`;

  function setBags(passengerIndex: number, count: number) {
    // Stage 3 interaction point: baggage selection changed (absolute count, so re-selecting never double-charges).
    dispatch({ type: 'extraBagsSet', passengerIndex, count });
  }

  return (
    <BookingPage
      step="extras"
      title="Add checked baggage"
      intro={
        <p>
          Optional. Extra bags are added per passenger and apply to {segmentText}. Each extra bag (up to 23 kg) costs{' '}
          {formatEur(EXTRA_BAG_PER_SEGMENT_CENTS)} per flight.
        </p>
      }
      aside={<PriceSummary price={price!} fare={state.fare!} />}
    >
      <ul className="passenger-list">
        {state.extraBags.map((count, i) => {
          const label = `Passenger ${i + 1}`;
          return (
            <li key={i} className="card passenger-row" data-testid={`bags-passenger-${i + 1}`}>
              <div>
                <h2 className="h3">{label}</h2>
                <p className="muted small">
                  Included with {fare.name}:{' '}
                  {fare.includedCheckedBags === 0 ? 'no checked bag' : `${fare.includedCheckedBags} checked bag`}
                </p>
              </div>
              <div className="stepper" role="group" aria-label={`Extra checked bags for ${label}`}>
                <button
                  type="button"
                  className="stepper__button"
                  onClick={() => setBags(i, count - 1)}
                  disabled={count <= 0}
                  aria-label={`Remove a bag for ${label}`}
                >
                  −
                </button>
                <output className="stepper__value" aria-live="polite" aria-label={`${count} extra bags for ${label}`}>
                  {count}
                </output>
                <button
                  type="button"
                  className="stepper__button"
                  onClick={() => setBags(i, count + 1)}
                  disabled={count >= MAX_EXTRA_BAGS_PER_PASSENGER}
                  aria-label={`Add a bag for ${label}`}
                >
                  +
                </button>
              </div>
            </li>
          );
        })}
      </ul>
      <p className="muted small">Maximum {MAX_EXTRA_BAGS_PER_PASSENGER} extra bags per passenger.</p>
      <TotalBar price={price!} />
      <div className="step-actions">
        <button type="button" className="button button--ghost" onClick={() => navigate(STEP_PATHS.fare)}>
          Back to fares
        </button>
        {/* Stage 3 interaction point: checkout started. */}
        <button type="button" className="button button--primary" onClick={() => navigate(STEP_PATHS.checkout)}>
          Continue to checkout
        </button>
      </div>
    </BookingPage>
  );
}
