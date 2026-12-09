import { isFareFamily, type FareFamily } from './fares';
import type { FlightOption } from './flights';
import { calculatePrice, isValidBagCount, type PriceBreakdown } from './pricing';
import type { SearchCriteria } from './search';

export interface Confirmation {
  reference: string;
  confirmedAt: string;
  /** Snapshot of the price at confirmation; never recalculated afterwards. */
  price: PriceBreakdown;
}

export interface BookingState {
  version: 1;
  search: SearchCriteria | null;
  /** New for every submitted search. Lets later stages tie events to one search. */
  searchId: string | null;
  outbound: FlightOption | null;
  inbound: FlightOption | null;
  fare: FareFamily | null;
  /** Extra checked bags per passenger (absolute counts, not increments). */
  extraBags: number[];
  confirmation: Confirmation | null;
}

export type BookingAction =
  | { type: 'searchSubmitted'; search: SearchCriteria; searchId: string }
  | { type: 'outboundSelected'; flight: FlightOption; listIndex?: number }
  | { type: 'inboundSelected'; flight: FlightOption; listIndex?: number }
  | { type: 'fareSelected'; fare: FareFamily }
  | { type: 'extraBagsSet'; passengerIndex: number; count: number }
  | { type: 'bookingConfirmed'; reference: string; confirmedAt: string }
  | { type: 'bookingReset' };

export const initialBookingState: BookingState = {
  version: 1,
  search: null,
  searchId: null,
  outbound: null,
  inbound: null,
  fare: null,
  extraBags: [],
  confirmation: null,
};

export function selectedFlights(s: BookingState): FlightOption[] {
  return [s.outbound, s.inbound].filter((f): f is FlightOption => f !== null);
}

export function flightsComplete(s: BookingState): boolean {
  if (!s.search || !s.outbound) return false;
  return s.search.tripType === 'one-way' || s.inbound !== null;
}

export function readyForCheckout(s: BookingState): boolean {
  return flightsComplete(s) && s.fare !== null;
}

/** Current price, or null while the booking is incomplete. Derived, never stored (except at confirmation). */
export function currentPrice(s: BookingState): PriceBreakdown | null {
  if (!readyForCheckout(s) || !s.search) return null;
  return calculatePrice({ flights: selectedFlights(s), fare: s.fare!, passengers: s.search.passengers, extraBags: s.extraBags });
}

function matchesLeg(flight: FlightOption, search: SearchCriteria, leg: 'outbound' | 'inbound'): boolean {
  if (leg === 'outbound') {
    return flight.origin === search.origin && flight.destination === search.destination && flight.departureDate === search.departureDate;
  }
  return (
    search.tripType === 'return' &&
    flight.origin === search.destination &&
    flight.destination === search.origin &&
    flight.departureDate === search.returnDate
  );
}

/**
 * Pure reducer. Invalid or out-of-order actions are ignored (state returned unchanged).
 * After confirmation the booking is locked: only a new search or a reset starts a new booking,
 * so repeated confirm clicks cannot create a second booking.
 */
export function bookingReducer(state: BookingState, action: BookingAction): BookingState {
  if (action.type === 'bookingReset') return initialBookingState;
  if (action.type === 'searchSubmitted') {
    return {
      ...initialBookingState,
      search: action.search,
      searchId: action.searchId,
      extraBags: Array.from({ length: action.search.passengers }, () => 0),
    };
  }
  if (state.confirmation || !state.search) return state;

  switch (action.type) {
    case 'outboundSelected':
      if (!matchesLeg(action.flight, state.search, 'outbound')) return state;
      return { ...state, outbound: action.flight };

    case 'inboundSelected':
      if (!state.outbound || !matchesLeg(action.flight, state.search, 'inbound')) return state;
      return { ...state, inbound: action.flight };

    case 'fareSelected':
      if (!flightsComplete(state) || !isFareFamily(action.fare)) return state;
      return { ...state, fare: action.fare };

    case 'extraBagsSet': {
      const { passengerIndex, count } = action;
      if (!readyForCheckout(state) || !isValidBagCount(count)) return state;
      if (!Number.isInteger(passengerIndex) || passengerIndex < 0 || passengerIndex >= state.extraBags.length) return state;
      const extraBags = state.extraBags.map((b, i) => (i === passengerIndex ? count : b));
      return { ...state, extraBags };
    }

    case 'bookingConfirmed': {
      const price = currentPrice(state);
      if (!price) return state;
      return { ...state, confirmation: { reference: action.reference, confirmedAt: action.confirmedAt, price } };
    }
  }
}

// --- Journey steps and route guards ---

export type StepId = 'search' | 'outbound' | 'inbound' | 'fare' | 'extras' | 'checkout' | 'confirmation';

export const STEP_PATHS: Record<StepId, string> = {
  search: '/',
  outbound: '/book/flights/outbound',
  inbound: '/book/flights/return',
  fare: '/book/fare',
  extras: '/book/extras',
  checkout: '/book/checkout',
  confirmation: '/book/confirmation',
};

/**
 * Returns the step the visitor should be on instead of `requested`, or null if `requested` is allowed.
 * Prevents deep links into later steps with an incomplete booking, and returns confirmed
 * bookings to their confirmation page.
 */
export function redirectFor(s: BookingState, requested: StepId): StepId | null {
  if (requested === 'search') return null;
  if (s.confirmation) return requested === 'confirmation' ? null : 'confirmation';
  if (requested === 'confirmation') return readyForCheckout(s) ? 'checkout' : redirectFor(s, 'checkout') ?? 'checkout';
  if (!s.search) return 'search';
  if (requested === 'outbound') return null;
  if (!s.outbound) return 'outbound';
  if (requested === 'inbound') return s.search.tripType === 'return' ? null : 'fare';
  if (!flightsComplete(s)) return 'inbound';
  if (requested === 'fare') return null;
  if (!s.fare) return 'fare';
  return null; // extras and checkout
}
