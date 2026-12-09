import { getAirport } from '../domain/airports';
import { daysBetween, formatClock, formatDate, formatDuration } from '../domain/dates';
import type { FlightOption } from '../domain/flights';

/** Departure → arrival timeline used on results, checkout and confirmation. */
export function FlightTimes({ flight }: { flight: FlightOption }) {
  const from = getAirport(flight.origin);
  const to = getAirport(flight.destination);
  const dayShift = daysBetween(flight.departureDate, flight.arrivalDate);
  return (
    <div className="flight-times">
      <div className="flight-times__point">
        <span className="flight-times__clock">{formatClock(flight.departureMinutes)}</span>
        <span className="flight-times__airport">
          {from.code} <span className="muted">{from.city}</span>
        </span>
      </div>
      <div className="flight-times__line" aria-hidden="true">
        <span>{formatDuration(flight.durationMinutes)}</span>
      </div>
      <div className="flight-times__point flight-times__point--end">
        <span className="flight-times__clock">
          {formatClock(flight.arrivalMinutes)}
          {dayShift > 0 && (
            <sup className="flight-times__shift" title="Arrives the next day">
              +{dayShift}
            </sup>
          )}
        </span>
        <span className="flight-times__airport">
          {to.code} <span className="muted">{to.city}</span>
        </span>
      </div>
      <span className="visually-hidden">
        Departs {from.city} at {formatClock(flight.departureMinutes)}, arrives {to.city} at{' '}
        {formatClock(flight.arrivalMinutes)}
        {dayShift > 0 ? ' the next day' : ''}, duration {formatDuration(flight.durationMinutes)}.
      </span>
    </div>
  );
}

export function FlightSummary({ flight, label }: { flight: FlightOption; label: string }) {
  return (
    <div className="flight-summary">
      <div className="flight-summary__head">
        <span className="badge">{label}</span>
        <span className="muted">
          {formatDate(flight.departureDate)} · {flight.flightNumber} · Economy · Nonstop
        </span>
      </div>
      <FlightTimes flight={flight} />
    </div>
  );
}
