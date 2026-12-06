import appConfig from '../config/app.json';
import { getJSON, qs, round } from './http';
import { load, save } from './storage';
import { stateCodeFromIso, stateCodeFromName } from './states';
import { hasDevanagari, toLatin } from './translit';

export type Place = {
  lat: number;
  lon: number;
  name: string;
  district?: string;
  state?: string;
  /** ISO 3166-2:IN state code without "IN-", e.g. "DL", "HP". */
  stateCode?: string;
};

const KEY = 'place';
const SAVED = 'places';
export const MAX_SAVED_PLACES = 5;

export function loadPlace(): Place | null {
  return load<Place>(KEY);
}

/** Same farm: within about 1 km. */
export const samePlace = (a: { lat: number; lon: number }, b: { lat: number; lon: number }) =>
  Math.abs(a.lat - b.lat) < 0.01 && Math.abs(a.lon - b.lon) < 0.01;

/** Puts a place first in the saved list, replacing an earlier copy of it. */
export function withPlace(list: Place[], place: Place, max = MAX_SAVED_PLACES): Place[] {
  return [place, ...list.filter((p) => !samePlace(p, place))].slice(0, max);
}

/** Places the farmer has used (home village, farm, a relative's farm), newest first. */
export function loadSavedPlaces(): Place[] {
  const list = load<Place[]>(SAVED);
  if (Array.isArray(list)) return list;
  const current = loadPlace();
  return current ? [current] : [];
}

/** Makes this the farm the app shows, and remembers it for one-tap switching later. */
export function savePlace(place: Place): void {
  save(KEY, place);
  save(SAVED, withPlace(loadSavedPlaces(), place));
}

export function forgetPlace(place: Place): Place[] {
  const list = loadSavedPlaces().filter((p) => !samePlace(p, place));
  save(SAVED, list);
  return list;
}

/** Servers only ever get coordinates rounded to ~1 km (2 decimals). */
export function coarse(place: { lat: number; lon: number }) {
  return { lat: round(place.lat, 2), lon: round(place.lon, 2) };
}

export function inPilotDistrict(place: { lat: number; lon: number }): boolean {
  const b = appConfig.pilotDistrict.bbox;
  return place.lat >= b.south && place.lat <= b.north && place.lon >= b.west && place.lon <= b.east;
}

/** The state code we already know for a place, from when it was picked or from its state name. */
export function knownStateCode(place: Place): string | null {
  return place.stateCode ?? stateCodeFromName(place.state);
}

/**
 * pilot   — the pilot district (KVK-reviewed crop table)
 * region  — a covered North Indian state: suggestions shown as a general estimate
 * outside — no crop suggestions yet
 */
export type Coverage = 'pilot' | 'region' | 'outside';

export function cropCoverage(place: Place, stateCode: string | null): Coverage {
  if (inPilotDistrict(place)) return 'pilot';
  return stateCode && appConfig.cropCoverage.states.includes(stateCode) ? 'region' : 'outside';
}

export function getGpsPosition(): Promise<{ lat: number; lon: number }> {
  return new Promise((resolve, reject) => {
    if (!('geolocation' in navigator)) return reject(new Error('unsupported'));
    navigator.geolocation.getCurrentPosition(
      (pos) => resolve({ lat: pos.coords.latitude, lon: pos.coords.longitude }),
      (err) => reject(err),
      { enableHighAccuracy: false, timeout: 15_000, maximumAge: 10 * 60_000 },
    );
  });
}

type OMResult = {
  name: string;
  latitude: number;
  longitude: number;
  admin1?: string;
  admin2?: string;
  country_code?: string;
};

type NominatimAddress = Partial<
  Record<
    'village' | 'hamlet' | 'town' | 'city' | 'suburb' | 'county' | 'state_district' | 'state' | 'ISO3166-2-lvl4',
    string
  >
>;
type NominatimResult = { lat: string; lon: string; name?: string; address?: NominatimAddress };

