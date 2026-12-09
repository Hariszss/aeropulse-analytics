const STEPS = [
  { id: 'flights', label: 'Flights' },
  { id: 'fare', label: 'Fare' },
  { id: 'extras', label: 'Extras' },
  { id: 'checkout', label: 'Checkout' },
  { id: 'confirmation', label: 'Confirmation' },
] as const;

export type ProgressStep = (typeof STEPS)[number]['id'];

export function ProgressSteps({ current }: { current: ProgressStep }) {
  const currentIndex = STEPS.findIndex((s) => s.id === current);
  return (
    <nav aria-label="Booking progress" className="progress">
      <ol>
        {STEPS.map((step, i) => {
          const state = i < currentIndex ? 'done' : i === currentIndex ? 'current' : 'todo';
          return (
            <li key={step.id} className={`progress__step progress__step--${state}`} aria-current={state === 'current' ? 'step' : undefined}>
              <span className="progress__dot" aria-hidden="true">
                {state === 'done' ? '✓' : i + 1}
              </span>
              <span className="progress__label">
                {step.label}
                {state === 'done' && <span className="visually-hidden"> (completed)</span>}
              </span>
            </li>
          );
        })}
      </ol>
    </nav>
  );
}
