import cropTable from '../config/crops.json';
import { getJSON, qs, round } from './http';
import { load, save } from './storage';

/** Monthly climate normals for one place; index 0 = January. */
export type Climate = {
  tMean: number[]; // mean of (daily max + daily min) / 2, °C
  tMaxMean: number[]; // mean daily max, °C
  rain: number[]; // average total rain in the month, mm
  frostDays: number[]; // average days a year with min <= frostMinC
  years: [number, number];
  elevation: number | null; // metres, of the ~10 km cell
};

type Daily = {
  time: string[];
  temperature_2m_max: (number | null)[];
  temperature_2m_min: (number | null)[];
  precipitation_sum: (number | null)[];
};

export function computeClimate(daily: Daily, years: [number, number], frostMinC: number, elevation: number | null = null): Climate {
  const nYears = years[1] - years[0] + 1;
  const sumT = Array(12).fill(0);
  const sumMax = Array(12).fill(0);
  const countT = Array(12).fill(0);
  const rain = Array(12).fill(0);
  const frost = Array(12).fill(0);

  daily.time.forEach((date, i) => {
    const m = Number(date.slice(5, 7)) - 1;
    const hi = daily.temperature_2m_max[i];
    const lo = daily.temperature_2m_min[i];
    const p = daily.precipitation_sum[i];
    if (hi != null && lo != null) {
      sumT[m] += (hi + lo) / 2;
      sumMax[m] += hi;
      countT[m] += 1;
    }
    if (lo != null && lo <= frostMinC) frost[m] += 1;
    if (p != null) rain[m] += p;
  });

  return {
    tMean: sumT.map((s, m) => (countT[m] ? s / countT[m] : NaN)),
    tMaxMean: sumMax.map((s, m) => (countT[m] ? s / countT[m] : NaN)),
    rain: rain.map((r) => r / nYears),
    frostDays: frost.map((f) => f / nYears),
    years,
    elevation,
  };
}

/** The last 10 complete calendar years. */
export function climateYears(now = new Date()): [number, number] {
  const end = now.getFullYear() - 1;
  return [end - 9, end];
}

type Cached = { key: string; climate: Climate };

/**
 * 10 years of daily data from the Open-Meteo archive, reduced to monthly normals
 * and kept on the phone per ~10 km cell. (Later this moves to the /climate server function.)
 */
export async function loadClimate(place: { lat: number; lon: number }): Promise<Climate> {
  const lat = round(place.lat, 1);
  const lon = round(place.lon, 1);
  const years = climateYears();
  const frostMinC = cropTable.scoring.frostMinC;
  const key = `v2,${lat},${lon},${years.join('-')},${frostMinC}`;

  const cached = load<Cached>('climate');
  if (cached?.key === key) return cached.climate;

  const r = await getJSON<{ daily: Daily; elevation?: number }>(
    'https://archive-api.open-meteo.com/v1/archive?' +
      qs({
        latitude: lat,
        longitude: lon,
        start_date: `${years[0]}-01-01`,
        end_date: `${years[1]}-12-31`,
        daily: 'temperature_2m_max,temperature_2m_min,precipitation_sum',
        timezone: 'Asia/Kolkata',
      }),
  );
  const climate = computeClimate(r.daily, years, frostMinC, r.elevation ?? null);
  save('climate', { key, climate } satisfies Cached);
  return climate;
}
