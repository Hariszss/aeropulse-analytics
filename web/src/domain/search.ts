import { findAirport } from './airports';
import { addDays, daysBetween, isValidIsoDate, type IsoDate } from './dates';

export type TripType = 'one-way' | 'return';
/** MVP: Economy only. Fare families (Light/Standard/Flex) are all Economy. */
export type CabinClass = 'economy';

export interface SearchCriteria {
  tripType: TripType;
  origin: string;
  destination: string;
  departureDate: IsoDate;
  /** Null for one-way trips. */
  returnDate: IsoDate | null;
  passengers: number;
  cabin: CabinClass;
}

export const MIN_PASSENGERS = 1;
export const MAX_PASSENGERS = 6;
/** Bookings open up to this many days ahead. */
export const BOOKING_HORIZON_DAYS = 330;

export type SearchField = 'origin' | 'destination' | 'departureDate' | 'returnDate' | 'passengers' | 'cabin';

/** Stable, PII-free codes. Stage 3 can report these in a validation-error event. */
export type SearchErrorCode =
  | 'origin_unknown'
  | 'destination_unknown'
  | 'same_airport'
  | 'departure_invalid'
  | 'departure_in_past'
  | 'departure_too_far'
  | 'return_required'
  | 'return_not_after_departure'
  | 'return_too_far'
  | 'passengers_out_of_range'
  | 'cabin_unsupported';

export interface SearchError {
  field: SearchField;
  code: SearchErrorCode;
  message: string;
}

export function defaultSearch(today: IsoDate): SearchCriteria {
  return {
    tripType: 'one-way',
    origin: 'AMS',
    destination: 'ATH',
    departureDate: addDays(today, 14),
    returnDate: null,
    passengers: 1,
    cabin: 'economy',
  };
}

/** Validates a search against business rules. `today` is injected so the function stays pure. */
export function validateSearch(c: SearchCriteria, today: IsoDate): SearchError[] {
  const errors: SearchError[] = [];
  const add = (field: SearchField, code: SearchErrorCode, message: string) => errors.push({ field, code, message });
  const lastBookable = addDays(today, BOOKING_HORIZON_DAYS);

  if (!findAirport(c.origin)) add('origin', 'origin_unknown', 'Choose a departure airport from the list.');
  if (!findAirport(c.destination)) add('destination', 'destination_unknown', 'Choose a destination airport from the list.');
  if (findAirport(c.origin) && c.origin === c.destination) {
    add('destination', 'same_airport', 'Destination must be different from the departure airport.');
  }

  const departureValid = isValidIsoDate(c.departureDate);
  if (!departureValid) {
    add('departureDate', 'departure_invalid', 'Enter a valid departure date.');
  } else if (daysBetween(today, c.departureDate) < 0) {
    add('departureDate', 'departure_in_past', 'Departure date cannot be in the past.');
  } else if (daysBetween(c.departureDate, lastBookable) < 0) {
    add('departureDate', 'departure_too_far', `Flights can be booked up to ${BOOKING_HORIZON_DAYS} days ahead.`);
  }

  if (c.tripType === 'return') {
    if (!c.returnDate || !isValidIsoDate(c.returnDate)) {
      add('returnDate', 'return_required', 'Enter a valid return date.');
    } else if (departureValid && daysBetween(c.departureDate, c.returnDate) < 1) {
      add('returnDate', 'return_not_after_departure', 'Return date must be at least one day after departure.');
    } else if (daysBetween(c.returnDate, lastBookable) < 0) {
      add('returnDate', 'return_too_far', `Flights can be booked up to ${BOOKING_HORIZON_DAYS} days ahead.`);
    }
  }

  if (!Number.isInteger(c.passengers) || c.passengers < MIN_PASSENGERS || c.passengers > MAX_PASSENGERS) {
    add('passengers', 'passengers_out_of_range', `Choose between ${MIN_PASSENGERS} and ${MAX_PASSENGERS} passengers.`);
  }

  if (c.cabin !== 'economy') add('cabin', 'cabin_unsupported', 'Only Economy is available in this demo.');

  return errors;
}
