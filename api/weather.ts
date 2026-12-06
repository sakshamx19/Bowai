// GET /api/weather?lat=25.8&lon=85.4 → 7-day forecast for the ~10 km cell.
import { forecastUrl, toForecast, type OMForecast } from '../src/shared/openMeteo.js';
import { cellFrom, json, NO_STORE, upstream } from './_util.js';

// The phone keeps it 10 minutes; Vercel's CDN shares it with every farmer in the cell for an hour.
const CACHE = 'public, max-age=600, s-maxage=3600, stale-while-revalidate=3600';

export async function GET(request: Request): Promise<Response> {
  const cell = cellFrom(new URL(request.url));
  if (!cell) return json({ error: 'lat and lon inside India are required' }, 400, NO_STORE);
  try {
    const forecast = toForecast(await upstream<OMForecast>(forecastUrl(cell.lat, cell.lon)));
    return json(forecast, 200, CACHE);
  } catch {
    return json({ error: 'weather service unavailable' }, 502, NO_STORE);
  }
}
