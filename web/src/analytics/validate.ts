import { plan, type FieldMap, type FieldSpec, type TrackingPlan } from './plan';

/** One data-quality finding. `code` matches a rule name in the tracking plan (or a field-level code). */
export interface Issue {
  code: string;
  path: string;
  message: string;
}

type Obj = Record<string, unknown>;

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const DATE = /^\d{4}-\d{2}-\d{2}$/;
const TIMESTAMP = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(\.\d{1,3})?Z$/;

const isObj = (v: unknown): v is Obj => typeof v === 'object' && v !== null && !Array.isArray(v);
/** Money is compared in integer cents to avoid floating-point noise. */
const cents = (eur: number) => Math.round(eur * 100);

function typeOk(spec: FieldSpec, v: unknown): boolean {
  switch (spec.type) {
    case 'string':
      return typeof v === 'string';
    case 'integer':
      return Number.isInteger(v);
    case 'number':
    case 'money':
      return typeof v === 'number' && Number.isFinite(v);
    case 'boolean':
      return typeof v === 'boolean';
    case 'date':
      return typeof v === 'string' && DATE.test(v) && !Number.isNaN(Date.parse(`${v}T00:00:00Z`));
    case 'uuid':
      return typeof v === 'string' && UUID.test(v);
    case 'timestamp':
      return typeof v === 'string' && TIMESTAMP.test(v) && !Number.isNaN(Date.parse(v));
  }
}

function checkField(name: string, spec: FieldSpec, v: unknown, path: string, out: Issue[]) {
  if (v === undefined || v === null) {
    if (spec.required) out.push({ code: 'missing_required', path, message: `${name} is required` });
    return;
  }
  if (!typeOk(spec, v)) {
    out.push({ code: 'wrong_type', path, message: `${name} must be ${spec.type}, got ${JSON.stringify(v)}` });
    return;
  }
  if (spec.type === 'money') {
    const n = v as number;
    if (n < 0 || Math.abs(n * 100 - Math.round(n * 100)) > 1e-6) {
      out.push({ code: 'invalid_money', path, message: `${name} must be a non-negative EUR amount with at most 2 decimals` });
    }
    return;
  }
  if (spec.enum && !spec.enum.includes(v as string)) {
    const code = name === 'currency' ? 'invalid_currency' : 'invalid_value';
    out.push({ code, path, message: `${name} must be one of ${spec.enum.join(', ')}` });
    return;
  }
  if (spec.pattern && !new RegExp(spec.pattern).test(v as string)) {
    out.push({ code: 'invalid_value', path, message: `${name} does not match ${spec.pattern}` });
  }
  if (spec.max_length !== undefined && (v as string).length > spec.max_length) {
    out.push({ code: 'invalid_value', path, message: `${name} is longer than ${spec.max_length} characters` });
  }
  if (typeof v === 'number' && ((spec.min !== undefined && v < spec.min) || (spec.max !== undefined && v > spec.max))) {
    out.push({ code: 'invalid_value', path, message: `${name} must be between ${spec.min ?? '-∞'} and ${spec.max ?? '∞'}` });
  }
}

/** Checks an object against a field map. Unknown keys are errors: that is how stale, leaked values are caught. */
function checkObject(obj: Obj, fields: FieldMap, path: string, out: Issue[], ignore: string[] = []) {
  for (const [name, spec] of Object.entries(fields)) checkField(name, spec, obj[name], `${path}.${name}`, out);
  for (const key of Object.keys(obj)) {
    if (!(key in fields) && !ignore.includes(key)) {
      out.push({ code: 'unexpected_param', path: `${path}.${key}`, message: `${key} is not defined for this event (stale or undocumented)` });
    }
  }
}

/**
 * Validates an event body (name, event_params, ecommerce) against the plan: field rules first,
 * then the cross-field business rules (money, quantities, trip type). Returns [] when valid.
 */
