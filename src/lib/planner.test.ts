import { describe, expect, it } from 'vitest';
import { rainHeadline, rainTiming, sprayDay } from './planner';
import type { DayForecast, HourForecast } from './weather';

const pad = (n: number) => String(n).padStart(2, '0');

/** Hourly rows from 2026-12-06 00:00 for `n` hours, with the given chance/mm at chosen hours. */
function hours(n: number, wet: Record<number, [number, number]> = {}): HourForecast[] {
  return Array.from({ length: n }, (_, i) => {
    const d = new Date(2026, 11, 6, i);
    const [chance, mm] = wet[i] ?? [0, 0];
    return {
      time: `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:00`,
      rainChance: chance,
      rainMm: mm,
    };
  });
}

describe('when will it rain', () => {
  const at = (h: number) => new Date(2026, 11, 6, h, 30);

  it('splits today and tomorrow into morning, afternoon, evening and night', () => {
    const b = rainTiming(hours(54), at(6));
    expect(b.map((x) => `${x.day}-${x.part}`)).toEqual([
      '0-morning', '0-afternoon', '0-evening', '0-night',
      '1-morning', '1-afternoon', '1-evening', '1-night',
    ]);
  });

  it('leaves out parts of the day that are over', () => {
    const b = rainTiming(hours(54), at(17));
    expect(b.filter((x) => x.day === 0).map((x) => x.part)).toEqual(['evening', 'night']);
  });

  it('counts the hours after midnight as the night before', () => {
    // 02:00 on 7 Dec belongs to tonight (6 Dec); 02:00 on 8 Dec to tomorrow night.
    const b = rainTiming(hours(54, { 26: [80, 4], 50: [90, 6] }), at(6));
    expect(b.find((x) => x.day === 0 && x.part === 'night')).toMatchObject({ chance: 80, mm: 4 });
    expect(b.find((x) => x.day === 1 && x.part === 'night')).toMatchObject({ chance: 90, mm: 6 });
  });

  it('takes the highest chance and adds up the rain in each part', () => {
    const b = rainTiming(hours(54, { 17: [40, 1.2], 18: [70, 2.5] }), at(6));
    expect(b.find((x) => x.day === 0 && x.part === 'evening')).toEqual({ day: 0, part: 'evening', chance: 70, mm: 3.7 });
  });

  it('works with forecasts saved before hourly data existed', () => {
    expect(rainTiming(undefined, at(6))).toEqual([]);
  });

  it('names the first likely part, else the wettest possible one, else nothing', () => {
    const likely = rainTiming(hours(54, { 13: [35, 0], 30: [60, 3], 40: [90, 9] }), at(6));
    expect(rainHeadline(likely)).toMatchObject({ day: 1, part: 'morning', chance: 60 });

    const possible = rainTiming(hours(54, { 13: [35, 0], 40: [45, 1] }), at(6));
    expect(rainHeadline(possible)).toMatchObject({ day: 1, part: 'evening', chance: 45 });

    const dry = rainTiming(hours(54, { 13: [20, 0] }), at(6));
    expect(rainHeadline(dry)).toBeNull();
  });
});

function days(overrides: Partial<DayForecast>[] = []): DayForecast[] {
  return Array.from({ length: 8 }, (_, i) => ({
    date: `2026-12-${pad(6 + i)}`,
    code: 0,
    tMax: 26,
    tMin: 12,
    rainMm: 0,
    rainChance: 10,
    windMax: 9,
    ...overrides[i],
  }));
}

describe('best day to spray', () => {
  const morning = new Date(2026, 11, 6, 8);
  const evening = new Date(2026, 11, 6, 18);

  it('is today when today is calm and dry', () => {
    expect(sprayDay(days(), morning)).toEqual({ ok: true, dayIndex: 0, wind: 9 });
  });

  it('skips today in the evening', () => {
    expect(sprayDay(days(), evening)).toMatchObject({ ok: true, dayIndex: 1 });
  });

  it('skips rainy, windy days and days before heavy rain', () => {
    const d = days([
      { rainMm: 3 }, // rain today
      { windMax: 22 }, // windy
      {}, // dry, but heavy rain the next day
      { rainMm: 15, rainChance: 90 },
    ]);
    expect(sprayDay(d, morning)).toEqual({ ok: false, blocker: 'rain', daysChecked: 4 });
    const later = days([{ rainMm: 3 }, { windMax: 22 }, { rainChance: 50 }]);
    expect(sprayDay(later, morning)).toMatchObject({ ok: true, dayIndex: 3 });
  });

  it('says wind is the problem when wind blocks most days', () => {
    const d = days([{ windMax: 30 }, { windMax: 28 }, { windMax: 25 }, { rainMm: 4 }]);
    expect(sprayDay(d, morning)).toEqual({ ok: false, blocker: 'wind', daysChecked: 4 });
  });

  it('never picks a day the alerts warn against', () => {
    // rainSoon alert: 5 mm and 60% → must not be a spray day. Wind alert at 25 km/h → same.
    expect(sprayDay(days([{ rainMm: 5, rainChance: 60 }, { windMax: 25 }]), morning)).toMatchObject({ dayIndex: 2 });
  });
});
