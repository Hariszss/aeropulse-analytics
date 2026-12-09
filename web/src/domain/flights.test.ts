import { describe, expect, it } from 'vitest';
import { distanceKm, getAirport } from './airports';
import { utcToZoned, zonedToUtc } from './dates';
import { blockTimeMinutes, generateFlights, isBookable } from './flights';

describe('generateFlights', () => {
  it('is deterministic for identical inputs', () => {
    expect(generateFlights('AMS', 'ATH', '2026-12-23')).toEqual(generateFlights('AMS', 'ATH', '2026-12-23'));
  });

  it('varies with date and direction', () => {
    const a = generateFlights('AMS', 'ATH', '2026-12-23');
    expect(generateFlights('AMS', 'ATH', '2026-12-24')).not.toEqual(a);
    expect(generateFlights('ATH', 'AMS', '2026-12-23')).not.toEqual(a);
  });

  it('returns 4–6 unique flights on the requested route, sorted by departure', () => {
    for (const [o, d] of [['AMS', 'ATH'], ['LHR', 'CDG'], ['LIS', 'SKG'], ['ZRH', 'BER']] as const) {
      const flights = generateFlights(o, d, '2027-03-15');
      expect(flights.length).toBeGreaterThanOrEqual(4);
      expect(flights.length).toBeLessThanOrEqual(6);
      expect(new Set(flights.map((f) => f.id)).size).toBe(flights.length);
      for (const f of flights) {
        expect(f).toMatchObject({ origin: o, destination: d, departureDate: '2027-03-15', cabin: 'economy' });
        expect(f.flightNumber).toMatch(/^AP\d{4}$/);
      }
      const deps = flights.map((f) => f.departureUtc);
      expect(deps).toEqual([...deps].sort((x, y) => x - y));
    }
  });

  it('prices are integer cents ending in .99 and at least €19.99', () => {
    for (const f of generateFlights('LHR', 'CDG', '2027-01-10')) {
      expect(Number.isInteger(f.baseFareCents)).toBe(true);
      expect(f.baseFareCents % 100).toBe(99);
      expect(f.baseFareCents).toBeGreaterThanOrEqual(1999);
    }
  });

  it('arrival equals departure plus block time, with local times per airport time zone', () => {
    const [f] = generateFlights('LHR', 'ATH', '2027-01-20');
    expect(f).toBeDefined();
    expect(f!.arrivalUtc - f!.departureUtc).toBe(f!.durationMinutes * 60_000);
    // London is UTC+0 and Athens UTC+2 in winter: local arrival = departure + duration + 120 min.
    const expected = (f!.departureMinutes + f!.durationMinutes + 120) % 1440;
    expect(f!.arrivalMinutes).toBe(expected);
  });

  it('uses realistic block times', () => {
    const km = distanceKm(getAirport('AMS'), getAirport('ATH'));
    expect(km).toBeGreaterThan(2100);
    expect(km).toBeLessThan(2250);
    // 35 min ground/climb allowance + cruise at 780 km/h, rounded to 5 minutes.
    expect(blockTimeMinutes(780)).toBe(95);
    expect(blockTimeMinutes(390)).toBe(65);
    // Amsterdam–Athens lands in a realistic 3h00–3h45 window.
    expect(blockTimeMinutes(km)).toBeGreaterThanOrEqual(180);
    expect(blockTimeMinutes(km)).toBeLessThanOrEqual(225);
  });

  it('rejects identical origin and destination', () => {
    expect(() => generateFlights('AMS', 'AMS', '2027-01-20')).toThrow();
  });
});

describe('time zone helpers', () => {
  it('round-trips local wall-clock time across a DST change', () => {
    // 28 March 2027: EU summer time starts at 01:00 UTC, so 09:00 local is UTC+2.
    const utc = zonedToUtc('2027-03-28', 9 * 60, 'Europe/Amsterdam');
    expect(new Date(utc).toISOString()).toBe('2027-03-28T07:00:00.000Z');
    expect(utcToZoned(utc, 'Europe/Amsterdam')).toEqual({ date: '2027-03-28', minutes: 540 });
    // The day before is still winter time (UTC+1).
    expect(new Date(zonedToUtc('2027-03-27', 9 * 60, 'Europe/Amsterdam')).toISOString()).toBe('2027-03-27T08:00:00.000Z');
  });
});

describe('isBookable', () => {
  it('requires at least two hours before departure', () => {
    const [f] = generateFlights('AMS', 'ATH', '2027-01-20');
    expect(isBookable(f!, f!.departureUtc - 121 * 60_000)).toBe(true);
    expect(isBookable(f!, f!.departureUtc - 119 * 60_000)).toBe(false);
  });
});
