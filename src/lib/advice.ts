// Turns forecast + alerts into the words shown on cards, read aloud and shared on WhatsApp.
import { weekdayName, type TKey, type Vars } from '../i18n';
import type { Alert } from './alerts';
import { rainHeadline, type RainBlock, type SprayPlan } from './planner';
import { parseDay, weatherKind, type Forecast } from './weather';

type T = (key: TKey, vars?: Vars) => string;

/** Rain timing and the spray day, worked out once on Home and reused for listening and sharing. */
export type Plan = { rain: RainBlock[]; spray: SprayPlan };

export function dayLabel(forecast: Forecast, i: number, t: T, locale: string, style: 'long' | 'short' = 'long') {
  return i === 0 ? t('weather.todayLabel') : weekdayName(parseDay(forecast.days[i].date), locale, style);
}

export function alertText(a: Alert, forecast: Forecast, t: T, locale: string) {
  const day = dayLabel(forecast, a.dayIndex, t, locale);
  return {
    title: t(`alert.${a.id}.title` as TKey),
    when: t(`alert.${a.id}.when` as TKey, { ...a.values, day }),
    reason: t(`alert.${a.id}.reason` as TKey),
  };
}

/** "Rain possible this evening — 70% chance", "Little chance of rain…", or null without hourly data. */
export function rainText(blocks: RainBlock[], t: T, spoken = false): string | null {
  if (!blocks.length) return null;
  const b = rainHeadline(blocks);
  if (!b) return t('rain.none') + (spoken ? t('meta.fullStop') : '');
  const vars = { when: t(`when.${b.day}.${b.part}` as TKey), pct: b.chance };
  return t(spoken ? 'speak.rain' : 'rain.when', vars);
}

/** Null when there is no day left to judge (an old forecast saved days ago). */
export function sprayText(plan: SprayPlan, forecast: Forecast, t: T, locale: string) {
  if (!plan.ok && plan.daysChecked === 0) return null;
  if (plan.ok) {
    return {
      ok: true as const,
      title: t('spray.title'),
      day: dayLabel(forecast, plan.dayIndex, t, locale),
      detail: t('spray.why', { kmh: plan.wind }),
      tip: t('spray.tip'),
    };
  }
  return {
    ok: false as const,
    title: t('spray.none', { n: plan.daysChecked }),
    detail: t(`spray.none.${plan.blocker}` as TKey),
  };
}

export function speechText(placeName: string, forecast: Forecast, alerts: Alert[], plan: Plan, t: T, locale: string) {
  const today = forecast.days[0];
  const stop = t('meta.fullStop');
  const lines = [
    t('speak.weather', {
      place: placeName,
      summary: t(`wxToday.${weatherKind(today.code)}` as TKey),
      temp: Math.round(forecast.current.temp),
      pct: today.rainChance ?? 0,
    }),
  ];
  const rain = rainText(plan.rain, t, true);
  if (rain) lines.push(rain);

  lines.push(t('speak.week'));
  if (alerts.length === 0) lines.push(t('week.normal') + stop);
  for (const a of alerts) {
    const x = alertText(a, forecast, t, locale);
    lines.push(`${x.title}${stop} ${x.when}${stop} ${x.reason}${stop}`);
  }

  const s = sprayText(plan.spray, forecast, t, locale);
  if (s) lines.push(s.ok ? t('speak.spray', { title: s.title, day: s.day, tip: s.tip }) : t('speak.sprayNone', { text: s.title, reason: s.detail }));
  return lines.join(' ');
}

export function shareText(placeName: string, forecast: Forecast, alerts: Alert[], plan: Plan, t: T, locale: string, url: string) {
  const lines = [`🌾 ${t('share.header', { place: placeName })}`];
  forecast.days.slice(0, 3).forEach((d, i) => {
    lines.push(
      t('share.day', {
        day: dayLabel(forecast, i, t, locale),
        min: Math.round(d.tMin),
        max: Math.round(d.tMax),
        pct: d.rainChance ?? 0,
      }),
    );
  });
  const rain = rainText(plan.rain, t);
  if (rain) lines.push(`🌧️ ${rain}`);

  lines.push('', t('share.actions'));
  if (alerts.length === 0) lines.push(`✅ ${t('week.normal')}`);
  for (const a of alerts) {
    const x = alertText(a, forecast, t, locale);
    lines.push(`⚠️ ${x.title} (${x.when})`);
  }
  const s = sprayText(plan.spray, forecast, t, locale);
  if (s) lines.push(s.ok ? `🧴 ${s.title}: ${s.day}` : `🧴 ${s.title}`);

  lines.push('', t('share.footer', { url }));
  return lines.join('\n');
}
