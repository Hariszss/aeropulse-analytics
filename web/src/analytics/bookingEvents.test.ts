import { describe, expect, it } from 'vitest';
import { bookingReducer, currentPrice, initialBookingState, type BookingAction, type BookingState } from '../domain/booking';
import { FARES } from '../domain/fares';
import { generateFlights } from '../domain/flights';
import type { SearchCriteria } from '../domain/search';
import { checkoutEvent, deriveBookingEvents, type TrackRequest } from './bookingEvents';
import { validateEventBody } from './validate';

const SEARCH_ID = '5e000000-0000-4000-8000-000000000001';
const NOW = new Date('2027-01-06T09:00:00');
const ONE_WAY: SearchCriteria = {
  tripType: 'one-way',
  origin: 'AMS',
  destination: 'ATH',
  departureDate: '2027-01-20',
  returnDate: null,
  passengers: 1,
  cabin: 'economy',
};
const RETURN: SearchCriteria = { ...ONE_WAY, tripType: 'return', returnDate: '2027-01-27', passengers: 2 };
const outbound = generateFlights('AMS', 'ATH', '2027-01-20')[0]!;
const inbound = generateFlights('ATH', 'AMS', '2027-01-27')[1]!;

/** Runs actions through the real reducer and collects the events each transition produces. */
function play(actions: BookingAction[], start: BookingState = initialBookingState) {
  let state = start;
  const events: TrackRequest[] = [];
  for (const action of actions) {
    const next = bookingReducer(state, action);
    events.push(...deriveBookingEvents(state, next, action, NOW));
    state = next;
  }
  return { state, events };
}

const expectValid = (events: TrackRequest[]) => events.forEach((e) => expect(validateEventBody(e.name, e.params, e.ecommerce), e.name).toEqual([]));

const returnJourney: BookingAction[] = [
  { type: 'searchSubmitted', search: RETURN, searchId: SEARCH_ID },
  { type: 'outboundSelected', flight: outbound, listIndex: 1 },
  { type: 'inboundSelected', flight: inbound, listIndex: 2 },
  { type: 'fareSelected', fare: 'standard' },
  { type: 'extraBagsSet', passengerIndex: 0, count: 1 },
  { type: 'extraBagsSet', passengerIndex: 1, count: 2 },
  { type: 'extraBagsSet', passengerIndex: 1, count: 0 },
];

describe('booking events', () => {
  it('one-way journey: search → select_item → select_fare → purchase, all valid', () => {
    const { events } = play([
      { type: 'searchSubmitted', search: ONE_WAY, searchId: SEARCH_ID },
      { type: 'outboundSelected', flight: outbound, listIndex: 3 },
      { type: 'fareSelected', fare: 'light' },
      { type: 'bookingConfirmed', reference: 'S5HGF6', confirmedAt: NOW.toISOString() },
    ]);
    expect(events.map((e) => e.name)).toEqual(['search', 'select_item', 'select_fare', 'purchase']);
    expectValid(events);
    expect(events[0]!.params).toMatchObject({ trip_type: 'one_way', search_term: 'AMS-ATH', days_to_departure: 14 });
    expect(events[0]!.params).not.toHaveProperty('return_date');
    expect((events[1]!.ecommerce!.items as { index: number }[])[0]!.index).toBe(3);
  });

  it('return journey with bags added and removed: correct events, quantities and values', () => {
    const { state, events } = play([...returnJourney, { type: 'bookingConfirmed', reference: 'S5HGF6', confirmedAt: NOW.toISOString() }]);
    expect(events.map((e) => e.name)).toEqual(['search', 'select_item', 'select_item', 'select_fare', 'add_to_cart', 'add_to_cart', 'remove_from_cart', 'purchase']);
    expectValid(events);

    const [add1, add2, remove] = events.slice(4, 7);
    expect(add1!.ecommerce).toMatchObject({ value: 64, items: [{ price: 64, quantity: 1 }] }); // €32 × 2 segments
    expect(add2!.ecommerce).toMatchObject({ value: 128, items: [{ quantity: 2 }] });
    expect(remove!.ecommerce).toMatchObject({ value: 128, items: [{ quantity: 2 }] });

    const purchase = events.at(-1)!;
    const price = state.confirmation!.price;
    expect(purchase.ecommerce).toMatchObject({ transaction_id: 'S5HGF6', currency: 'EUR', value: price.totalCents / 100, tax: price.taxesCents / 100 });
    expect(purchase.params).toMatchObject({ trip_type: 'return', passengers: 2, fare_family: 'standard', extra_bags: 1, is_simulated: true });
    expect((purchase.ecommerce!.items as { quantity: number }[]).map((i) => i.quantity)).toEqual([2, 2, 1]);
  });

  it('a second confirmation produces no second purchase', () => {
    const confirmed = play([...returnJourney, { type: 'bookingConfirmed', reference: 'S5HGF6', confirmedAt: NOW.toISOString() }]).state;
    const again = play([{ type: 'bookingConfirmed', reference: 'ZZZZZZ', confirmedAt: NOW.toISOString() }], confirmed);
    expect(again.events).toEqual([]);
    expect(again.state).toBe(confirmed);
  });

  it('repeating a choice is not a new event; changing it is', () => {
    const { state } = play(returnJourney);
    expect(play([{ type: 'outboundSelected', flight: outbound }], state).events).toEqual([]);
    expect(play([{ type: 'fareSelected', fare: 'standard' }], state).events).toEqual([]);
    expect(play([{ type: 'extraBagsSet', passengerIndex: 0, count: 1 }], state).events).toEqual([]);

    const changed = play([{ type: 'fareSelected', fare: 'flex' }], state).events;
    expect(changed).toHaveLength(1);
    expect(changed[0]!.params).toMatchObject({ fare_family: 'flex', previous_fare_family: 'standard' });
  });

  it('checkout and purchase values always equal the booking total (every fare, 1–6 passengers, with bags)', () => {
    for (const search of [ONE_WAY, RETURN]) {
      for (const fare of FARES) {
        for (let passengers = 1; passengers <= 6; passengers++) {
          const s = { ...search, passengers };
          const actions: BookingAction[] = [
            { type: 'searchSubmitted', search: s, searchId: SEARCH_ID },
            { type: 'outboundSelected', flight: outbound },
            ...(s.tripType === 'return' ? [{ type: 'inboundSelected', flight: inbound } as const] : []),
            { type: 'fareSelected', fare: fare.id },
            { type: 'extraBagsSet', passengerIndex: passengers - 1, count: passengers % 3 },
          ];
          const { state } = play(actions);
          const price = currentPrice(state)!;
          const checkout = checkoutEvent(state, price, 'k');
          expect(validateEventBody(checkout.name, checkout.params, checkout.ecommerce)).toEqual([]);
          expect(checkout.ecommerce!.value).toBe(price.totalCents / 100);

          const { events } = play([{ type: 'bookingConfirmed', reference: 'S5HGF6', confirmedAt: NOW.toISOString() }], state);
          expect(events[0]!.ecommerce!.value).toBe(price.totalCents / 100);
          expectValid(events);
        }
      }
    }
  });
});