function fromNominatim(r: NominatimResult, fallbackName = ''): Place {
  const a = r.address ?? {};
  return {
    lat: Number(r.lat),
    lon: Number(r.lon),
    name: a.village || a.hamlet || a.town || a.city || a.suburb || r.name || a.county || fallbackName,
    district: a.state_district || a.county,
    state: a.state,
    stateCode: stateCodeFromIso(a['ISO3166-2-lvl4']) ?? stateCodeFromName(a.state) ?? undefined,
  };
}

async function openMeteoSearch(q: string, lang: string): Promise<Place[]> {
  const r = await getJSON<{ results?: OMResult[] }>(
    'https://geocoding-api.open-meteo.com/v1/search?' +
      qs({ name: q, count: 10, language: lang, format: 'json', countryCode: 'IN' }),
  );
  return (r.results ?? [])
    .filter((x) => x.country_code === 'IN')
    .map((x) => ({
      lat: x.latitude,
      lon: x.longitude,
      name: x.name,
      district: x.admin2,
      state: x.admin1,
      stateCode: stateCodeFromName(x.admin1) ?? undefined,
    }));
}

async function nominatimSearch(q: string, lang: string): Promise<Place[]> {
  const r = await getJSON<NominatimResult[]>(
    'https://nominatim.openstreetmap.org/search?' +
      qs({ q, countrycodes: 'in', format: 'jsonv2', addressdetails: 1, limit: 8, 'accept-language': lang }),
  );
  return r.map((x) => fromNominatim(x));
}

/** Same place from two sources: within ~2 km and the same district (or same name). */
function dedupe(places: Place[]): Place[] {
  const out: Place[] = [];
  for (const p of places) {
    const dup = out.some(
      (o) => Math.abs(o.lat - p.lat) < 0.02 && Math.abs(o.lon - p.lon) < 0.02,
    );
    if (!dup) out.push(p);
  }
  return out;
}

/**
 * Finds Indian villages and towns typed in Hindi or English.
 * - Open-Meteo geocoding finds villages by their English spelling.
 * - For Hindi input, also search the Latin spelling (महुआ → mahua) and OpenStreetMap
 *   Nominatim, because many small villages have no Hindi name in either geocoder.
 * Places inside the pilot district come first. Throws only if every lookup failed.
 */
export async function searchPlaces(query: string, lang: string): Promise<Place[]> {
  const q = query.trim();
  if (q.length < 2) return [];

  const lookups = [openMeteoSearch(q, lang)];
  if (hasDevanagari(q)) lookups.push(openMeteoSearch(toLatin(q), lang), nominatimSearch(q, lang));
  let lists = await Promise.all(lookups.map((p) => p.catch(() => null)));

  if (!hasDevanagari(q) && lists[0]?.length === 0) {
    lists = [await nominatimSearch(q, lang).catch(() => null)];
  }
  if (lists.every((l) => l === null)) throw new Error('search failed');

  const found = dedupe(lists.flatMap((l) => l ?? []));
  const pilot = found.filter(inPilotDistrict);
  return [...pilot, ...found.filter((p) => !inPilotDistrict(p))].slice(0, 10);
}

export async function reverseGeocode(lat: number, lon: number, lang: string, fallbackName: string): Promise<Place> {
  const c = coarse({ lat, lon });
  try {
    const r = await getJSON<NominatimResult>(
      'https://nominatim.openstreetmap.org/reverse?' +
        qs({ lat: c.lat, lon: c.lon, format: 'jsonv2', zoom: 14, 'accept-language': lang }),
    );
    return { ...fromNominatim(r, fallbackName), lat, lon };
  } catch {
    return { lat, lon, name: fallbackName };
  }
}

/** For a saved place whose state we cannot tell from its name: ask OpenStreetMap. */
export async function lookupStateCode(place: Place): Promise<string | null> {
  const c = coarse(place);
  const r = await getJSON<NominatimResult>(
    'https://nominatim.openstreetmap.org/reverse?' + qs({ lat: c.lat, lon: c.lon, format: 'jsonv2', zoom: 5 }),
  );
  return stateCodeFromIso(r.address?.['ISO3166-2-lvl4']) ?? stateCodeFromName(r.address?.state);
}
