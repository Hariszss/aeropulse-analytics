/**
 * Airports served by the fictional AeroPulse Air network.
 * Only public geographic facts are used (IATA code, city, country, time zone, coordinates).
 * Schedules and prices are generated independently in flights.ts.
 */
export interface Airport {
  code: string;
  city: string;
  country: string;
  timeZone: string;
  lat: number;
  lon: number;
}

export const AIRPORTS: readonly Airport[] = [
  { code: 'AMS', city: 'Amsterdam', country: 'Netherlands', timeZone: 'Europe/Amsterdam', lat: 52.3105, lon: 4.7683 },
  { code: 'ATH', city: 'Athens', country: 'Greece', timeZone: 'Europe/Athens', lat: 37.9364, lon: 23.9445 },
  { code: 'BCN', city: 'Barcelona', country: 'Spain', timeZone: 'Europe/Madrid', lat: 41.2974, lon: 2.0833 },
  { code: 'BER', city: 'Berlin', country: 'Germany', timeZone: 'Europe/Berlin', lat: 52.3667, lon: 13.5033 },
  { code: 'LIS', city: 'Lisbon', country: 'Portugal', timeZone: 'Europe/Lisbon', lat: 38.7742, lon: -9.1342 },
  { code: 'LHR', city: 'London', country: 'United Kingdom', timeZone: 'Europe/London', lat: 51.47, lon: -0.4543 },
  { code: 'CDG', city: 'Paris', country: 'France', timeZone: 'Europe/Paris', lat: 49.0097, lon: 2.5479 },
  { code: 'FCO', city: 'Rome', country: 'Italy', timeZone: 'Europe/Rome', lat: 41.8003, lon: 12.2389 },
  { code: 'SKG', city: 'Thessaloniki', country: 'Greece', timeZone: 'Europe/Athens', lat: 40.5197, lon: 22.9709 },
  { code: 'ZRH', city: 'Zurich', country: 'Switzerland', timeZone: 'Europe/Zurich', lat: 47.4647, lon: 8.5492 },
];

const BY_CODE = new Map(AIRPORTS.map((a) => [a.code, a]));

export function findAirport(code: string): Airport | undefined {
  return BY_CODE.get(code);
}

export function getAirport(code: string): Airport {
  const airport = BY_CODE.get(code);
  if (!airport) throw new Error(`Unknown airport code: ${code}`);
  return airport;
}

/** Great-circle distance in kilometres (haversine formula). */
export function distanceKm(a: Airport, b: Airport): number {
  const R = 6371;
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const dLat = toRad(b.lat - a.lat);
  const dLon = toRad(b.lon - a.lon);
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(toRad(a.lat)) * Math.cos(toRad(b.lat)) * Math.sin(dLon / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(h));
}
