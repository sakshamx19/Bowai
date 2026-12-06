// Open-Meteo requests and the shapes Bowai keeps, shared by the browser and the
// Vercel functions in /api. No imports, so it runs in both places unchanged.

export type DayForecast = {
  date: string; // YYYY-MM-DD, local (Asia/Kolkata)
  code: number; // WMO weather code
  tMax: number;
  tMin: number;
  rainMm: number;
  rainChance: number | null;
  windMax: number; // km/h
};

export type HourForecast = {
  time: string; // YYYY-MM-DDTHH:00, local (Asia/Kolkata)
  rainChance: number | null;
  rainMm: number;
};

export type Forecast = {
  current: { temp: number; humidity: number; wind: number; code: number };
  days: DayForecast[]; // days[0] is today, then 7 more
  /** The next ~2 days hour by hour, for "when will it rain". Missing in forecasts saved by older versions. */
  hours?: HourForecast[];
};

/** Hourly data reaches the end of tomorrow night even when the shared cache is a couple of hours old. */
export const FORECAST_HOURS = 54;

/** Monthly climate normals for one place; index 0 = January. */
export type Climate = {
  tMean: number[]; // mean of (daily max + daily min) / 2, °C
  tMaxMean: number[]; // mean daily max, °C
  rain: number[]; // average total rain in the month, mm
  frostDays: number[]; // average days a year with min <= frostMinC
  years: [number, number];
  elevation: number | null; // metres, of the ~10 km cell
};

const qs = (params: Record<string, string | number>) =>
  new URLSearchParams(Object.entries(params).map(([k, v]) => [k, String(v)])).toString();

export const roundTo = (n: number, decimals: number) => {
  const f = 10 ** decimals;
  return Math.round(n * f) / f;
};

/** ~10 km cell (0.1°): every farmer in a cell shares one forecast and one climate record. */
export const toCell = (lat: number, lon: number) => ({ lat: roundTo(lat, 1), lon: roundTo(lon, 1) });

export const inIndia = (lat: number, lon: number) => lat >= 6 && lat <= 38 && lon >= 68 && lon <= 98;

// ---- 7-day forecast ----

export type OMForecast = {
  current: { temperature_2m: number; relative_humidity_2m: number; wind_speed_10m: number; weather_code: number };
  daily: {
    time: string[];
    weather_code: number[];
    temperature_2m_max: number[];
    temperature_2m_min: number[];
    precipitation_sum: (number | null)[];
    precipitation_probability_max: (number | null)[];
    wind_speed_10m_max: number[];
  };
  hourly?: {
    time: string[];
    precipitation_probability: (number | null)[];
    precipitation: (number | null)[];
  };
};

export function forecastUrl(lat: number, lon: number): string {
  return (
    'https://api.open-meteo.com/v1/forecast?' +
    qs({
      latitude: lat,
      longitude: lon,
      current: 'temperature_2m,relative_humidity_2m,weather_code,wind_speed_10m',
      daily:
        'weather_code,temperature_2m_max,temperature_2m_min,precipitation_sum,precipitation_probability_max,wind_speed_10m_max',
      hourly: 'precipitation_probability,precipitation',
      timezone: 'Asia/Kolkata',
      forecast_days: 8,
      forecast_hours: FORECAST_HOURS,
    })
  );
}

export function toForecast(r: OMForecast): Forecast {
  const d = r.daily;
  const h = r.hourly;
  return {
    current: {
      temp: r.current.temperature_2m,
      humidity: r.current.relative_humidity_2m,
      wind: r.current.wind_speed_10m,
      code: r.current.weather_code,
    },
    days: d.time.map((date, i) => ({
      date,
      code: d.weather_code[i],
      tMax: d.temperature_2m_max[i],
      tMin: d.temperature_2m_min[i],
      rainMm: d.precipitation_sum[i] ?? 0,
      rainChance: d.precipitation_probability_max[i],
      windMax: d.wind_speed_10m_max[i],
    })),
    hours: h
      ? h.time.map((time, i) => ({
          time,
          rainChance: h.precipitation_probability[i],
          rainMm: h.precipitation[i] ?? 0,
        }))
      : [],
  };
}

// ---- 10-year climate normals ----

type Daily = {
  time: string[];
  temperature_2m_max: (number | null)[];
  temperature_2m_min: (number | null)[];
  precipitation_sum: (number | null)[];
};

export type OMArchive = { daily: Daily; elevation?: number };

/** The last 10 complete calendar years. */
export function climateYears(now = new Date()): [number, number] {
  const end = now.getFullYear() - 1;
  return [end - 9, end];
}

export function archiveUrl(lat: number, lon: number, years: [number, number]): string {
  return (
    'https://archive-api.open-meteo.com/v1/archive?' +
    qs({
      latitude: lat,
      longitude: lon,
      start_date: `${years[0]}-01-01`,
      end_date: `${years[1]}-12-31`,
      daily: 'temperature_2m_max,temperature_2m_min,precipitation_sum',
      timezone: 'Asia/Kolkata',
    })
  );
}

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

  const r1 = (x: number) => Math.round(x * 10) / 10;
  return {
    tMean: sumT.map((s, m) => (countT[m] ? r1(s / countT[m]) : NaN)),
    tMaxMean: sumMax.map((s, m) => (countT[m] ? r1(s / countT[m]) : NaN)),
    rain: rain.map((r) => r1(r / nYears)),
    frostDays: frost.map((f) => r1(f / nYears)),
    years,
    elevation,
  };
}

export const toClimate = (r: OMArchive, years: [number, number], frostMinC: number) =>
  computeClimate(r.daily, years, frostMinC, r.elevation ?? null);
