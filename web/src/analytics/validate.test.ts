import { describe, expect, it } from 'vitest';
import fixtures from '../../../tracking/fixtures/invalid_events.json' with { type: 'json' };
import { plan } from './plan';
import { validateDataLayerEvent, validateSequence } from './validate';

type Obj = Record<string, unknown>;

const example = (name: string): Obj => structuredClone(plan.events[name]!.example!) as Obj;

/** Sets or deletes a dot path ("ecommerce.items.0.price") on a cloned event. */
function apply(target: Obj, path: string, value: unknown, remove = false) {
  const keys = path.split('.');
  const last = keys.pop()!;
  const parent = keys.reduce<Obj>((o, k) => o[k] as Obj, target);
  if (remove) delete parent[last];
  else parent[last] = value;
}

const codes = (issues: { code: string }[]) => [...new Set(issues.map((i) => i.code))].sort();

describe('tracking plan', () => {
  const implemented = Object.entries(plan.events).filter(([, e]) => e.status === 'implemented');

  it('defines 10 implemented events and reserves experiment_exposure', () => {
    expect(implemented.map(([name]) => name)).toEqual([
      'page_view',
      'search',
      'search_validation_error',
      'view_item_list',
      'select_item',
      'select_fare',
      'add_to_cart',
      'remove_from_cart',
      'begin_checkout',
      'purchase',
    ]);
    expect(plan.events.experiment_exposure?.status).toBe('reserved');
  });

  it.each(implemented)('%s has documentation and an example that passes validation', (name, spec) => {
    expect(spec.purpose && spec.trigger && spec.frequency && spec.ga4).toBeTruthy();
    expect(spec.kpis.length).toBeGreaterThan(0);
    expect(spec.example?.event).toBe(name);
    expect(validateDataLayerEvent(spec.example)).toEqual([]);
  });

  it('uses EUR everywhere', () => {
    expect(plan.currency).toBe('EUR');
    for (const spec of Object.values(plan.events)) {
      if (spec.ecommerce) expect(spec.ecommerce.fields.currency?.enum).toEqual(['EUR']);
    }
  });
});

describe('data-quality checks catch deliberately invalid events', () => {
  it.each(fixtures.events.map((f) => [f.case, f] as const))('%s', (_, f) => {
    const event = example(f.example);
    for (const [path, value] of Object.entries((f as { set?: Obj }).set ?? {})) apply(event, path, value);
    for (const path of (f as { delete?: string[] }).delete ?? []) apply(event, path, undefined, true);
    expect(codes(validateDataLayerEvent(event))).toEqual([...f.expected].sort());
  });
});

describe('sequence checks', () => {
  it('a complete journey built from the examples has no sequence issues', () => {
    const journey = ['page_view', 'search', 'view_item_list', 'select_item', 'select_fare', 'add_to_cart', 'begin_checkout', 'purchase'].map(
      (name, i) => ({ ...example(name), event_seq: i + 1 }),
    );
    expect(validateSequence(journey)).toEqual([]);
  });

  it.each(fixtures.sequences.map((f) => [f.case, f] as const))('%s', (_, f) => {
    const events = f.events.map((name, i) => ({ ...example(name), event_seq: i + 1 }));
    for (const [path, value] of Object.entries((f as { set?: Obj }).set ?? {})) apply(events as unknown as Obj, path, value);
    expect(codes(validateSequence(events))).toEqual([...f.expected].sort());
  });
});
