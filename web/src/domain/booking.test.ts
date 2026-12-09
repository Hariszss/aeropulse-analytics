import { describe, expect, it } from 'vitest';
import { bookingReducer, currentPrice, initialBookingState, redirectFor, type BookingAction, type BookingState } from './booking';
import { generateFlights } from './flights';
import { EXTRA_BAG_PER_SEGMENT_CENTS } from './pricing';
import type { SearchCriteria } from './search';

const ONE_WAY: SearchCriteria = {
  tripType: 'one-way',
  origin: 'AMS',
  destination: 'ATH',
  departureDate: '2027-01-20',
  returnDate: null,
  passengers: 2,
  cabin: 'economy',
};
const RETURN: SearchCriteria = { ...ONE_WAY, tripType: 'return', returnDate: '2027-01-27' };

const outbound = generateFlights('AMS', 'ATH', '2027-01-20')[0]!;
const inbound = generateFlights('ATH', 'AMS', '2027-01-27')[0]!;

const run = (actions: BookingAction[], start: BookingState = initialBookingState) => actions.reduce(bookingReducer, start);

const oneWayReady = () =>
  run([
    { type: 'searchSubmitted', search: ONE_WAY, searchId: 's1' },
    { type: 'outboundSelected', flight: outbound },
    { type: 'fareSelected', fare: 'standard' },
  ]);

describe('bookingReducer — journey', () => {
  it('completes a one-way booking without an inbound flight', () => {
    const s = oneWayReady();
    expect(s.inbound).toBeNull();
    expect(currentPrice(s)?.segments).toBe(1);
    expect(redirectFor(s, 'checkout')).toBeNull();
    expect(redirectFor(s, 'inbound')).toBe('fare');
  });

  it('requires an inbound flight for return trips', () => {
    let s = run([
      { type: 'searchSubmitted', search: RETURN, searchId: 's1' },
      { type: 'outboundSelected', flight: outbound },
    ]);
    expect(redirectFor(s, 'fare')).toBe('inbound');
    s = run([{ type: 'fareSelected', fare: 'light' }], s);
    expect(s.fare).toBeNull(); // ignored: flights incomplete
    s = run([{ type: 'inboundSelected', flight: inbound }, { type: 'fareSelected', fare: 'light' }], s);
    expect(currentPrice(s)?.segments).toBe(2);
  });

  it('rejects flights that do not match the search', () => {
    const s = run([
      { type: 'searchSubmitted', search: ONE_WAY, searchId: 's1' },
      { type: 'outboundSelected', flight: inbound },
    ]);
    expect(s.outbound).toBeNull();
    const s2 = run([{ type: 'outboundSelected', flight: outbound }, { type: 'inboundSelected', flight: inbound }], s);
    expect(s2.inbound).toBeNull(); // one-way trip
  });

  it('a new search resets selections and sizes bags to the passenger count', () => {
    const s = run([{ type: 'extraBagsSet', passengerIndex: 0, count: 2 }, { type: 'searchSubmitted', search: { ...ONE_WAY, passengers: 3 }, searchId: 's2' }], oneWayReady());
    expect(s).toMatchObject({ outbound: null, fare: null, searchId: 's2', extraBags: [0, 0, 0] });
  });
});

