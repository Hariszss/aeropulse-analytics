import { distanceKm, getAirport } from './airports';
import { dayOfWeek, utcToZoned, zonedToUtc, type IsoDate } from './dates';
import type { Cents } from './money';
import { hashString, mulberry32 } from './random';
import type { CabinClass } from './search';

/**
 * A simulated nonstop flight. Times are local to each airport. Instants are UTC milliseconds.
 * `baseFareCents` is the Economy Light fare for one passenger on this flight, before taxes.
 */
export interface FlightOption {
  id: string;
  flightNumber: string;
  origin: string;
  destination: string;
  departureDate: IsoDate;
  departureMinutes: number;
  arrivalDate: IsoDate;
  arrivalMinutes: number;
  departureUtc: number;
  arrivalUtc: number;
  durationMinutes: number;
  cabin: CabinClass;
  baseFareCents: Cents;
}

/** Candidate local departure times (minutes after midnight), 06:10 to 21:00. */
const DEPARTURE_SLOTS = [370, 455, 545, 650, 750, 855, 960, 1065, 1160, 1260] as const;
const CRUISE_KMH = 780;
const TAXI_AND_CLIMB_MIN = 35;
const MIN_FARE_CENTS = 1999;

/** Block time: fixed ground and climb allowance plus cruise time, rounded to 5 minutes. */
export function blockTimeMinutes(km: number): number {
  return Math.round((TAXI_AND_CLIMB_MIN + (km / CRUISE_KMH) * 60) / 5) * 5;
}

function isPeak(minutes: number): boolean {
  return (minutes >= 420 && minutes <= 570) || (minutes >= 1020 && minutes <= 1200);
}

/** Rounds to a "psychological" price ending in .99 (e.g. 128.99). */
function roundPrice(cents: number): Cents {
  return Math.max(MIN_FARE_CENTS, Math.round(cents / 100) * 100 - 1);
}

/**
 * Generates the flights for one route and date. Deterministic: the same inputs always give the
 * same flights and prices, independent of the current date or the number of passengers.
 * Results are sorted by departure time.
 */
export function generateFlights(origin: string, destination: string, date: IsoDate, cabin: CabinClass = 'economy'): FlightOption[] {
  const from = getAirport(origin);
  const to = getAirport(destination);
  if (from.code === to.code) throw new Error('Origin and destination must differ');

  const rng = mulberry32(hashString(`${origin}|${destination}|${date}|${cabin}`));
  const km = distanceKm(from, to);
  const duration = blockTimeMinutes(km);
  const count = 4 + Math.floor(rng() * 3); // 4–6 flights

  // Seeded Fisher–Yates shuffle, then take `count` slots.
  const slotIndexes: number[] = DEPARTURE_SLOTS.map((_, i) => i);
  for (let i = slotIndexes.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [slotIndexes[i], slotIndexes[j]] = [slotIndexes[j]!, slotIndexes[i]!];
  }
  const chosen = slotIndexes.slice(0, count).sort((a, b) => a - b);

  const dow = dayOfWeek(date);
  const dayFactor = dow === 5 || dow === 0 ? 1.1 : dow === 2 || dow === 3 ? 0.92 : 1;
  const distanceCents = 2900 + km * 5.5;
  // Flight numbers depend on route and slot only, like a timetable that repeats daily:
  // AP + 3-digit route block + slot digit, so numbers are unique within a route.
  const routeBlock = 100 + (hashString(`${origin}>${destination}`) % 800);

  return chosen.map((slotIndex) => {
    const departureMinutes = DEPARTURE_SLOTS[slotIndex]! + Math.floor(rng() * 4) * 5;
    const timeFactor = isPeak(departureMinutes) ? 1.15 : departureMinutes < 420 || departureMinutes > 1200 ? 0.9 : 1;
    const noise = 0.85 + rng() * 0.4;
    const flightNumber = `AP${routeBlock * 10 + slotIndex}`;

    const departureUtc = zonedToUtc(date, departureMinutes, from.timeZone);
    const arrivalUtc = departureUtc + duration * 60_000;
    const arrival = utcToZoned(arrivalUtc, to.timeZone);

    return {
      id: `${flightNumber}-${date}`,
      flightNumber,
      origin,
      destination,
      departureDate: date,
      departureMinutes,
      arrivalDate: arrival.date,
      arrivalMinutes: arrival.minutes,
      departureUtc,
      arrivalUtc,
      durationMinutes: duration,
      cabin,
      baseFareCents: roundPrice(distanceCents * dayFactor * timeFactor * noise),
    };
  });
}

/** Minimum time between booking and departure. */
export const MIN_BOOKING_LEAD_MINUTES = 120;

export function isBookable(flight: FlightOption, nowUtc: number): boolean {
  return flight.departureUtc - nowUtc >= MIN_BOOKING_LEAD_MINUTES * 60_000;
}
