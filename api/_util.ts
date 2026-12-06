// Helpers for the Vercel functions. The leading underscore keeps Vercel from
// turning this file into an endpoint.
import { inIndia, toCell } from '../src/shared/openMeteo.js';

export const NO_STORE = 'no-store';

/** lat/lon from the query, rounded to the ~10 km cell; null if missing or outside India. */
export function cellFrom(url: URL): { lat: number; lon: number } | null {
  const lat = Number(url.searchParams.get('lat') || NaN);
  const lon = Number(url.searchParams.get('lon') || NaN);
  if (!Number.isFinite(lat) || !Number.isFinite(lon) || !inIndia(lat, lon)) return null;
  return toCell(lat, lon);
}

export function json(body: unknown, status: number, cacheControl: string): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': cacheControl },
  });
}

/** Calls Open-Meteo, giving up before the phone's own 10-second timeout. */
export async function upstream<T>(url: string, timeoutMs = 8000): Promise<T> {
  const res = await fetch(url, { signal: AbortSignal.timeout(timeoutMs) });
  if (!res.ok) throw new Error(`Open-Meteo HTTP ${res.status}`);
  return (await res.json()) as T;
}
