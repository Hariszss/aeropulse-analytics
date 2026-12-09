import { useEffect, useRef, useState, type FormEvent } from 'react';
import { useNavigate } from 'react-router-dom';
import { AIRPORTS } from '../domain/airports';
import { STEP_PATHS } from '../domain/booking';
import { addDays, todayIso } from '../domain/dates';
import {
  BOOKING_HORIZON_DAYS,
  defaultSearch,
  MAX_PASSENGERS,
  MIN_PASSENGERS,
  validateSearch,
  type SearchCriteria,
  type SearchError,
  type SearchField,
  type TripType,
} from '../domain/search';
import { searchErrorEvent } from '../analytics/bookingEvents';
import { tracker, usePageView } from '../analytics/runtime';
import { useBooking } from '../state/BookingContext';

const passengerOptions = Array.from({ length: MAX_PASSENGERS - MIN_PASSENGERS + 1 }, (_, i) => MIN_PASSENGERS + i);

export function SearchPage() {
  const { state, dispatch } = useBooking();
  const navigate = useNavigate();
  const today = todayIso();
  const initial = state.search && !state.confirmation ? state.search : defaultSearch(today);

  const [tripType, setTripType] = useState<TripType>(initial.tripType);
  const [origin, setOrigin] = useState(initial.origin);
  const [destination, setDestination] = useState(initial.destination);
  const [departureDate, setDepartureDate] = useState(initial.departureDate);
  const [returnDate, setReturnDate] = useState(initial.returnDate ?? addDays(initial.departureDate, 7));
  const [passengers, setPassengers] = useState(initial.passengers);
  const [errors, setErrors] = useState<SearchError[]>([]);
  const summaryRef = useRef<HTMLDivElement>(null);

  usePageView('Book a flight');

  useEffect(() => {
    if (errors.length) summaryRef.current?.focus();
  }, [errors]);

  const errorFor = (field: SearchField) => errors.find((e) => e.field === field);

  function handleSubmit(event: FormEvent) {
    event.preventDefault();
    const criteria: SearchCriteria = {
      tripType,
      origin,
      destination,
      departureDate,
      returnDate: tripType === 'return' ? returnDate : null,
      passengers,
      cabin: 'economy',
    };
    const found = validateSearch(criteria, today);
    setErrors(found);
    if (found.length > 0) {
      tracker.track(searchErrorEvent(criteria, found));
      return;
    }
    dispatch({ type: 'searchSubmitted', search: criteria, searchId: crypto.randomUUID() });
    navigate(STEP_PATHS.outbound);
  }

  function swapAirports() {
    setOrigin(destination);
    setDestination(origin);
  }

  const fieldProps = (field: SearchField) => {
    const error = errorFor(field);
    return {
      'aria-invalid': error ? true : undefined,
      'aria-describedby': error ? `${field}-error` : undefined,
    } as const;
  };

  const fieldError = (field: SearchField) => {
    const error = errorFor(field);
    return error ? (
      <p className="field-error" id={`${field}-error`}>
        {error.message}
      </p>
    ) : null;
  };

  return (
    <>
      <section className="hero">
        <div className="container">
          <p className="hero__eyebrow">AeroPulse Air · Booking simulation</p>
          <h1 className="hero__title">Where would you like to fly?</h1>
          <p className="hero__text">
            Search simulated flights between ten European airports. A complete demo booking takes about a minute, and no
            personal or payment details are requested.
          </p>
        </div>
      </section>

      <div className="container search-wrap">
        <form className="card search-form" onSubmit={handleSubmit} noValidate aria-label="Flight search">
          {errors.length > 0 && (
            <div className="error-summary" role="alert" tabIndex={-1} ref={summaryRef}>
              <h2 className="h3">Please check your search</h2>
              <ul>
                {errors.map((e) => (
                  <li key={e.code}>
                    <a href={`#${e.field}`}>{e.message}</a>
                  </li>
                ))}
              </ul>
            </div>
          )}

          <fieldset className="trip-type">
            <legend className="visually-hidden">Trip type</legend>
            {(['one-way', 'return'] as const).map((t) => (
              <label key={t} className="segmented">
                <input type="radio" name="tripType" value={t} checked={tripType === t} onChange={() => setTripType(t)} />
                <span>{t === 'one-way' ? 'One way' : 'Return'}</span>
              </label>
            ))}
          </fieldset>

          <div className="search-grid">
            <div className="field field--route">
              <label htmlFor="origin">From</label>
              <select id="origin" value={origin} onChange={(e) => setOrigin(e.target.value)} {...fieldProps('origin')}>
                {AIRPORTS.map((a) => (
                  <option key={a.code} value={a.code}>
                    {a.city} ({a.code})
                  </option>
                ))}
              </select>
              {fieldError('origin')}
            </div>

            <button type="button" className="swap-button" onClick={swapAirports} aria-label="Swap departure and destination">
              <svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true">
                <path d="M7 7h11l-3-3M17 17H6l3 3" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
              </svg>
            </button>

            <div className="field field--route">
              <label htmlFor="destination">To</label>
              <select id="destination" value={destination} onChange={(e) => setDestination(e.target.value)} {...fieldProps('destination')}>
                {AIRPORTS.map((a) => (
                  <option key={a.code} value={a.code}>
                    {a.city} ({a.code})
                  </option>
                ))}
              </select>
              {fieldError('destination')}
            </div>

            <div className="field">
              <label htmlFor="departureDate">Departure</label>
              <input
                id="departureDate"
                type="date"
                value={departureDate}
                min={today}
                max={addDays(today, BOOKING_HORIZON_DAYS)}
                onChange={(e) => setDepartureDate(e.target.value)}
                {...fieldProps('departureDate')}
              />
              {fieldError('departureDate')}
            </div>

            {tripType === 'return' && (
              <div className="field">
                <label htmlFor="returnDate">Return</label>
                <input
                  id="returnDate"
                  type="date"
                  value={returnDate}
                  min={departureDate || today}
                  max={addDays(today, BOOKING_HORIZON_DAYS)}
                  onChange={(e) => setReturnDate(e.target.value)}
                  {...fieldProps('returnDate')}
                />
                {fieldError('returnDate')}
              </div>
            )}

            <div className="field">
              <label htmlFor="passengers">Passengers</label>
              <select id="passengers" value={passengers} onChange={(e) => setPassengers(Number(e.target.value))} {...fieldProps('passengers')}>
                {passengerOptions.map((n) => (
                  <option key={n} value={n}>
                    {n} {n === 1 ? 'adult' : 'adults'}
                  </option>
                ))}
              </select>
              {fieldError('passengers')}
            </div>

            <div className="field">
              <label htmlFor="cabin">Cabin class</label>
              <select id="cabin" value="economy" onChange={() => undefined} aria-describedby="cabin-hint">
                <option value="economy">Economy</option>
              </select>
              <p className="field-hint" id="cabin-hint">
                Economy only in this demo
              </p>
            </div>
          </div>

          <div className="search-form__actions">
            <button type="submit" className="button button--primary button--large">
              Search flights
            </button>
          </div>
        </form>

        <section className="how-it-works" aria-labelledby="how-title">
          <h2 id="how-title" className="h3">
            How this demo works
          </h2>
          <ol className="how-list">
            <li>
              <strong>Search and choose flights.</strong> Schedules and prices are generated locally and are the same every
              time for the same search.
            </li>
            <li>
              <strong>Pick a fare and extras.</strong> Compare Light, Standard and Flex, and add checked bags per passenger.
            </li>
            <li>
              <strong>Complete a demo booking.</strong> You get a simulated booking reference. Nothing is reserved or paid.
            </li>
          </ol>
        </section>
      </div>
    </>
  );
}
