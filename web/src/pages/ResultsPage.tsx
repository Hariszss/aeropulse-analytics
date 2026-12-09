import { useEffect, useMemo, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { resultsEvent } from '../analytics/bookingEvents';
import { tracker } from '../analytics/runtime';
import { FlightTimes } from '../components/FlightInfo';
import { BookingPage } from '../components/BookingPage';
import { getAirport } from '../domain/airports';
import { STEP_PATHS } from '../domain/booking';
import { formatDate } from '../domain/dates';
import { generateFlights, isBookable, type FlightOption } from '../domain/flights';
import { formatEur } from '../domain/money';
import { TAXES_PER_PASSENGER_SEGMENT_CENTS } from '../domain/pricing';
import { useBooking } from '../state/BookingContext';

type Leg = 'outbound' | 'inbound';
type SortKey = 'departure' | 'price';

/** Short simulated search delay so the loading state is real and visible. */
const SEARCH_DELAY_MS = 450;

export function ResultsPage({ leg }: { leg: Leg }) {
  const { state, dispatch } = useBooking();
  const navigate = useNavigate();
  const location = useLocation();
  const search = state.search!; // guaranteed by StepGuard
  const [sort, setSort] = useState<SortKey>('departure');
  const [loading, setLoading] = useState(true);

  const origin = leg === 'outbound' ? search.origin : search.destination;
  const destination = leg === 'outbound' ? search.destination : search.origin;
  const date = leg === 'outbound' ? search.departureDate : search.returnDate!;
  const selectedId = (leg === 'outbound' ? state.outbound : state.inbound)?.id;

  useEffect(() => {
    setLoading(true);
    const timer = window.setTimeout(() => setLoading(false), SEARCH_DELAY_MS);
    return () => window.clearTimeout(timer);
  }, [state.searchId, leg]);

  const flights = useMemo(() => {
    const now = Date.now();
    const list = generateFlights(origin, destination, date, search.cabin).filter((f) => isBookable(f, now));
    return sort === 'price' ? [...list].sort((a, b) => a.baseFareCents - b.baseFareCents || a.departureUtc - b.departureUtc) : list;
  }, [origin, destination, date, search.cabin, sort]);

  // One view_item_list per results page view, once loading finishes. The history key dedupes it,
  // so re-sorting (which re-runs this effect) is not counted as a new view.
  useEffect(() => {
    if (!loading) tracker.track(resultsEvent(state, leg, flights, `${location.key}:${leg}`));
  }, [loading, state, leg, flights, location.key]);

  function selectFlight(flight: FlightOption, listIndex: number) {
    if (leg === 'outbound') {
      dispatch({ type: 'outboundSelected', flight, listIndex });
      navigate(search.tripType === 'return' ? STEP_PATHS.inbound : STEP_PATHS.fare);
    } else {
      dispatch({ type: 'inboundSelected', flight, listIndex });
      navigate(STEP_PATHS.fare);
    }
  }

  const from = getAirport(origin);
  const to = getAirport(destination);
  const title = leg === 'outbound' ? 'Choose your outbound flight' : 'Choose your return flight';

  return (
    <BookingPage
      step="flights"
      title={title}
      intro={
        <p>
          <strong>
            {from.city} ({from.code}) → {to.city} ({to.code})
          </strong>{' '}
          · {formatDate(date)} · {search.passengers} {search.passengers === 1 ? 'passenger' : 'passengers'} · Economy ·{' '}
          <Link to={STEP_PATHS.search}>Change search</Link>
        </p>
      }
    >
      {search.tripType === 'return' && (
        <p className="leg-indicator">
          <span className={leg === 'outbound' ? 'leg-indicator__current' : undefined}>1. Outbound</span>
          <span aria-hidden="true"> · </span>
          <span className={leg === 'inbound' ? 'leg-indicator__current' : undefined}>2. Return</span>
        </p>
      )}

      <div className="results-toolbar">
        <p className="muted small" aria-live="polite">
          {loading ? 'Searching flights…' : `${flights.length} ${flights.length === 1 ? 'flight' : 'flights'} found. Times are local to each airport.`}
        </p>
        <label className="sort-control">
          Sort by
          <select value={sort} onChange={(e) => setSort(e.target.value as SortKey)} disabled={loading}>
            <option value="departure">Departure time</option>
            <option value="price">Lowest price</option>
          </select>
        </label>
      </div>

      {loading ? (
        <ul className="flight-list" aria-hidden="true">
          {[0, 1, 2].map((i) => (
            <li key={i} className="card flight-card skeleton" />
          ))}
        </ul>
      ) : flights.length === 0 ? (
        <div className="card empty-state">
          <h2 className="h3">No flights available</h2>
          <p>All flights on this date have departed or leave within two hours. Please choose a later date.</p>
          <Link className="button button--secondary" to={STEP_PATHS.search}>
            Change search
          </Link>
        </div>
      ) : (
        <ul className="flight-list" data-testid="flight-list">
          {flights.map((flight, i) => {
            const selected = flight.id === selectedId;
            const fromPrice = flight.baseFareCents + TAXES_PER_PASSENGER_SEGMENT_CENTS;
            return (
              <li key={flight.id} className={`card flight-card${selected ? ' flight-card--selected' : ''}`} data-testid="flight-card">
                <div className="flight-card__info">
                  <p className="flight-card__meta muted small">
                    {flight.flightNumber} · Nonstop · Economy
                    {selected && <span className="badge badge--accent">Selected</span>}
                  </p>
                  <FlightTimes flight={flight} />
                </div>
                <div className="flight-card__price">
                  <span className="muted small">From</span>
                  <span className="price" data-testid="flight-price">
                    {formatEur(fromPrice)}
                  </span>
                  <span className="muted small">per passenger, incl. taxes</span>
                  <button
                    type="button"
                    className="button button--primary"
                    onClick={() => selectFlight(flight, i + 1)}
                    aria-label={`Select flight ${flight.flightNumber}, from ${formatEur(fromPrice)}`}
                  >
                    Select
                  </button>
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </BookingPage>
  );
}
