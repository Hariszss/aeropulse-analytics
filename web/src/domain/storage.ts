import { initialBookingState, type BookingState } from './booking';

/**
 * Booking state is kept in sessionStorage only: it survives a refresh (so a confirmed booking is
 * not lost or duplicated) and disappears when the tab closes. It holds no personal data and no
 * persistent identifiers.
 */
export const BOOKING_STORAGE_KEY = 'aeropulse.booking.v1';

type StorageLike = Pick<Storage, 'getItem' | 'setItem' | 'removeItem'>;

export function loadBooking(storage: StorageLike | undefined): BookingState {
  if (!storage) return initialBookingState;
  try {
    const raw = storage.getItem(BOOKING_STORAGE_KEY);
    if (!raw) return initialBookingState;
    const parsed = JSON.parse(raw) as Partial<BookingState>;
    if (parsed?.version !== 1 || !Array.isArray(parsed.extraBags)) return initialBookingState;
    return { ...initialBookingState, ...parsed } as BookingState;
  } catch {
    return initialBookingState;
  }
}

export function saveBooking(storage: StorageLike | undefined, state: BookingState): void {
  if (!storage) return;
  try {
    if (state === initialBookingState) storage.removeItem(BOOKING_STORAGE_KEY);
    else storage.setItem(BOOKING_STORAGE_KEY, JSON.stringify(state));
  } catch {
    // Storage can be full or disabled (private mode). The booking still works in memory.
  }
}
