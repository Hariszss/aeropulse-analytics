import { describe, expect, it } from 'vitest';
import type { FlightOption } from './flights';
import { calculatePrice, EXTRA_BAG_PER_SEGMENT_CENTS, TAXES_PER_PASSENGER_SEGMENT_CENTS } from './pricing';

const flight = (baseFareCents: number, id = 'X'): FlightOption => ({
  id,
  flightNumber: 'AP1000',
  origin: 'AMS',
  destination: 'ATH',
  departureDate: '2027-01-01',
  departureMinutes: 600,
  arrivalDate: '2027-01-01',
  arrivalMinutes: 900,
  departureUtc: 0,
  arrivalUtc: 0,
  durationMinutes: 200,
  cabin: 'economy',
  baseFareCents,
});

const OUT = flight(12999, 'OUT');
const IN = flight(9999, 'IN');

describe('calculatePrice', () => {
  it('prices a one-way Economy Light booking for one passenger', () => {
    const p = calculatePrice({ flights: [OUT], fare: 'light', passengers: 1, extraBags: [0] });
    expect(p.fareCents).toBe(12999);
    expect(p.taxesCents).toBe(TAXES_PER_PASSENGER_SEGMENT_CENTS);
    expect(p.bagsCents).toBe(0);
    expect(p.totalCents).toBe(12999 + 2150);
  });

  it('applies the fare surcharge per passenger and per segment on a return trip', () => {
    // Standard = base + €35.00 per passenger per segment.
    const p = calculatePrice({ flights: [OUT, IN], fare: 'standard', passengers: 3, extraBags: [0, 0, 0] });
    expect(p.segments).toBe(2);
    expect(p.farePerPassengerCents).toBe(12999 + 3500 + 9999 + 3500);
    expect(p.fareCents).toBe((12999 + 3500 + 9999 + 3500) * 3);
    expect(p.taxesCents).toBe(2150 * 2 * 3);
    expect(p.totalCents).toBe(89994 + 12900);
  });

  it('charges extra bags per passenger, per bag, per segment', () => {
    const p = calculatePrice({ flights: [OUT, IN], fare: 'light', passengers: 3, extraBags: [0, 1, 2] });
    expect(p.extraBagCount).toBe(3);
    expect(p.bagsCents).toBe(3 * EXTRA_BAG_PER_SEGMENT_CENTS * 2);
    expect(p.perPassenger.map((x) => x.bagsCents)).toEqual([0, 6400, 12800]);
  });

  it('booking total equals the sum of per-passenger totals and of the line items', () => {
    const p = calculatePrice({ flights: [OUT, IN], fare: 'flex', passengers: 4, extraBags: [2, 0, 1, 0] });
    expect(p.perPassenger.reduce((s, x) => s + x.totalCents, 0)).toBe(p.totalCents);
    expect(p.fareCents + p.taxesCents + p.bagsCents).toBe(p.totalCents);
    expect(p.perPassenger.map((x) => x.passengerNumber)).toEqual([1, 2, 3, 4]);
  });

  it('changing fare changes the total by surcharge difference × passengers × segments', () => {
    const args = { flights: [OUT, IN], passengers: 2, extraBags: [1, 0] };
    const light = calculatePrice({ ...args, fare: 'light' });
    const flex = calculatePrice({ ...args, fare: 'flex' });
    expect(flex.totalCents - light.totalCents).toBe(8500 * 2 * 2);
  });

  it('keeps all amounts as integer cents', () => {
    const p = calculatePrice({ flights: [OUT, IN], fare: 'standard', passengers: 5, extraBags: [1, 2, 0, 1, 2] });
    for (const v of [p.fareCents, p.taxesCents, p.bagsCents, p.totalCents]) expect(Number.isInteger(v)).toBe(true);
  });

  it('rejects inconsistent input', () => {
    expect(() => calculatePrice({ flights: [OUT], fare: 'light', passengers: 2, extraBags: [0] })).toThrow();
    expect(() => calculatePrice({ flights: [OUT], fare: 'light', passengers: 1, extraBags: [3] })).toThrow();
    expect(() => calculatePrice({ flights: [OUT], fare: 'light', passengers: 1, extraBags: [-1] })).toThrow();
    expect(() => calculatePrice({ flights: [], fare: 'light', passengers: 1, extraBags: [0] })).toThrow();
  });
});
