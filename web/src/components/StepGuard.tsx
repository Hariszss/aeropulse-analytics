import type { ReactNode } from 'react';
import { Navigate } from 'react-router-dom';
import { redirectFor, STEP_PATHS, type StepId } from '../domain/booking';
import { useBooking } from '../state/BookingContext';

/** Renders the step only when the booking state allows it; otherwise redirects to the right step. */
export function StepGuard({ step, children }: { step: StepId; children: ReactNode }) {
  const { state } = useBooking();
  const redirect = redirectFor(state, step);
  if (redirect) return <Navigate to={STEP_PATHS[redirect]} replace />;
  return <>{children}</>;
}
