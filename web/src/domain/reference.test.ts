import { describe, expect, it } from 'vitest';
import { bookingReducer, initialBookingState } from './booking';
import { generateBookingReference, REFERENCE_PATTERN } from './reference';
import { BOOKING_STORAGE_KEY, loadBooking, saveBooking } from './storage';

describe('generateBookingReference', () => {
  it('produces 6 unambiguous characters', () => {
    for (let i = 0; i < 200; i++) expect(generateBookingReference()).toMatch(REFERENCE_PATTERN);
  });

  it('is driven by the random source and rejects biased bytes', () => {
    const bytes = [255, 254, 0, 1, 2, 3, 4, 5, 6, 7];
    let call = 0;
    const source = (n: number) => Uint8Array.from({ length: n }, () => bytes[call++ % bytes.length]!);
    // 255 and 254 are above the rejection limit (248) and are skipped.
    expect(generateBookingReference(source)).toBe('ABCDEF');
  });
});

class MemoryStorage {
  data = new Map<string, string>();
  getItem = (k: string) => this.data.get(k) ?? null;
  setItem = (k: string, v: string) => void this.data.set(k, v);
  removeItem = (k: string) => void this.data.delete(k);
}

describe('booking session storage', () => {
  it('restores a saved booking (refresh keeps the same confirmation)', () => {
    const storage = new MemoryStorage();
    const state = bookingReducer(initialBookingState, {
      type: 'searchSubmitted',
      search: { tripType: 'one-way', origin: 'AMS', destination: 'ATH', departureDate: '2027-01-20', returnDate: null, passengers: 1, cabin: 'economy' },
      searchId: 's1',
    });
    saveBooking(storage, state);
    expect(loadBooking(storage)).toEqual(state);
  });

  it('falls back to an empty booking for corrupt or old data', () => {
    const storage = new MemoryStorage();
    storage.setItem(BOOKING_STORAGE_KEY, '{not json');
    expect(loadBooking(storage)).toBe(initialBookingState);
    storage.setItem(BOOKING_STORAGE_KEY, JSON.stringify({ version: 0 }));
    expect(loadBooking(storage)).toBe(initialBookingState);
    expect(loadBooking(undefined)).toBe(initialBookingState);
  });

  it('removes the stored booking on reset', () => {
    const storage = new MemoryStorage();
    storage.setItem(BOOKING_STORAGE_KEY, '{}');
    saveBooking(storage, initialBookingState);
    expect(storage.getItem(BOOKING_STORAGE_KEY)).toBeNull();
  });
});
