import { createContext, useCallback, useContext, useEffect, useMemo, useReducer, useRef, type Dispatch, type ReactNode } from 'react';
import { deriveBookingEvents } from '../analytics/bookingEvents';
import { tracker } from '../analytics/runtime';
import { bookingReducer, currentPrice, type BookingAction, type BookingState } from '../domain/booking';
import type { PriceBreakdown } from '../domain/pricing';
import { loadBooking, saveBooking } from '../domain/storage';

interface BookingContextValue {
  state: BookingState;
  dispatch: Dispatch<BookingAction>;
  price: PriceBreakdown | null;
}

const BookingContext = createContext<BookingContextValue | null>(null);

const sessionStore = typeof window !== 'undefined' ? window.sessionStorage : undefined;

export function BookingProvider({ children }: { children: ReactNode }) {
  const [state, reactDispatch] = useReducer(bookingReducer, sessionStore, loadBooking);
  const stateRef = useRef(state);

  useEffect(() => saveBooking(sessionStore, state), [state]);

  // Business events come from state transitions, computed once per user action with the same pure
  // reducer React uses. Actions the reducer ignores (e.g. a second confirmation) change nothing and
  // therefore emit nothing. Tracking never runs inside the reducer, which React may call twice.
  const dispatch = useCallback((action: BookingAction) => {
    const prev = stateRef.current;
    const next = bookingReducer(prev, action);
    stateRef.current = next;
    reactDispatch(action);
    deriveBookingEvents(prev, next, action).forEach((request) => tracker.track(request));
  }, []);

  const value = useMemo(() => ({ state, dispatch, price: currentPrice(state) }), [state, dispatch]);
  return <BookingContext.Provider value={value}>{children}</BookingContext.Provider>;
}

export function useBooking(): BookingContextValue {
  const ctx = useContext(BookingContext);
  if (!ctx) throw new Error('useBooking must be used inside BookingProvider');
  return ctx;
}