export function validateEventBody(name: string, params: unknown, ecommerce: unknown, p: TrackingPlan = plan): Issue[] {
  const out: Issue[] = [];
  const spec = p.events[name];
  if (!spec) return [{ code: 'unknown_event', path: 'event', message: `${name} is not in the tracking plan` }];
  if (spec.status !== 'implemented') return [{ code: 'reserved_event', path: 'event', message: `${name} is reserved and must not be emitted yet` }];

  if (!isObj(params)) out.push({ code: 'missing_required', path: 'event_params', message: 'event_params must be an object' });
  else checkObject(params, spec.params, 'event_params', out);

  if (!spec.ecommerce) {
    if (ecommerce !== undefined && ecommerce !== null) out.push({ code: 'unexpected_param', path: 'ecommerce', message: `${name} must not carry an ecommerce object` });
    if (out.length === 0) checkSearchRules(name, params as Obj, out);
    return out;
  }
  if (!isObj(ecommerce)) {
    out.push({ code: 'missing_required', path: 'ecommerce', message: `${name} requires an ecommerce object` });
    return out;
  }

  checkObject(ecommerce, spec.ecommerce.fields, 'ecommerce', out, ['items']);
  const items = ecommerce.items;
  if (!Array.isArray(items)) {
    out.push({ code: 'missing_required', path: 'ecommerce.items', message: 'items must be an array' });
    return out;
  }
  if (items.length < spec.ecommerce.min_items || items.length > spec.ecommerce.max_items) {
    out.push({ code: 'invalid_value', path: 'ecommerce.items', message: `expected ${spec.ecommerce.min_items}–${spec.ecommerce.max_items} items, got ${items.length}` });
  }
  items.forEach((item, i) => {
    const path = `ecommerce.items[${i}]`;
    if (!isObj(item)) return out.push({ code: 'wrong_type', path, message: 'item must be an object' });
    // An item's category decides which item schema applies (flight vs ancillary).
    const schema = spec.ecommerce!.item_schemas
      .map((s) => p.item_schemas[s]!)
      .find((s) => s.item_category?.enum?.includes(item.item_category as string));
    if (!schema) return out.push({ code: 'invalid_value', path: `${path}.item_category`, message: `item_category ${JSON.stringify(item.item_category)} is not allowed here` });
    checkObject(item, schema, path, out);
  });

  if (out.length === 0) checkBusinessRules(name, params as Obj, ecommerce, items as Obj[], out);
  return out;
}

function checkBusinessRules(name: string, params: Obj, ec: Obj, items: Obj[], out: Issue[]) {
  const qty = (it: Obj) => (typeof it.quantity === 'number' ? it.quantity : 1);
  if (typeof ec.value === 'number') {
    const sum = items.reduce((s, it) => s + cents(it.price as number) * qty(it), 0);
    if (cents(ec.value) !== sum) out.push({ code: 'value_mismatch', path: 'ecommerce.value', message: `value ${ec.value} ≠ sum of items ${sum / 100}` });
  }
  if (name === 'purchase' && cents(ec.tax as number) > cents(ec.value as number)) {
    out.push({ code: 'tax_exceeds_value', path: 'ecommerce.tax', message: 'tax cannot exceed value' });
  }
  if (name === 'view_item_list' && params.results_count !== items.length) {
    out.push({ code: 'results_count_mismatch', path: 'event_params.results_count', message: 'results_count must equal the number of items' });
  }
  if (name === 'begin_checkout' || name === 'purchase') {
    const flights = items.filter((it) => it.item_category === 'flight');
    const bags = items.filter((it) => it.item_category === 'ancillary').reduce((s, it) => s + qty(it), 0);
    const passengers = params.passengers as number;
    if (flights.some((f) => f.quantity !== passengers)) {
      out.push({ code: 'quantity_mismatch', path: 'ecommerce.items', message: 'flight quantity must equal passengers' });
    }
    const legs = flights.map((f) => f.item_category2).sort().join(',');
    const expected = params.trip_type === 'return' ? 'inbound,outbound' : 'outbound';
    if (legs !== expected) out.push({ code: 'trip_type_mismatch', path: 'ecommerce.items', message: `${params.trip_type} needs flight items: ${expected}` });
    if (bags > 2 * passengers || bags !== params.extra_bags) {
      out.push({ code: 'bag_limit', path: 'event_params.extra_bags', message: 'extra_bags must equal the baggage quantity and be at most 2 per passenger' });
    }
    if (new Set(flights.map((f) => f.item_variant)).size > 1 || flights.some((f) => f.item_variant !== params.fare_family)) {
      out.push({ code: 'quantity_mismatch', path: 'ecommerce.items', message: 'every flight item must use the booked fare_family' });
    }
  }
}

