// Tests for the Vercel functions in /api (kept outside /api so Vercel doesn't deploy them).
import { afterEach, describe, expect, it, vi } from 'vitest';
import { GET as climate } from '../../api/climate';
import { GET as weather } from '../../api/weather';

const omForecast = {
  current: { temperature_2m: 23.1, relative_humidity_2m: 56, wind_speed_10m: 10.6, weather_code: 0 },
  daily: {
    time: ['2026-12-06', '2026-12-07'],
    weather_code: [0, 61],
    temperature_2m_max: [24, 22],
    temperature_2m_min: [14, 12],
    precipitation_sum: [0, null],
    precipitation_probability_max: [0, 70],
    wind_speed_10m_max: [12, 9],
  },
};

function mockFetch(body: unknown, status = 200) {
  const fn = vi.fn(async (_url: string) => new Response(JSON.stringify(body), { status }));
  vi.stubGlobal('fetch', fn);
  return fn;
}
afterEach(() => vi.unstubAllGlobals());

describe('/api/weather', () => {
  it('rounds to the ~10 km cell, maps the forecast and lets the CDN share it', async () => {
    const fetch = mockFetch(omForecast);
    const res = await weather(new Request('https://bowai.test/api/weather?lat=25.8125&lon=85.39861'));
    expect(res.status).toBe(200);
    expect(res.headers.get('cache-control')).toContain('s-maxage=3600');
    const url = new URL(fetch.mock.calls[0][0]);
    expect([url.searchParams.get('latitude'), url.searchParams.get('longitude')]).toEqual(['25.8', '85.4']);
    const body = await res.json();
    expect(body.current).toEqual({ temp: 23.1, humidity: 56, wind: 10.6, code: 0 });
    expect(body.days[1]).toMatchObject({ date: '2026-12-07', rainMm: 0, rainChance: 70 });
  });

  it('keeps the hourly rain for "when will it rain"', async () => {
    const fetch = mockFetch({
      ...omForecast,
      hourly: { time: ['2026-12-06T14:00', '2026-12-06T15:00'], precipitation_probability: [10, 65], precipitation: [0, null] },
    });
    const res = await weather(new Request('https://bowai.test/api/weather?lat=25.8&lon=85.4'));
    const url = new URL(fetch.mock.calls[0][0]);
    expect(url.searchParams.get('hourly')).toBe('precipitation_probability,precipitation');
    expect(url.searchParams.get('forecast_hours')).toBe('54');
    expect((await res.json()).hours).toEqual([
      { time: '2026-12-06T14:00', rainChance: 10, rainMm: 0 },
      { time: '2026-12-06T15:00', rainChance: 65, rainMm: 0 },
    ]);
  });

  it('refuses places outside India and missing coordinates', async () => {
    const fetch = mockFetch(omForecast);
    expect((await weather(new Request('https://bowai.test/api/weather?lat=51.5&lon=-0.1'))).status).toBe(400);
    expect((await weather(new Request('https://bowai.test/api/weather'))).status).toBe(400);
    expect(fetch).not.toHaveBeenCalled();
  });

  it('reports Open-Meteo failures as 502 and never caches them', async () => {
    mockFetch({ reason: 'limit' }, 429);
    const res = await weather(new Request('https://bowai.test/api/weather?lat=28.6&lon=77.2'));
    expect(res.status).toBe(502);
    expect(res.headers.get('cache-control')).toBe('no-store');
  });
});

describe('/api/climate', () => {
  it('returns monthly normals, not the daily data', async () => {
    mockFetch({
      elevation: 52,
      daily: {
        time: ['2024-01-01', '2025-01-01'],
        temperature_2m_max: [20, 22],
        temperature_2m_min: [1, 5],
        precipitation_sum: [4, 6],
      },
    });
    const res = await climate(new Request('https://bowai.test/api/climate?lat=25.8&lon=85.4&frostMinC=2'));
    expect(res.status).toBe(200);
    expect(res.headers.get('cache-control')).toContain('s-maxage=2592000');
    const body = await res.json();
    expect(body.tMean).toHaveLength(12);
    expect(body.elevation).toBe(52);
    expect(body.frostDays[0]).toBe(0.1); // 1 frost day over 10 years
  });

  it('rejects a silly frost threshold', async () => {
    mockFetch({});
    expect((await climate(new Request('https://bowai.test/api/climate?lat=25.8&lon=85.4&frostMinC=99'))).status).toBe(400);
  });
});
