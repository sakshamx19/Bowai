import { describe, expect, it } from 'vitest';
import { computeClimate, type Climate } from './climate';
import { CROPS, scoreCrop, seasonForMonth, suggestCrops, upcomingSowing } from './crops';

const crop = (id: string) => CROPS.find((c) => c.id === id)!;

// A North Indian plains climate (monthly normals), roughly Indo-Gangetic.
const plains: Climate = {
  tMean: [16, 19, 24, 29, 32, 31, 29, 29, 28, 26, 21, 17],
  tMaxMean: [22, 26, 32, 37, 38, 36, 32, 32, 32, 31, 28, 24],
  rain: [12, 12, 8, 10, 40, 160, 300, 280, 200, 50, 5, 5],
  frostDays: [1.5, 0.2, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0.8],
  years: [2016, 2025],
  elevation: 60,
};

describe('season by month', () => {
  it('June–September Kharif, October–January Rabi, February–May Zaid', () => {
    expect([6, 9].map(seasonForMonth)).toEqual(['kharif', 'kharif']);
    expect([10, 12, 1].map(seasonForMonth)).toEqual(['rabi', 'rabi', 'rabi']);
    expect([2, 5].map(seasonForMonth)).toEqual(['zaid', 'zaid']);
  });
});

describe('crop score S = 100 × T × W × L × R', () => {
  it('irrigated wheat on loam: ideal temperature, water covered, March heat risk', () => {
    const s = scoreCrop(crop('wheat'), plains, 'loam', 'irrigated');
    // Season mean of Nov–Mar = (21+17+16+19+24)/5 = 19.4 → ideal (12–22). March max 32 is not above 32 → no heat risk.
    expect(s.factors.map((f) => f.kind)).toEqual(['temp', 'water', 'soil']);
    expect(s.score).toBe(100);
    expect(s.label).toBe('veryGood');
  });

  it('rain-only wheat: (rain ÷ need)^1.3 and the spec example sentence', () => {
    const s = scoreCrop(crop('wheat'), plains, 'loam', 'rainfed');
    const water = s.factors.find((f) => f.kind === 'water')!;
    const rain = 5 + 5 + 12 + 12 + 8; // Nov–Mar
    expect(water.value).toBeCloseTo((rain / 450) ** 1.3, 5);
    expect(water.reason).toEqual({ key: 'reason.water.short', vars: { rain: 42, need: 450 } });
    expect(s.reasons[0].kind).toBe('water'); // the lowest factor is explained first
  });

  it('poor soil 0.55, other soil 0.8', () => {
    expect(scoreCrop(crop('potato'), plains, 'clay', 'irrigated').factors[2].value).toBe(0.55);
    expect(scoreCrop(crop('potato'), plains, 'red', 'irrigated').factors[2].value).toBe(0.8);
  });

  it('frost risk: 2 or more frost days a year in the sensitive months multiplies by 0.8', () => {
    // Mustard frost months Dec–Jan: 0.8 + 1.5 = 2.3 days a year.
    const s = scoreCrop(crop('mustard'), plains, 'loam', 'irrigated');
    expect(s.factors.at(-1)).toMatchObject({ kind: 'risk', value: 0.8, reason: { key: 'reason.risk.frost' } });
  });

  it('rain above the crop maximum is penalised but never below 0.25', () => {
    const wet = { ...plains, rain: plains.rain.map((r) => r * 4) };
    const water = scoreCrop(crop('pearlMillet'), wet, 'sandy', 'rainfed').factors[1];
    expect(water.reason.key).toBe('reason.water.excess');
    expect(water.value).toBeGreaterThanOrEqual(0.25);
    expect(water.value).toBeLessThan(1);
  });

  it('temperature outside the workable range scores 0 → goes to the why-not list', () => {
    const cold = { ...plains, tMean: plains.tMean.map((t) => t - 15) };
    const { top, whyNot } = suggestCrops('kharif', cold, 'loam', 'irrigated');
    expect(top).toEqual([]);
    expect(whyNot.every((x) => x.score < 35 && x.reasons[0].kind === 'temp')).toBe(true);
  });

  it('top list holds at most 5 crops of the chosen season, best first', () => {
    const { top } = suggestCrops('rabi', plains, 'loam', 'irrigated');
    expect(top.length).toBeLessThanOrEqual(5);
    expect(top.every((x) => x.crop.season === 'rabi')).toBe(true);
    expect(top.map((x) => x.score)).toEqual([...top.map((x) => x.score)].sort((a, b) => b - a));
  });
});

describe('climate normals', () => {
  it('averages temperature, totals rain per year and counts frost days', () => {
    const c = computeClimate(
      {
        time: ['2024-01-01', '2024-01-02', '2025-01-01'],
        temperature_2m_max: [20, 18, 22],
        temperature_2m_min: [2, 6, 1],
        precipitation_sum: [4, 0, 6],
      },
      [2024, 2025],
      2,
    );
    expect(c.tMean[0]).toBeCloseTo((11 + 12 + 11.5) / 3);
    expect(c.rain[0]).toBe(5); // 10 mm over 2 years
    expect(c.frostDays[0]).toBe(1); // 2 frost days over 2 years
  });
});

describe('sowing reminders on Home', () => {
  const ids = (g: { crops: { id: string }[] }) => g.crops.map((c) => c.id);

  it('in November: Rabi sowing is on now; nothing else starts within 2 months', () => {
    const g = upcomingSowing(new Date(2026, 10, 15));
    expect(g).toHaveLength(1);
    expect(g[0]).toMatchObject({ month: 11, daysUntil: 0, season: 'rabi' });
    expect(ids(g[0])).toEqual(['wheat', 'chickpea', 'lentil', 'barley']);
  });

  it('in December: counts the days to February sugarcane, across the new year', () => {
    const g = upcomingSowing(new Date(2026, 11, 6));
    expect(g).toEqual([expect.objectContaining({ month: 2, daysUntil: 57, season: 'zaid' })]);
    expect(ids(g[0])).toEqual(['sugarcane']);
  });

  it('in May: Kharif crops of June and July, soonest first', () => {
    const g = upcomingSowing(new Date(2027, 4, 20));
    expect(g.map((x) => [x.month, x.daysUntil])).toEqual([
      [6, 12],
      [7, 42],
    ]);
    expect(ids(g[0])).toEqual(['rice', 'maize', 'cotton', 'pigeonPea']);
  });
});
