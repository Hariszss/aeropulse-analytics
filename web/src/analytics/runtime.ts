import { useEffect, useSyncExternalStore } from 'react';
import { useLocation } from 'react-router-dom';
import type { PageType, TrafficType } from './plan';
import { createTracker, type Tracker } from './tracker';

declare global {
  interface Window {
    dataLayer?: unknown[];
  }
}

const PAGE_TYPES: Record<string, PageType> = {
  '/': 'search',
  '/book/flights/outbound': 'flight_results_outbound',
  '/book/flights/return': 'flight_results_return',
  '/book/fare': 'fare_selection',
  '/book/extras': 'extras',
  '/book/checkout': 'checkout',
  '/book/confirmation': 'confirmation',
  '/analytics': 'analytics',
  '/about': 'about',
};

export const pageTypeFor = (pathname: string): PageType => PAGE_TYPES[pathname] ?? 'not_found';

/** Automated browsers are QA traffic, localhost is internal; reports exclude both. */
export function detectTrafficType(hostname: string, webdriver: boolean): TrafficType {
  if (webdriver) return 'qa';
  if (hostname === 'localhost' || hostname === '127.0.0.1') return 'internal';
  return 'external';
}

/** The one tracker for the page. The app talks only to window.dataLayer; GTM (Stage 5) will read from it. */
export const tracker: Tracker = createTracker({
  dataLayer: (window.dataLayer = window.dataLayer ?? []),
  localStorage: window.localStorage,
  sessionStorage: window.sessionStorage,
  now: () => new Date(),
  uuid: () => crypto.randomUUID(),
  trafficType: detectTrafficType(window.location.hostname, navigator.webdriver === true),
  pageType: () => pageTypeFor(window.location.pathname),
});

export function useTracker() {
  return useSyncExternalStore(tracker.subscribe, tracker.getSnapshot);
}

/**
 * Sets the document title and records one page_view per history entry. The history key
 * makes React re-running the effect harmless, while back/forward navigation still counts.
 */
export function usePageView(title: string) {
  const location = useLocation();
  useEffect(() => {
    document.title = `${title} · AeroPulse Air (demo)`;
    tracker.track({
      name: 'page_view',
      trigger: 'Page displayed',
      dedupeKey: `${location.key}${location.pathname}`,
      params: { page_path: location.pathname, page_title: document.title },
    });
  }, [title, location.key, location.pathname]);
}
