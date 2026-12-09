import { getFare, type FareFamily } from './fares';
import type { FlightOption } from './flights';
import type { Cents } from './money';

/**
 * Pricing rules (all amounts are integer EUR cents):
 * - Fare: (flight base fare + fare-family surcharge) per passenger, per flight segment.
 *   One fare family applies to every segment of the booking.
 * - Taxes and charges: fixed amount per passenger, per segment (simulated).
 * - Extra checked bags: chosen per passenger, applied to every segment, priced per bag per segment.
 * Totals are always recalculated from the current selections, so going back and forth can never
 * charge anything twice.
 */
export const TAXES_PER_PASSENGER_SEGMENT_CENTS: Cents = 2150;
export const EXTRA_BAG_PER_SEGMENT_CENTS: Cents = 3200;
export const MAX_EXTRA_BAGS_PER_PASSENGER = 2;

export interface PricingInput {
  flights: readonly FlightOption[];
  fare: FareFamily;
  passengers: number;
  /** Extra checked bags per passenger; length must equal `passengers`. */
  extraBags: readonly number[];
}

export interface PassengerPrice {
  passengerNumber: number;
  fareCents: Cents;
  taxesCents: Cents;
  extraBags: number;
  bagsCents: Cents;
  totalCents: Cents;
}

export interface PriceBreakdown {
  segments: number;
  passengers: number;
  farePerPassengerCents: Cents;
  taxesPerPassengerCents: Cents;
  fareCents: Cents;
  taxesCents: Cents;
  extraBagCount: number;
  bagsCents: Cents;
  totalCents: Cents;
  perPassenger: PassengerPrice[];
}

export function isValidBagCount(n: unknown): n is number {
  return Number.isInteger(n) && (n as number) >= 0 && (n as number) <= MAX_EXTRA_BAGS_PER_PASSENGER;
}

/** Fare for one passenger across all given segments, excluding taxes. */
export function farePerPassenger(flights: readonly FlightOption[], fare: FareFamily): Cents {
  const surcharge = getFare(fare).surchargeCents;
  return flights.reduce((sum, f) => sum + f.baseFareCents + surcharge, 0);
}

export function calculatePrice({ flights, fare, passengers, extraBags }: PricingInput): PriceBreakdown {
  if (flights.length < 1 || flights.length > 2) throw new Error('A booking has one or two flight segments');
  if (!Number.isInteger(passengers) || passengers < 1) throw new Error('Passenger count must be a positive integer');
  if (extraBags.length !== passengers) throw new Error('extraBags must have one entry per passenger');
  if (!extraBags.every(isValidBagCount)) throw new Error('Invalid extra bag count');

  const segments = flights.length;
  const fareEach = farePerPassenger(flights, fare);
  const taxesEach = TAXES_PER_PASSENGER_SEGMENT_CENTS * segments;

  const perPassenger = extraBags.map((bags, i) => {
    const bagsCents = bags * EXTRA_BAG_PER_SEGMENT_CENTS * segments;
    return {
      passengerNumber: i + 1,
      fareCents: fareEach,
      taxesCents: taxesEach,
      extraBags: bags,
      bagsCents,
      totalCents: fareEach + taxesEach + bagsCents,
    };
  });

  const extraBagCount = extraBags.reduce((s, b) => s + b, 0);
  const fareCents = fareEach * passengers;
  const taxesCents = taxesEach * passengers;
  const bagsCents = extraBagCount * EXTRA_BAG_PER_SEGMENT_CENTS * segments;

  return {
    segments,
    passengers,
    farePerPassengerCents: fareEach,
    taxesPerPassengerCents: taxesEach,
    fareCents,
    taxesCents,
    extraBagCount,
    bagsCents,
    totalCents: fareCents + taxesCents + bagsCents,
    perPassenger,
  };
}
