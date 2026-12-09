import type { FareDefinition, FareFamily } from '../domain/fares';
import { formatEur, type Cents } from '../domain/money';

export interface FareOption {
  fare: FareDefinition;
  /** Fare + taxes for one passenger across all flights in the booking. */
  pricePerPassengerCents: Cents;
}

/**
 * Presentation variants for the planned fare-selection experiment (TD-10).
 * 'cards' is the control. The 'comparison' table variant is added in the experiment stage;
 * there is no randomisation in this stage.
 */
export type FareLayout = 'cards';

interface Props {
  options: FareOption[];
  selected: FareFamily | null;
  onSelect: (fare: FareFamily) => void;
  layout?: FareLayout;
}

function Included({ ok, children }: { ok: boolean; children: string }) {
  return (
    <li className={ok ? 'feature feature--yes' : 'feature feature--no'}>
      <span className="feature__icon" aria-hidden="true">
        {ok ? '✓' : '–'}
      </span>
      {children}
    </li>
  );
}

export function FareSelector({ options, selected, onSelect }: Props) {
  return (
    <ul className="fare-grid" data-testid="fare-grid">
      {options.map(({ fare, pricePerPassengerCents }) => {
        const isSelected = selected === fare.id;
        return (
          <li key={fare.id} className={`card fare-card${isSelected ? ' fare-card--selected' : ''}`} data-testid={`fare-${fare.id}`}>
            <h2 className="h3 fare-card__name">{fare.name}</h2>
            <p className="fare-card__price">
              <span className="price">{formatEur(pricePerPassengerCents)}</span>
              <span className="muted small">per passenger, all flights, incl. taxes</span>
            </p>
            <ul className="feature-list">
              <Included ok>{fare.cabinBaggage}</Included>
              <Included ok={fare.includedCheckedBags > 0}>{`Checked baggage: ${fare.checkedBaggage}`}</Included>
              <Included ok={fare.id !== 'light'}>{`Changes: ${fare.changes}`}</Included>
              <Included ok={fare.id === 'flex'}>{`Refund: ${fare.refund}`}</Included>
              {fare.benefits.map((b) => (
                <Included key={b} ok>
                  {b}
                </Included>
              ))}
            </ul>
            <button
              type="button"
              className={`button ${isSelected ? 'button--secondary' : 'button--primary'} fare-card__button`}
              onClick={() => onSelect(fare.id)}
              aria-pressed={isSelected}
              aria-label={`${isSelected ? 'Selected' : 'Select'} ${fare.name}`}
            >
              {isSelected ? 'Selected' : 'Select'}
            </button>
          </li>
        );
      })}
    </ul>
  );
}
