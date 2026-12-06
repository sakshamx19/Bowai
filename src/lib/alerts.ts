import alertConfig from '../config/alerts.json';
import { parseDay, type DayForecast } from './weather';

export type AlertId = 'heavyRain' | 'rainSoon' | 'frost' | 'heat' | 'wind' | 'dry';

export type Alert = {
  id: AlertId;
  priority: number;
  /** Index into the forecast days of the day the card names. */
  dayIndex: number;
  /** Numbers shown on the card ({mm}, {pct}, {t}, {kmh}). */
  values: Record<string, number>;
};

export type AlertConfig = typeof alertConfig;

const firstDay = (days: DayForecast[], n: number, test: (d: DayForecast) => boolean) =>
  days.slice(0, n).findIndex(test);

const r0 = (n: number) => Math.round(n);

/**
 * Turns the daily forecast into at most `maxCards` actions, highest priority first.
 * Thresholds come from config/alerts.json so the KVK can change them without code.
 */
export function runAlerts(days: DayForecast[], cfg: AlertConfig = alertConfig): Alert[] {
  const R = cfg.rules;
  const found: Alert[] = [];
  const add = (id: AlertId, dayIndex: number, values: Record<string, number>) =>
    found.push({ id, priority: R[id].priority, dayIndex, values });

  let i = firstDay(days, R.heavyRain.days, (d) => d.rainMm >= R.heavyRain.minRainMm);
  if (i >= 0) add('heavyRain', i, { mm: r0(days[i].rainMm) });

  i = firstDay(
    days,
    R.rainSoon.days,
    (d) => d.rainMm >= R.rainSoon.minRainMm && (d.rainChance ?? 0) >= R.rainSoon.minChancePct,
  );
  if (i >= 0) add('rainSoon', i, { mm: r0(days[i].rainMm), pct: r0(days[i].rainChance ?? 0) });

  i = firstDay(
    days,
    R.frost.days,
    (d) => d.tMin <= R.frost.maxMinTempC && R.frost.months.includes(parseDay(d.date).getMonth() + 1),
  );
  if (i >= 0) add('frost', i, { t: r0(days[i].tMin) });

  i = firstDay(days, R.heat.days, (d) => d.tMax >= R.heat.minMaxTempC);
  if (i >= 0) add('heat', i, { t: r0(days[i].tMax) });

  i = firstDay(days, R.wind.days, (d) => d.windMax >= R.wind.minWindKmh);
  if (i >= 0) add('wind', i, { kmh: r0(days[i].windMax) });

  const week = days.slice(0, R.dry.days);
  if (week.length === R.dry.days && week.every((d) => d.rainMm < R.dry.maxRainMm)) {
    const hottest = week.reduce((best, d, j) => (d.tMax > week[best].tMax ? j : best), 0);
    if (week[hottest].tMax >= R.dry.minMaxTempC) {
      const total = week.reduce((s, d) => s + d.rainMm, 0);
      add('dry', hottest, { mm: Math.round(total * 10) / 10, t: r0(week[hottest].tMax) });
    }
  }

  return found.sort((a, b) => a.priority - b.priority).slice(0, cfg.maxCards);
}
