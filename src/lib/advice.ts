// Turns forecast + alerts into the words shown on cards, read aloud and shared on WhatsApp.
import { weekdayName, type TKey, type Vars } from '../i18n';
import type { Alert } from './alerts';
import { parseDay, weatherKind, type Forecast } from './weather';

type T = (key: TKey, vars?: Vars) => string;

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

export function speechText(placeName: string, forecast: Forecast, alerts: Alert[], t: T, locale: string) {
  const today = forecast.days[0];
  const lines = [
    t('speak.weather', {
      place: placeName,
      summary: t(`wxToday.${weatherKind(today.code)}` as TKey),
      temp: Math.round(forecast.current.temp),
      pct: today.rainChance ?? 0,
    }),
    t('speak.week'),
  ];
  const stop = t('meta.fullStop');
  if (alerts.length === 0) lines.push(t('week.normal') + stop);
  for (const a of alerts) {
    const x = alertText(a, forecast, t, locale);
    lines.push(`${x.title}${stop} ${x.when}${stop} ${x.reason}${stop}`);
  }
  return lines.join(' ');
}

export function shareText(placeName: string, forecast: Forecast, alerts: Alert[], t: T, locale: string, url: string) {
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
  lines.push('', t('share.actions'));
  if (alerts.length === 0) lines.push(`✅ ${t('week.normal')}`);
  for (const a of alerts) {
    const x = alertText(a, forecast, t, locale);
    lines.push(`⚠️ ${x.title} (${x.when})`);
  }
  lines.push('', t('share.footer', { url }));
  return lines.join('\n');
}
