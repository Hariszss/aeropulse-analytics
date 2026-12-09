import { selectedFlights, type BookingAction, type BookingState } from '../domain/booking';
import { daysBetween, todayIso } from '../domain/dates';
import type { FlightOption } from '../domain/flights';
import type { Cents } from '../domain/money';
import {
  EXTRA_BAG_PER_SEGMENT_CENTS,
  farePerPassenger,
  TAXES_PER_PASSENGER_SEGMENT_CENTS,
  type PriceBreakdown,
} from '../domain/pricing';
import type { SearchCriteria, SearchError } from '../domain/search';
import type { EventName } from './plan';

/** What the app asks the tracker to record. The tracker adds IDs, timestamps and consent handling. */
export interface TrackRequest {
  name: EventName;
  /** Plain-language cause, shown in the event inspector. */
  trigger: string;
  params: Record<string, unknown>;
  ecommerce?: Record<string, unknown>;
  /** Suppresses an identical consecutive event (e.g. React re-running an effect for the same page view). */
  dedupeKey?: string;
}

type Leg = 'outbound' | 'inbound';
type Item = Record<string, unknown>;

const BRAND = 'AeroPulse Air';
const LIST = {
  outbound: { item_list_id: 'flights_outbound', item_list_name: 'Outbound flights' },
  inbound: { item_list_id: 'flights_inbound', item_list_name: 'Return flights' },
} as const;

/** The only place cents become EUR decimals. */
export const toEur = (c: Cents): number => c / 100;

export const tripTypeParam = (s: SearchCriteria) => (s.tripType === 'return' ? 'return' : 'one_way');

function flightBase(f: FlightOption, leg: Leg): Item {
  return { item_id: f.id, item_name: `${f.origin}-${f.destination}`, item_brand: BRAND, item_category: 'flight', item_category2: leg };
}

/** List price shown in results: lowest fare (Light) per passenger, taxes included. */
export function listItem(f: FlightOption, leg: Leg, index: number): Item {
  return { ...flightBase(f, leg), price: toEur(f.baseFareCents + TAXES_PER_PASSENGER_SEGMENT_CENTS), index };
}

/**
 * The booking as GA4 items. Flight item = one passenger on one segment (fare + surcharge + taxes),
 * quantity = passengers. Baggage item = one extra bag on every segment, quantity = total bags.
 * Sum of price × quantity equals the booking total, so value is never double counted.
 */
export function cartItems(state: BookingState, price: PriceBreakdown): Item[] {
  const legs: [FlightOption | null, Leg][] = [
    [state.outbound, 'outbound'],
    [state.inbound, 'inbound'],
  ];
  const items: Item[] = legs
    .filter((l): l is [FlightOption, Leg] => l[0] !== null)
    .map(([f, leg]) => ({
      ...flightBase(f, leg),
      item_variant: state.fare,
      price: toEur(farePerPassenger([f], state.fare!) + TAXES_PER_PASSENGER_SEGMENT_CENTS),
      quantity: price.passengers,
    }));
  if (price.extraBagCount > 0) items.push(bagItem(price.segments, price.extraBagCount));
  return items;
}

function bagItem(segments: number, quantity: number): Item {
  return {
    item_id: 'extra_bag_23kg',
    item_name: 'Extra checked bag (23 kg)',
    item_brand: BRAND,
    item_category: 'ancillary',
    item_category2: 'baggage',
    price: toEur(EXTRA_BAG_PER_SEGMENT_CENTS * segments),
    quantity,
  };
}

function bookingParams(state: BookingState, price: PriceBreakdown) {
  return {
    search_id: state.searchId,
    trip_type: tripTypeParam(state.search!),
    passengers: price.passengers,
    fare_family: state.fare,
    extra_bags: price.extraBagCount,
  };
}

// --- Events raised by pages (views and form errors) ---

export function searchErrorEvent(search: SearchCriteria, errors: readonly SearchError[]): TrackRequest {
  return {
    name: 'search_validation_error',
    trigger: 'Search form submitted with invalid input',
    params: { error_codes: errors.map((e) => e.code).join(','), error_count: errors.length, trip_type: tripTypeParam(search) },
  };
}

export function resultsEvent(state: BookingState, leg: Leg, flights: readonly FlightOption[], dedupeKey: string): TrackRequest {
  return {
    name: 'view_item_list',
    trigger: `${leg === 'outbound' ? 'Outbound' : 'Return'} flight results displayed`,
    dedupeKey,
    params: { search_id: state.searchId, leg, results_count: flights.length },
    ecommerce: { ...LIST[leg], currency: 'EUR', items: flights.map((f, i) => listItem(f, leg, i + 1)) },
  };
}

