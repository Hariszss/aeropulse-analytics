import { describe, expect, it } from 'vitest';
import { defaultSearch, validateSearch, type SearchCriteria } from './search';

const TODAY = '2026-12-09';
const base = (overrides: Partial<SearchCriteria> = {}): SearchCriteria => ({ ...defaultSearch(TODAY), ...overrides });
const codes = (c: SearchCriteria) => validateSearch(c, TODAY).map((e) => e.code);

describe('validateSearch', () => {
  it('accepts the default search', () => {
    expect(codes(base())).toEqual([]);
  });

  it('defaults to a valid one-way search two weeks ahead', () => {
    expect(base()).toMatchObject({ tripType: 'one-way', origin: 'AMS', destination: 'ATH', departureDate: '2026-12-23', returnDate: null, passengers: 1 });
  });

  it('rejects identical origin and destination', () => {
    expect(codes(base({ origin: 'ATH', destination: 'ATH' }))).toEqual(['same_airport']);
  });

  it('rejects unknown airports', () => {
    expect(codes(base({ origin: 'XXX' }))).toContain('origin_unknown');
    expect(codes(base({ destination: '' }))).toContain('destination_unknown');
  });

  it('rejects past, malformed and too-distant departure dates, accepts today', () => {
    expect(codes(base({ departureDate: '2026-12-08' }))).toEqual(['departure_in_past']);
    expect(codes(base({ departureDate: '2026-02-30' }))).toEqual(['departure_invalid']);
    expect(codes(base({ departureDate: '' }))).toEqual(['departure_invalid']);
    expect(codes(base({ departureDate: '2027-11-05' }))).toEqual(['departure_too_far']);
    expect(codes(base({ departureDate: TODAY }))).toEqual([]);
  });

  it('requires a return date after departure for return trips', () => {
    const trip = { tripType: 'return' as const, departureDate: '2026-12-20' };
    expect(codes(base({ ...trip, returnDate: null }))).toEqual(['return_required']);
    expect(codes(base({ ...trip, returnDate: '2026-12-19' }))).toEqual(['return_not_after_departure']);
    expect(codes(base({ ...trip, returnDate: '2026-12-20' }))).toEqual(['return_not_after_departure']);
    expect(codes(base({ ...trip, returnDate: '2027-12-01' }))).toEqual(['return_too_far']);
    expect(codes(base({ ...trip, returnDate: '2026-12-21' }))).toEqual([]);
  });

  it('ignores the return date on one-way trips', () => {
    expect(codes(base({ tripType: 'one-way', returnDate: '2000-01-01' }))).toEqual([]);
  });

  it('enforces 1 to 6 whole passengers', () => {
    expect(codes(base({ passengers: 0 }))).toEqual(['passengers_out_of_range']);
    expect(codes(base({ passengers: 7 }))).toEqual(['passengers_out_of_range']);
    expect(codes(base({ passengers: 2.5 }))).toEqual(['passengers_out_of_range']);
    expect(codes(base({ passengers: 6 }))).toEqual([]);
  });

  it('reports several errors at once with field and message', () => {
    const errors = validateSearch(base({ origin: 'LIS', destination: 'LIS', departureDate: '2020-01-01', passengers: 9 }), TODAY);
    expect(errors.map((e) => e.field)).toEqual(['destination', 'departureDate', 'passengers']);
    expect(errors.every((e) => e.message.length > 0)).toBe(true);
  });
});
