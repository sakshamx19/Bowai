// GET /api/climate?lat=25.8&lon=85.4&frostMinC=2 → 10-year monthly normals for the ~10 km cell.
// The phone gets ~1 KB of averages instead of 10 years of daily data.
import { archiveUrl, climateYears, toClimate, type OMArchive } from '../src/shared/openMeteo.js';
import { cellFrom, json, NO_STORE, upstream } from './_util.js';

// Normals change once a year: the phone keeps them a day, the CDN for 30 days.
const CACHE = 'public, max-age=86400, s-maxage=2592000, stale-while-revalidate=86400';

export async function GET(request: Request): Promise<Response> {
  const url = new URL(request.url);
  const cell = cellFrom(url);
  const frostMinC = Number(url.searchParams.get('frostMinC') ?? 2);
  if (!cell || !Number.isFinite(frostMinC) || frostMinC < -10 || frostMinC > 10) {
    return json({ error: 'lat and lon inside India, and frostMinC between -10 and 10, are required' }, 400, NO_STORE);
  }
  const years = climateYears();
  try {
    const climate = toClimate(await upstream<OMArchive>(archiveUrl(cell.lat, cell.lon, years), 9000), years, frostMinC);
    return json(climate, 200, CACHE);
  } catch {
    return json({ error: 'climate service unavailable' }, 502, NO_STORE);
  }
}
