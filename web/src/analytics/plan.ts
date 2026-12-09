// The tracking plan lives outside the web app (tracking/) because it is shared with the tests and,
// in later stages, the SQL and Python checks. The app reads it at build time.
import rawPlan from '../../../tracking/tracking_plan.json' with { type: 'json' };

export type FieldType = 'string' | 'integer' | 'number' | 'boolean' | 'money' | 'date' | 'uuid' | 'timestamp';

export interface FieldSpec {
  type: FieldType;
  required: boolean;
  enum?: readonly (string | number | boolean)[];
  pattern?: string;
  min?: number;
  max?: number;
  max_length?: number;
  description?: string;
}

export type FieldMap = Record<string, FieldSpec>;

export interface EcommerceSpec {
  fields: FieldMap;
  item_schemas: string[];
  min_items: number;
  max_items: number;
}

export interface EventSpec {
  status: 'implemented' | 'reserved';
  ga4: string;
  purpose: string;
  trigger: string;
  frequency: string;
  kpis: string[];
  params: FieldMap;
  ecommerce?: EcommerceSpec;
  example?: Record<string, unknown>;
}

export interface TrackingPlan {
  plan_version: string;
  currency: 'EUR';
  envelope: FieldMap;
  item_schemas: Record<string, FieldMap>;
  events: Record<string, EventSpec>;
  rules: Record<string, string>;
  sequence_rules: Record<string, string>;
}

export const plan = rawPlan as unknown as TrackingPlan;

export type EventName =
  | 'page_view'
  | 'search'
  | 'search_validation_error'
  | 'view_item_list'
  | 'select_item'
  | 'select_fare'
  | 'add_to_cart'
  | 'remove_from_cart'
  | 'begin_checkout'
  | 'purchase';

export type PageType =
  | 'search'
  | 'flight_results_outbound'
  | 'flight_results_return'
  | 'fare_selection'
  | 'extras'
  | 'checkout'
  | 'confirmation'
  | 'analytics'
  | 'about'
  | 'not_found';

export type TrafficType = 'external' | 'internal' | 'qa';
