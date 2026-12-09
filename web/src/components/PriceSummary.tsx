import { getFare, type FareFamily } from '../domain/fares';
import { formatEur } from '../domain/money';
import { EXTRA_BAG_PER_SEGMENT_CENTS, type PriceBreakdown } from '../domain/pricing';

interface Props {
  price: PriceBreakdown;
  fare: FareFamily;
  title?: string;
}

/** Compact total shown right above the main action, so it is visible before continuing on mobile. */
export function TotalBar({ price }: { price: PriceBreakdown }) {
  return (
    <div className="total-bar">
      <span>Total (simulated)</span>
      <strong>{formatEur(price.totalCents)}</strong>
    </div>
  );
}

/** Itemised price breakdown. All lines are derived from the current selections. */
export function PriceSummary({ price, fare, title = 'Price summary' }: Props) {
  const seg = price.segments === 1 ? '1 flight' : `${price.segments} flights`;
  const pax = price.passengers === 1 ? '1 passenger' : `${price.passengers} passengers`;
  return (
    <section className="card price-summary" aria-labelledby="price-summary-title">
      <h2 id="price-summary-title" className="h3">
        {title}
      </h2>
      <dl className="price-lines" data-testid="price-lines">
        <div>
          <dt>
            {getFare(fare).name}
            <span className="muted small">
              {formatEur(price.farePerPassengerCents)} × {pax} ({seg})
            </span>
          </dt>
          <dd data-testid="price-fare">{formatEur(price.fareCents)}</dd>
        </div>
        <div>
          <dt>
            Taxes and airport charges
            <span className="muted small">
              {formatEur(price.taxesPerPassengerCents)} × {pax}
            </span>
          </dt>
          <dd data-testid="price-taxes">{formatEur(price.taxesCents)}</dd>
        </div>
        <div>
          <dt>
            Extra checked bags
            <span className="muted small">
              {price.extraBagCount} × {formatEur(EXTRA_BAG_PER_SEGMENT_CENTS)} × {seg}
            </span>
          </dt>
          <dd data-testid="price-bags">{formatEur(price.bagsCents)}</dd>
        </div>
        <div className="price-lines__total">
          <dt>Total (simulated)</dt>
          <dd data-testid="price-total">{formatEur(price.totalCents)}</dd>
        </div>
      </dl>
      <p className="muted small">All prices in EUR, including taxes. No payment is taken.</p>
    </section>
  );
}
