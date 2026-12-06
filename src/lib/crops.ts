import cropTable from '../config/crops.json';
import type { Climate } from './climate';

export type Soil = 'loam' | 'sandy' | 'clay' | 'black' | 'red';
export type Water = 'irrigated' | 'rainfed';
export type Season = 'kharif' | 'rabi' | 'zaid';
export type Label = 'veryGood' | 'good' | 'risky';

export const SOILS: Soil[] = ['loam', 'sandy', 'clay', 'black', 'red'];
export const SEASONS: Season[] = ['kharif', 'rabi', 'zaid'];

export type Crop = {
  id: string;
  name: Record<string, string>;
  season: Season;
  months: number[]; // 1–12, in growing order; months[0] is the sowing month
  idealC: [number, number];
  workableC: [number, number];
  waterMm: number;
  maxRainMm: number | null;
  goodSoils: Soil[];
  poorSoils: Soil[];
  frostMonths: number[];
  heat: { month: number; maxC: number } | null;
};

export type Scoring = typeof cropTable.scoring;
export const CROPS = cropTable.crops as unknown as Crop[];

/** A reason sentence: an i18n key plus the values it needs. */
export type Reason = {
  key:
    | 'reason.temp.ideal' | 'reason.temp.cool' | 'reason.temp.warm' | 'reason.temp.tooCold' | 'reason.temp.tooHot'
    | 'reason.water.irrigated' | 'reason.water.enough' | 'reason.water.short' | 'reason.water.excess'
    | 'reason.soil.good' | 'reason.soil.other' | 'reason.soil.poor'
    | 'reason.risk.frost' | 'reason.risk.heat';
  vars: { t?: number; lo?: number; hi?: number; rain?: number; need?: number; max?: number; soil?: Soil; months?: number[]; month?: number };
};

export type Factor = { kind: 'temp' | 'water' | 'soil' | 'risk'; value: number; reason: Reason };

export type ScoredCrop = {
  crop: Crop;
  score: number; // 0–100
  label: Label | null; // null → "why not" list
  factors: Factor[];
  /** Lowest factors first: the 2–3 reasons shown on the card. */
  reasons: Factor[];
};

/** June–September Kharif, October–January Rabi, February–May Zaid. */
export function seasonForMonth(month: number): Season {
  if (month >= 6 && month <= 9) return 'kharif';
  if (month >= 2 && month <= 5) return 'zaid';
  return 'rabi';
}

const avg = (xs: number[]) => xs.reduce((s, x) => s + x, 0) / xs.length;

function tempFactor(crop: Crop, t: number): Factor {
  const [ilo, ihi] = crop.idealC;
  const [wlo, whi] = crop.workableC;
  const vars = { t: Math.round(t), lo: ilo, hi: ihi };
  if (t >= ilo && t <= ihi) return { kind: 'temp', value: 1, reason: { key: 'reason.temp.ideal', vars } };
  if (t < wlo) return { kind: 'temp', value: 0, reason: { key: 'reason.temp.tooCold', vars } };
  if (t > whi) return { kind: 'temp', value: 0, reason: { key: 'reason.temp.tooHot', vars } };
  if (t < ilo) return { kind: 'temp', value: (t - wlo) / (ilo - wlo), reason: { key: 'reason.temp.cool', vars } };
  return { kind: 'temp', value: (whi - t) / (whi - ihi), reason: { key: 'reason.temp.warm', vars } };
}

function waterFactor(crop: Crop, rain: number, water: Water, s: Scoring): Factor {
  const need = crop.waterMm;
  // For irrigated farms the score ignores rain (Appendix A).
  if (water === 'irrigated') return { kind: 'water', value: 1, reason: { key: 'reason.water.irrigated', vars: { need } } };
  const r = Math.round(rain);
  if (crop.maxRainMm != null && rain > crop.maxRainMm) {
    const value = Math.max(s.minExcessRainFactor, Math.min(1, (rain / need) ** s.rainExponent) * (crop.maxRainMm / rain));
    return { kind: 'water', value, reason: { key: 'reason.water.excess', vars: { rain: r, max: crop.maxRainMm } } };
  }
  const value = Math.min(1, (rain / need) ** s.rainExponent);
  return {
    kind: 'water',
    value,
    reason: { key: value >= 1 ? 'reason.water.enough' : 'reason.water.short', vars: { rain: r, need } },
  };
}

function soilFactor(crop: Crop, soil: Soil, s: Scoring): Factor {
  if (crop.goodSoils.includes(soil)) return { kind: 'soil', value: 1, reason: { key: 'reason.soil.good', vars: { soil } } };
  if (crop.poorSoils.includes(soil)) return { kind: 'soil', value: s.soilPoor, reason: { key: 'reason.soil.poor', vars: { soil } } };
  return { kind: 'soil', value: s.soilOther, reason: { key: 'reason.soil.other', vars: { soil } } };
}

function riskFactors(crop: Crop, c: Climate, s: Scoring): Factor[] {
  const risks: Factor[] = [];
  if (crop.frostMonths.length) {
    const days = crop.frostMonths.reduce((sum, m) => sum + c.frostDays[m - 1], 0);
    if (days >= s.frostDaysPerYear) {
      const months = crop.frostMonths.filter((m) => c.frostDays[m - 1] > 0);
      risks.push({ kind: 'risk', value: s.riskFactor, reason: { key: 'reason.risk.frost', vars: { months } } });
    }
  }
  if (crop.heat) {
    const t = c.tMaxMean[crop.heat.month - 1];
    if (t > crop.heat.maxC) {
      risks.push({
        kind: 'risk',
        value: s.riskFactor,
        reason: { key: 'reason.risk.heat', vars: { month: crop.heat.month, t: Math.round(t) } },
      });
    }
  }
  return risks;
}

/** S = 100 × T × W × L × R */
export function scoreCrop(crop: Crop, c: Climate, soil: Soil, water: Water, s: Scoring = cropTable.scoring): ScoredCrop {
  const seasonT = avg(crop.months.map((m) => c.tMean[m - 1]));
  const seasonRain = crop.months.reduce((sum, m) => sum + c.rain[m - 1], 0);

  const factors = [tempFactor(crop, seasonT), waterFactor(crop, seasonRain, water, s), soilFactor(crop, soil, s), ...riskFactors(crop, c, s)];
  const score = Math.round(100 * factors.reduce((p, f) => p * f.value, 1));

  const L = s.labels;
  const label: Label | null = score >= L.veryGood ? 'veryGood' : score >= L.good ? 'good' : score >= L.risky ? 'risky' : null;

  // Stable sort keeps temperature, water, soil order among equal factors.
  const reasons = [...factors].sort((a, b) => a.value - b.value).slice(0, 3);
  return { crop, score, label, factors, reasons };
}

export function suggestCrops(season: Season, c: Climate, soil: Soil, water: Water, crops: Crop[] = CROPS) {
  const scored = crops
    .filter((crop) => crop.season === season)
    .map((crop) => scoreCrop(crop, c, soil, water))
    .sort((a, b) => b.score - a.score);
  return {
    top: scored.filter((x) => x.label !== null).slice(0, 5),
    whyNot: scored.filter((x) => x.label === null),
  };
}