export function checkoutEvent(state: BookingState, price: PriceBreakdown, dedupeKey: string): TrackRequest {
  return {
    name: 'begin_checkout',
    trigger: 'Checkout (review) page displayed',
    dedupeKey,
    params: bookingParams(state, price),
    ecommerce: { currency: 'EUR', value: toEur(price.totalCents), items: cartItems(state, price) },
  };
}

// --- Events derived from booking state changes ---

/**
 * Compares the booking before and after an action and returns the business events it caused.
 * Working from state changes (not clicks or renders) means an ignored action, such as a second
 * "Complete demo booking" click, produces no event, and revisiting a page produces none either.
 */
export function deriveBookingEvents(prev: BookingState, next: BookingState, action: BookingAction, now: Date = new Date()): TrackRequest[] {
  if (prev === next) return [];

  switch (action.type) {
    case 'searchSubmitted': {
      const s = next.search!;
      const params: Record<string, unknown> = {
        search_id: next.searchId,
        search_term: `${s.origin}-${s.destination}`,
        trip_type: tripTypeParam(s),
        origin: s.origin,
        destination: s.destination,
        departure_date: s.departureDate,
        passengers: s.passengers,
        cabin_class: s.cabin,
        days_to_departure: Math.max(0, daysBetween(todayIso(now), s.departureDate)),
      };
      if (s.returnDate) params.return_date = s.returnDate;
      return [{ name: 'search', trigger: 'Valid flight search submitted', params }];
    }

    case 'outboundSelected':
    case 'inboundSelected': {
      const leg: Leg = action.type === 'outboundSelected' ? 'outbound' : 'inbound';
      const before = leg === 'outbound' ? prev.outbound : prev.inbound;
      const after = leg === 'outbound' ? next.outbound : next.inbound;
      if (!after || before?.id === after.id) return [];
      return [
        {
          name: 'select_item',
          trigger: `${leg === 'outbound' ? 'Outbound' : 'Return'} flight selected`,
          params: { search_id: next.searchId, leg },
          ecommerce: { ...LIST[leg], currency: 'EUR', items: [listItem(after, leg, action.listIndex ?? 1)] },
        },
      ];
    }

    case 'fareSelected': {
      if (!next.fare || prev.fare === next.fare) return [];
      const flights = selectedFlights(next);
      return [
        {
          name: 'select_fare',
          trigger: 'Fare family chosen',
          params: {
            search_id: next.searchId,
            fare_family: next.fare,
            previous_fare_family: prev.fare ?? 'none',
            price_per_passenger: toEur(farePerPassenger(flights, next.fare) + TAXES_PER_PASSENGER_SEGMENT_CENTS * flights.length),
            passengers: next.search!.passengers,
            currency: 'EUR',
          },
        },
      ];
    }

    case 'extraBagsSet': {
      const i = action.passengerIndex;
      const delta = (next.extraBags[i] ?? 0) - (prev.extraBags[i] ?? 0);
      if (delta === 0) return [];
      const segments = selectedFlights(next).length;
      const item = bagItem(segments, Math.abs(delta));
      return [
        {
          name: delta > 0 ? 'add_to_cart' : 'remove_from_cart',
          trigger: `Extra bag ${delta > 0 ? 'added for' : 'removed from'} passenger ${i + 1}`,
          params: { search_id: next.searchId, passenger_number: i + 1, bag_count: next.extraBags[i] },
          ecommerce: { currency: 'EUR', value: toEur(EXTRA_BAG_PER_SEGMENT_CENTS * segments * Math.abs(delta)), items: [item] },
        },
      ];
    }

    case 'bookingConfirmed': {
      // Only the transition from unconfirmed to confirmed is a purchase.
      if (prev.confirmation || !next.confirmation) return [];
      const { reference, price } = next.confirmation;
      return [
        {
          name: 'purchase',
          trigger: "'Complete demo booking' confirmed the booking",
          params: { ...bookingParams(next, price), is_simulated: true },
          ecommerce: {
            transaction_id: reference,
            currency: 'EUR',
            value: toEur(price.totalCents),
            tax: toEur(price.taxesCents),
            items: cartItems(next, price),
          },
        },
      ];
    }

    case 'bookingReset':
      return [];
  }
}
