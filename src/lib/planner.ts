// Planning help built from the forecast: when it will rain today and tomorrow,
// and the best day in the next few days to spray.
import alertConfig from '../config/alerts.json';
import type { DayForecast, HourForecast } from './weather';

export type PlannerConfig = Pick<typeof alertConfig, 'sprayDay' | 'rainTiming'>;

// ---- When will it rain ----

export type DayPart = 'morning' | 'afternoon' | 'evening' | 'night';
export const DAY_PARTS: DayPart[] = ['morning', 'afternoon', 'evening', 'night'];

/** Farmers' parts of the day. Night runs from 8 pm to 5 am, so hours before 5 am belong to the night before. */
const PART_STARTS: [DayPart, number][] = [
  ['night', 20],
  ['evening', 16],
  ['afternoon', 11],
  ['morning', 5],
];

export type RainBlock = {
  /** 0 = today, 1 = tomorrow. */
  day: 0 | 1;
  part: DayPart;
  /** Highest hourly chance of rain in this part of the day, %. */
  chance: number;
  /** Total rain expected, mm. */
  mm: number;
};

const pad = (n: number) => String(n).padStart(2, '0');
export const isoDate = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const addDays = (d: Date, n: number) => new Date(d.getFullYear(), d.getMonth(), d.getDate() + n);

/**
 * Groups the hourly forecast into parts of today and tomorrow, from the current hour on.
 * Parts already over are left out; a part under way counts only its remaining hours.
 */
export function rainTiming(hours: HourForecast[] | undefined, now = new Date()): RainBlock[] {
  if (!hours?.length) return [];
  const nowHour = `${isoDate(now)}T${pad(now.getHours())}:00`;
  const dayOf = new Map([
    [isoDate(now), 0 as const],
    [isoDate(addDays(now, 1)), 1 as const],
  ]);

  const blocks = new Map<string, RainBlock>();
  for (const h of hours) {
    if (h.time < nowHour) continue;
    const [date, time] = h.time.split('T');
    const hour = Number(time.slice(0, 2));
    // 2 am on Tuesday is Monday night.
    const partDate = hour < 5 ? isoDate(addDays(new Date(`${date}T12:00`), -1)) : date;
    const day = dayOf.get(partDate);
    if (day === undefined) continue;
    const part = PART_STARTS.find(([, start]) => hour >= start)?.[0] ?? 'night';

    const key = `${day}-${part}`;
    const b = blocks.get(key) ?? { day, part, chance: 0, mm: 0 };
    b.chance = Math.max(b.chance, h.rainChance ?? 0);
    b.mm = Math.round((b.mm + h.rainMm) * 10) / 10;
    blocks.set(key, b);
  }
  return [...blocks.values()].sort((a, b) => a.day - b.day || DAY_PARTS.indexOf(a.part) - DAY_PARTS.indexOf(b.part));
}

/**
 * The one line to say about rain: the first part of the day where rain is likely,
 * otherwise the wettest part if rain is at least possible, otherwise null (rain unlikely).
 */
export function rainHeadline(blocks: RainBlock[], cfg: PlannerConfig = alertConfig): RainBlock | null {
  const likely = blocks.find((b) => b.chance >= cfg.rainTiming.likelyPct);
  if (likely) return likely;
  const wettest = blocks.reduce<RainBlock | null>((best, b) => (!best || b.chance > best.chance ? b : best), null);
  return wettest && wettest.chance >= cfg.rainTiming.showPct ? wettest : null;
}

// ---- Best day to spray ----

export type SprayPlan =
  | { ok: true; dayIndex: number; wind: number }
  /** No good day: what blocks most of the days, and how many days were checked. */
  | { ok: false; blocker: 'rain' | 'wind'; daysChecked: number };

export function sprayDay(days: DayForecast[], now = new Date(), cfg: PlannerConfig = alertConfig): SprayPlan {
  const S = cfg.sprayDay;
  const first = now.getHours() >= S.lateHour ? 1 : 0;
  const last = Math.min(S.days, days.length) - 1;
  let rain = 0;
  let wind = 0;

  for (let i = first; i <= last; i++) {
    const d = days[i];
    const next = days[i + 1];
    const rainy =
      d.rainMm >= S.maxRainMm ||
      (d.rainChance ?? 0) >= S.maxRainChancePct ||
      (next != null && next.rainMm >= S.nextDayMaxRainMm);
    const windy = d.windMax >= S.maxWindKmh;
    if (!rainy && !windy) return { ok: true, dayIndex: i, wind: Math.round(d.windMax) };
    if (rainy) rain++;
    if (windy) wind++;
  }
  return { ok: false, blocker: wind > rain ? 'wind' : 'rain', daysChecked: Math.max(0, last - first + 1) };
}