function checkSearchRules(name: string, params: Obj, out: Issue[]) {
  if (name === 'search' && (params.trip_type === 'return') !== (params.return_date !== undefined)) {
    out.push({ code: 'return_date_mismatch', path: 'event_params.return_date', message: 'return_date must be present exactly when trip_type = return' });
  }
  if (name === 'search_validation_error' && typeof params.error_codes === 'string' && params.error_codes.split(',').length !== params.error_count) {
    out.push({ code: 'error_count_mismatch', path: 'event_params.error_count', message: 'error_count must equal the number of error_codes' });
  }
}

/** Validates a complete dataLayer push: envelope fields plus the event body. */
export function validateDataLayerEvent(e: unknown, p: TrackingPlan = plan): Issue[] {
  if (!isObj(e)) return [{ code: 'wrong_type', path: '', message: 'event must be an object' }];
  const out: Issue[] = [];
  checkObject(e, p.envelope, '', out, ['event_params', 'ecommerce']);
  out.push(...validateEventBody(String(e.event), e.event_params, e.ecommerce, p));
  return out.map((i) => ({ ...i, path: i.path.replace(/^\./, '') }));
}

const FUNNEL_AFTER_SEARCH = new Set(['select_item', 'select_fare', 'add_to_cart', 'remove_from_cart', 'begin_checkout', 'purchase']);

/**
 * Checks a list of dataLayer events (in push order) for duplicates, ordering and sequence gaps.
 * A clean result does not prove completeness: an event the app never created leaves no gap.
 */
export function validateSequence(events: readonly unknown[]): Issue[] {
  const out: Issue[] = [];
  const eventIds = new Set<string>();
  const transactions = new Set<string>();
  const searches = new Set<string>();
  const checkouts = new Set<string>();
  const lastSeq = new Map<string, number>();

  events.forEach((raw, i) => {
    if (!isObj(raw)) return;
    const path = `[${i}]`;
    const id = raw.event_id as string;
    if (eventIds.has(id)) out.push({ code: 'duplicate_event_id', path, message: `event_id ${id} appears more than once` });
    eventIds.add(id);

    const session = raw.demo_session_id as string;
    const seq = raw.event_seq as number;
    const prev = lastSeq.get(session);
    if (prev !== undefined && seq !== prev + 1) out.push({ code: 'seq_gap', path, message: `event_seq jumps from ${prev} to ${seq}` });
    lastSeq.set(session, seq);

    const params = isObj(raw.event_params) ? raw.event_params : {};
    const searchKey = `${session}|${params.search_id as string}`;
    const name = raw.event as string;
    if (name === 'search') searches.add(searchKey);
    if (FUNNEL_AFTER_SEARCH.has(name) && !searches.has(searchKey)) {
      out.push({ code: 'funnel_order', path, message: `${name} has no earlier search with the same search_id` });
    }
    if (name === 'begin_checkout') checkouts.add(searchKey);
    if (name === 'purchase') {
      if (!checkouts.has(searchKey)) out.push({ code: 'purchase_without_checkout', path, message: 'purchase without an earlier begin_checkout for the same search' });
      const tx = isObj(raw.ecommerce) ? (raw.ecommerce.transaction_id as string) : '';
      if (transactions.has(tx)) out.push({ code: 'duplicate_transaction_id', path, message: `transaction_id ${tx} was already purchased` });
      transactions.add(tx);
    }
  });
  return out;
}