describe('bookingReducer — pricing integrity', () => {
  it('changing fare replaces the previous fare instead of adding to it', () => {
    const light = run([{ type: 'fareSelected', fare: 'light' }], oneWayReady());
    const flex = run([{ type: 'fareSelected', fare: 'flex' }], light);
    const lightAgain = run([{ type: 'fareSelected', fare: 'light' }], flex);
    expect(currentPrice(lightAgain)!.totalCents).toBe(currentPrice(light)!.totalCents);
    expect(currentPrice(flex)!.totalCents - currentPrice(light)!.totalCents).toBe(8500 * 2);
  });

  it('removing previously selected baggage removes its charge', () => {
    const before = currentPrice(oneWayReady())!.totalCents;
    const withBags = run([{ type: 'extraBagsSet', passengerIndex: 1, count: 2 }], oneWayReady());
    expect(currentPrice(withBags)!.totalCents).toBe(before + 2 * EXTRA_BAG_PER_SEGMENT_CENTS);
    const removed = run([{ type: 'extraBagsSet', passengerIndex: 1, count: 0 }], withBags);
    expect(currentPrice(removed)!.totalCents).toBe(before);
  });

  it('navigating back and forth and re-applying the same selections never double-charges', () => {
    const s1 = run([{ type: 'extraBagsSet', passengerIndex: 0, count: 1 }], oneWayReady());
    const total = currentPrice(s1)!.totalCents;
    // Simulate going back to fares and extras and repeating the same choices.
    const s2 = run(
      [
        { type: 'fareSelected', fare: 'standard' },
        { type: 'extraBagsSet', passengerIndex: 0, count: 1 },
        { type: 'outboundSelected', flight: outbound },
        { type: 'extraBagsSet', passengerIndex: 0, count: 1 },
      ],
      s1,
    );
    expect(currentPrice(s2)!.totalCents).toBe(total);
  });

  it('ignores invalid bag counts and passenger indexes', () => {
    const s = oneWayReady();
    expect(run([{ type: 'extraBagsSet', passengerIndex: 0, count: 3 }], s)).toBe(s);
    expect(run([{ type: 'extraBagsSet', passengerIndex: 5, count: 1 }], s)).toBe(s);
    expect(run([{ type: 'extraBagsSet', passengerIndex: 0, count: -1 }], s)).toBe(s);
  });
});

describe('bookingReducer — confirmation', () => {
  it('confirms once; repeated confirmations keep the first reference and price', () => {
    const confirmed = run([{ type: 'bookingConfirmed', reference: 'ABC234', confirmedAt: 't1' }], oneWayReady());
    const again = run([{ type: 'bookingConfirmed', reference: 'XYZ789', confirmedAt: 't2' }], confirmed);
    expect(again).toBe(confirmed);
    expect(again.confirmation).toMatchObject({ reference: 'ABC234', confirmedAt: 't1' });
    expect(again.confirmation!.price.totalCents).toBe(currentPrice(oneWayReady())!.totalCents);
  });

  it('cannot confirm an incomplete booking', () => {
    const s = run([{ type: 'searchSubmitted', search: ONE_WAY, searchId: 's1' }, { type: 'bookingConfirmed', reference: 'ABC234', confirmedAt: 't' }]);
    expect(s.confirmation).toBeNull();
  });

  it('locks the booking after confirmation and redirects booking steps to the confirmation', () => {
    const confirmed = run([{ type: 'bookingConfirmed', reference: 'ABC234', confirmedAt: 't1' }], oneWayReady());
    expect(run([{ type: 'fareSelected', fare: 'flex' }, { type: 'extraBagsSet', passengerIndex: 0, count: 2 }], confirmed)).toBe(confirmed);
    expect(redirectFor(confirmed, 'checkout')).toBe('confirmation');
    expect(redirectFor(confirmed, 'confirmation')).toBeNull();
    expect(redirectFor(confirmed, 'search')).toBeNull();
  });

  it('starts a fresh booking after reset or a new search', () => {
    const confirmed = run([{ type: 'bookingConfirmed', reference: 'ABC234', confirmedAt: 't1' }], oneWayReady());
    expect(run([{ type: 'bookingReset' }], confirmed)).toBe(initialBookingState);
    expect(run([{ type: 'searchSubmitted', search: ONE_WAY, searchId: 's9' }], confirmed).confirmation).toBeNull();
  });
});

describe('redirectFor — deep links', () => {
  it('sends incomplete bookings to the first missing step', () => {
    expect(redirectFor(initialBookingState, 'checkout')).toBe('search');
    expect(redirectFor(initialBookingState, 'confirmation')).toBe('search');
    const searched = run([{ type: 'searchSubmitted', search: ONE_WAY, searchId: 's1' }]);
    expect(redirectFor(searched, 'outbound')).toBeNull();
    expect(redirectFor(searched, 'extras')).toBe('outbound');
    expect(redirectFor(oneWayReady(), 'confirmation')).toBe('checkout');
  });
});
