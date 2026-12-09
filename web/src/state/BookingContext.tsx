import { createContext, useContext, useEffect, useMemo, useReducer, type Dispatch, type ReactNode } from 'react';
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
  const [state, dispatch] = useReducer(bookingReducer, sessionStore, loadBooking);

  useEffect(() => saveBooking(sessionStore, state), [state]);

  const value = useMemo(() => ({ state, dispatch, price: currentPrice(state) }), [state]);
  return <BookingContext.Provider value={value}>{children}</BookingContext.Provider>;
}

export function useBooking(): BookingContextValue {
  const ctx = useContext(BookingContext);
  if (!ctx) throw new Error('useBooking must be used inside BookingProvider');
  return ctx;
}
