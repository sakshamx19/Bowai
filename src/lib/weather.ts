import { getJSON, qs } from './http';
import { coarse } from './location';
import { load, save } from './storage';

export type DayForecast = {
  date: string; // YYYY-MM-DD, local (Asia/Kolkata)
  code: number; // WMO weather code
  tMax: number;
  tMin: number;
  rainMm: number;
  rainChance: number | null;
  windMax: number; // km/h
};

export type Forecast = {
  current: { temp: number; humidity: number; wind: number; code: number };
  days: DayForecast[]; // days[0] is today, then 7 more
};

type OMForecast = {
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
};

export async function fetchForecast(place: { lat: number; lon: number }): Promise<Forecast> {
  const { lat, lon } = coarse(place);
  const r = await getJSON<OMForecast>(
    'https://api.open-meteo.com/v1/forecast?' +
      qs({
        latitude: lat,
        longitude: lon,
        current: 'temperature_2m,relative_humidity_2m,weather_code,wind_speed_10m',
        daily:
          'weather_code,temperature_2m_max,temperature_2m_min,precipitation_sum,precipitation_probability_max,wind_speed_10m_max',
        timezone: 'Asia/Kolkata',
        forecast_days: 8,
      }),
  );
  const d = r.daily;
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
  };
}

type Cached = { key: string; fetchedAt: number; forecast: Forecast };
const CACHE = 'forecast';
const keyFor = (p: { lat: number; lon: number }) => {
  const c = coarse(p);
  return `${c.lat},${c.lon}`;
};

export function readCachedForecast(place: { lat: number; lon: number }): Cached | null {
  const c = load<Cached>(CACHE);
  return c && c.key === keyFor(place) ? c : null;
}

export function writeCachedForecast(place: { lat: number; lon: number }, forecast: Forecast, fetchedAt: number) {
  save(CACHE, { key: keyFor(place), fetchedAt, forecast } satisfies Cached);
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
