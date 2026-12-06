import { forecastUrl, toCell, toForecast, type Forecast, type OMForecast } from '../shared/openMeteo';
import { getJSON, qs, viaApi } from './http';
import { load, loadEntry, remove, saveEntry } from './storage';

export type { DayForecast, Forecast, HourForecast } from '../shared/openMeteo';

/** Forecast for the farm's ~10 km cell, via /api/weather (shared, cached per cell). */
export async function fetchForecast(place: { lat: number; lon: number }): Promise<Forecast> {
  const { lat, lon } = toCell(place.lat, place.lon);
  return viaApi(`/api/weather?${qs({ lat, lon })}`, async () => toForecast(await getJSON<OMForecast>(forecastUrl(lat, lon))));
}

type Cached = { fetchedAt: number; forecast: Forecast };
// One saved forecast per ~10 km cell, so every saved place still has weather offline.
const CACHE = 'forecasts';
const LEGACY = 'forecast'; // one forecast only, from before places could be saved
const keyFor = (p: { lat: number; lon: number }) => {
  const c = toCell(p.lat, p.lon);
  return `${c.lat},${c.lon}`;
};

export function readCachedForecast(place: { lat: number; lon: number }): Cached | null {
  const key = keyFor(place);
  const c = loadEntry<Cached>(CACHE, key);
  if (c) return c;
  const old = load<Cached & { key: string }>(LEGACY);
  return old?.key === key ? { fetchedAt: old.fetchedAt, forecast: old.forecast } : null;
}

export function writeCachedForecast(place: { lat: number; lon: number }, forecast: Forecast, fetchedAt: number) {
  saveEntry(CACHE, keyFor(place), { fetchedAt, forecast } satisfies Cached);
  remove(LEGACY);
}

export type WeatherKind = 'clear' | 'partly' | 'cloudy' | 'fog' | 'drizzle' | 'rain' | 'heavyRain' | 'storm' | 'snow';

/** WMO weather code → one of a few plain words. */
export function weatherKind(code: number): WeatherKind {
  if (code === 0) return 'clear';
  if (code <= 2) return 'partly';
  if (code === 3) return 'cloudy';
  if (code === 45 || code === 48) return 'fog';
  if (code >= 51 && code <= 57) return 'drizzle';
  if (code === 65 || code === 67 || code === 82) return 'heavyRain';
  if ((code >= 61 && code <= 67) || (code >= 80 && code <= 82)) return 'rain';
  if ((code >= 71 && code <= 77) || code === 85 || code === 86) return 'snow';
  if (code >= 95) return 'storm';
  return 'cloudy';
}

/** Parse YYYY-MM-DD as a local date (no UTC shift). */
export function parseDay(date: string): Date {
  const [y, m, d] = date.split('-').map(Number);
  return new Date(y, m - 1, d);
}
