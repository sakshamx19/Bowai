import { describe, expect, it } from 'vitest';
import { runAlerts } from './alerts';
import type { DayForecast } from './weather';

// A calm week in March (outside frost months): 30°C max, no rain, light wind.
function week(overrides: Partial<DayForecast>[] = [], start = '2027-03-01'): DayForecast[] {
  const base = new Date(start);
  return Array.from({ length: 8 }, (_, i) => {
    const d = new Date(base);
    d.setDate(base.getDate() + i);
    return {
      date: d.toISOString().slice(0, 10),
      code: 0,
      tMax: 30,
      tMin: 15,
      rainMm: 3, // some rain so the dry-week rule stays quiet
      rainChance: 20,
      windMax: 10,
      ...overrides[i],
    };
  });
}

describe('weekly farm alerts', () => {
  it('shows nothing on a normal week', () => {
    expect(runAlerts(week())).toEqual([]);
  });

  it('heavy rain names the first day with 50 mm or more in the next 3 days', () => {
    const a = runAlerts(week([{}, { rainMm: 62 }]));
    expect(a[0]).toMatchObject({ id: 'heavyRain', dayIndex: 1, values: { mm: 62 } });
  });

  it('heavy rain on day 4 is too far ahead', () => {
    expect(runAlerts(week([{}, {}, {}, { rainMm: 80 }])).map((x) => x.id)).not.toContain('heavyRain');
  });

  it('rain before spraying needs both 5 mm and a 60% chance within 2 days', () => {
    expect(runAlerts(week([{ rainMm: 12, rainChance: 50 }])).map((x) => x.id)).toEqual([]);
    expect(runAlerts(week([{}, { rainMm: 12, rainChance: 80 }]))[0]).toMatchObject({
      id: 'rainSoon',
      dayIndex: 1,
      values: { mm: 12, pct: 80 },
    });
  });

  it('frost fires only in November–February', () => {
    expect(runAlerts(week([{}, { tMin: 2 }], '2027-01-10'))[0]).toMatchObject({ id: 'frost', dayIndex: 1, values: { t: 2 } });
    expect(runAlerts(week([{}, { tMin: 2 }], '2027-03-10')).map((x) => x.id)).not.toContain('frost');
  });

  it('heat and wind thresholds', () => {
    expect(runAlerts(week([{}, {}, { tMax: 41 }]))[0]).toMatchObject({ id: 'heat', dayIndex: 2 });
    expect(runAlerts(week([{ windMax: 30 }]))[0]).toMatchObject({ id: 'wind', dayIndex: 0, values: { kmh: 30 } });
  });

  it('dry hot week: under 2 mm every day and 35°C or more names the hottest day', () => {
    const days = week(Array.from({ length: 8 }, (_, i) => ({ rainMm: 0, tMax: i === 4 ? 38 : 34 })));
    expect(runAlerts(days)[0]).toMatchObject({ id: 'dry', dayIndex: 4, values: { t: 38, mm: 0 } });
  });

  it('shows at most 3 cards, highest priority first', () => {
    const days = week(
      [{ rainMm: 60, rainChance: 90, tMax: 41, windMax: 30 }],
      '2027-03-01',
    );
    expect(runAlerts(days).map((x) => x.id)).toEqual(['heavyRain', 'rainSoon', 'heat']);
  });
});
