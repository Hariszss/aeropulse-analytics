import type { Cents } from './money';

export type FareFamily = 'light' | 'standard' | 'flex';

export interface FareDefinition {
  id: FareFamily;
  name: string;
  /** Added to the flight's base fare, per passenger, per flight segment. */
  surchargeCents: Cents;
  includedCheckedBags: number;
  cabinBaggage: string;
  checkedBaggage: string;
  changes: string;
  refund: string;
  benefits: string[];
}

export const FARES: readonly FareDefinition[] = [
  {
    id: 'light',
    name: 'Economy Light',
    surchargeCents: 0,
    includedCheckedBags: 0,
    cabinBaggage: 'One small personal item (40 × 30 × 15 cm)',
    checkedBaggage: 'Not included',
    changes: 'Not permitted',
    refund: 'Non-refundable',
    benefits: ['Seat assigned at check-in'],
  },
  {
    id: 'standard',
    name: 'Economy Standard',
    surchargeCents: 3500,
    includedCheckedBags: 1,
    cabinBaggage: 'Personal item + cabin bag up to 8 kg',
    checkedBaggage: '1 checked bag up to 23 kg',
    changes: '€50 change fee + any fare difference',
    refund: 'Non-refundable',
    benefits: ['Free standard seat selection'],
  },
  {
    id: 'flex',
    name: 'Economy Flex',
    surchargeCents: 8500,
    includedCheckedBags: 1,
    cabinBaggage: 'Personal item + cabin bag up to 8 kg',
    checkedBaggage: '1 checked bag up to 23 kg',
    changes: 'Free changes (fare difference applies)',
    refund: 'Fully refundable',
    benefits: ['Free seat selection, including extra legroom', 'Priority boarding'],
  },
];

export function getFare(id: FareFamily): FareDefinition {
  const fare = FARES.find((f) => f.id === id);
  if (!fare) throw new Error(`Unknown fare family: ${id}`);
  return fare;
}

export function isFareFamily(value: unknown): value is FareFamily {
  return value === 'light' || value === 'standard' || value === 'flex';
}
