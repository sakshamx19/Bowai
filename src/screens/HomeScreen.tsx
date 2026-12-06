import {
  CalendarDays, CircleCheck, Clock, CloudRain, CloudRainWind, Droplets, ExternalLink, Flame,
  RefreshCw, Snowflake, Umbrella, Wind, type LucideIcon,
} from 'lucide-react';
import { useMemo } from 'react';
import appConfig from '../config/app.json';
import { InstallCard } from '../components/Install';
import { ListenButton, ShareButton } from '../components/ListenShare';
import { PlaceBar } from '../components/PlaceBar';
import { RainCard, SowingCard, SprayCard } from '../components/Planner';
import { ErrorBox, Loading, OfflineBanner, SectionTitle } from '../components/ui';
import { WeatherIcon } from '../components/WeatherIcon';
import { timeLabel, useI18n, type TKey } from '../i18n';
import { alertText, dayLabel, shareText, speechText, type Plan } from '../lib/advice';
import { runAlerts, type Alert, type AlertId } from '../lib/alerts';
import { upcomingSowing } from '../lib/crops';
import { useForecast, useStateCode } from '../lib/hooks';
import { cropCoverage, type Place } from '../lib/location';
import { rainTiming, sprayDay } from '../lib/planner';
import { weatherKind, type Forecast } from '../lib/weather';

const ALERT_ICONS: Record<AlertId, LucideIcon> = {
  heavyRain: CloudRainWind,
  rainSoon: CloudRain,
  frost: Snowflake,
  heat: Flame,
  wind: Wind,
  dry: Droplets,
};

const r0 = Math.round;

function TodayCard({ forecast }: { forecast: Forecast }) {
  const { t } = useI18n();
  const today = forecast.days[0];
  const kind = weatherKind(today.code);
  const stats: [LucideIcon, string, string][] = [
    [Umbrella, t('weather.rainChance'), today.rainChance == null ? '–' : `${today.rainChance}%`],
    [Droplets, t('weather.humidity'), `${r0(forecast.current.humidity)}%`],
    [Wind, t('weather.wind'), `${r0(forecast.current.wind)} km/h`],
  ];
  return (
    <section className="card" aria-labelledby="today-title">
      <h2 id="today-title" className="text-lg font-semibold text-stone-700">
        {t('weather.today')}
      </h2>
      <div className="mt-2 flex items-center gap-4">
        <WeatherIcon kind={kind} className="size-16" />
        <div>
          <div className="flex items-baseline gap-2">
            <span className="text-5xl font-extrabold tabular-nums leading-none">{r0(forecast.current.temp)}°</span>
            <span className="text-lg font-semibold">{t(`wx.${kind}` as TKey)}</span>
          </div>
          <div className="mt-1 text-base text-stone-700 tabular-nums">
            {t('weather.maxMin', { max: r0(today.tMax), min: r0(today.tMin) })}
          </div>
        </div>
      </div>
      <p className="mt-3 text-xl font-semibold text-green-900">{t(`wxToday.${kind}` as TKey)}</p>
      {/* Column flow over two shared rows keeps the three values on one line even when a label wraps. */}
      <dl className="mt-3 grid grid-flow-col grid-cols-3 grid-rows-[auto_auto] gap-x-2 border-t border-stone-200 pt-3">
        {stats.map(([Icon, label, value]) => [
          <dt key={`${label}-dt`} className="flex items-start gap-1 text-base leading-snug text-stone-600">
            <Icon className="mt-0.5 size-4 shrink-0" aria-hidden />
            <span>{label}</span>
          </dt>,
          <dd key={`${label}-dd`} className="self-end whitespace-nowrap text-xl font-bold tabular-nums">
            {value}
          </dd>,
        ])}
      </dl>
    </section>
  );
}

function AlertCard({ alert, forecast }: { alert: Alert; forecast: Forecast }) {
  const { t, info } = useI18n();
  const x = alertText(alert, forecast, t, info.locale);
  const Icon = ALERT_ICONS[alert.id];
  return (
    <li className="card border-l-8 border-amber-500 bg-amber-50">
      <div className="flex gap-3">
        <span className="grid size-11 shrink-0 place-items-center rounded-full bg-amber-200 text-amber-900">
          <Icon className="size-6" aria-hidden />
        </span>
        <div className="min-w-0">
          <p className="text-lg font-bold leading-snug">{x.title}</p>
          <p className="mt-1 flex items-center gap-1.5 font-semibold text-amber-950">
            <CalendarDays className="size-5 shrink-0" aria-hidden />
            {x.when}
          </p>
          <p className="mt-1 text-stone-700">
            <span className="font-semibold">{t('week.why')}</span> {x.reason}
          </p>
        </div>
      </div>
    </li>
  );
}

function WeekActions({ alerts, forecast, plan }: { alerts: Alert[]; forecast: Forecast; plan: Plan }) {
  const { t } = useI18n();
  return (
    <section>
      <SectionTitle>{t('week.title')}</SectionTitle>
      <div className="space-y-3">
        {alerts.length ? (
          <ol className="space-y-3">
            {alerts.map((a) => (
              <AlertCard key={a.id} alert={a} forecast={forecast} />
            ))}
          </ol>
        ) : (
          <div className="card flex gap-3 border-l-8 border-green-700 bg-green-50">
            <CircleCheck className="size-8 shrink-0 text-green-700" aria-hidden />
            <div>
              <p className="text-lg font-bold">{t('week.normal')}</p>
              <p className="text-stone-700">{t('week.normalDetail')}</p>
            </div>
          </div>
        )}
        <SprayCard plan={plan.spray} forecast={forecast} />
      </div>
    </section>
  );
}

/** Sowing reminders from the crop table, only where crop suggestions are shown at all. */
function Sowing({ place }: { place: Place }) {
  const state = useStateCode(place);
  const groups = useMemo(() => upcomingSowing(), []);
  if (state.status !== 'ok' || cropCoverage(place, state.code) === 'outside') return null;
  return <SowingCard groups={groups} />;
}

function SevenDays({ forecast }: { forecast: Forecast }) {
  const { t, info } = useI18n();
  const rows = forecast.days.slice(1, 8);
  if (!rows.length) return null;
  return (
    <section>
      <SectionTitle>{t('weather.next7')}</SectionTitle>
      <ul className="card divide-y divide-stone-200 py-0">
        {rows.map((d, j) => {
          const kind = weatherKind(d.code);
          return (
            <li key={d.date} className="grid grid-cols-[3.25rem_2rem_1fr_auto] items-center gap-x-2 py-3">
              <span className="font-bold">{dayLabel(forecast, j + 1, t, info.locale, 'short')}</span>
              <WeatherIcon kind={kind} className="size-8" />
              <span className="min-w-0 font-semibold leading-snug">{t(`wx.${kind}` as TKey)}</span>
              <span className="text-right tabular-nums">
                <span className="text-xl font-bold">{r0(d.tMax)}°</span>{' '}
                <span className="text-lg text-stone-500">{r0(d.tMin)}°</span>
              </span>
              <div className="col-span-3 col-start-2 flex flex-wrap gap-x-4 text-base text-stone-600 tabular-nums">
                <span className="inline-flex items-center gap-1">
                  <Umbrella className="size-4" aria-label={t('weather.rainChance')} />
                  {r0(d.rainMm)} mm · {d.rainChance ?? '–'}%
                </span>
                <span className="inline-flex items-center gap-1">
                  <Wind className="size-4" aria-label={t('weather.wind')} />
                  {r0(d.windMax)} km/h
                </span>
              </div>
            </li>
          );
        })}
      </ul>
    </section>
  );
}

export function HomeScreen({ place, onChangePlace }: { place: Place; onChangePlace: () => void }) {
  const { t, info } = useI18n();
  const w = useForecast(place);
  const alerts = useMemo(() => (w.forecast ? runAlerts(w.forecast.days) : []), [w.forecast]);
  const plan = useMemo<Plan | null>(
    () => (w.forecast ? { rain: rainTiming(w.forecast.hours), spray: sprayDay(w.forecast.days) } : null),
    [w.forecast],
  );
  const siteUrl = `${window.location.origin}${window.location.pathname}`;

  return (
    <div className="space-y-4">
      <PlaceBar place={place} onChange={onChangePlace} />
      {w.offline && <OfflineBanner />}
      {!w.forecast && !w.error && <Loading />}
      {w.error && <ErrorBox text={t('error.weather')} onRetry={w.refresh} />}

      {w.forecast && plan && (
        <>
          <TodayCard forecast={w.forecast} />
          <div className="grid grid-cols-2 gap-3">
            <ListenButton getText={() => speechText(place.name, w.forecast!, alerts, plan, t, info.locale)} />
            <ShareButton getText={() => shareText(place.name, w.forecast!, alerts, plan, t, info.locale, siteUrl)} />
          </div>
          <RainCard blocks={plan.rain} />
          <WeekActions alerts={alerts} forecast={w.forecast} plan={plan} />
          <SevenDays forecast={w.forecast} />
          <Sowing place={place} />
          <InstallCard />

          <div className="flex items-center justify-between gap-3 text-base text-stone-600">
            <span className="inline-flex items-center gap-1.5">
              <Clock className="size-4" aria-hidden />
              {w.fetchedAt && t('weather.updated', { time: timeLabel(w.fetchedAt, info.locale) })}
            </span>
            <button className="btn btn-ghost min-h-12 px-3 text-base" onClick={w.refresh} disabled={w.loading}>
              <RefreshCw className={`size-4 ${w.loading ? 'animate-spin' : ''}`} aria-hidden />
              {t(w.offline ? 'action.retry' : 'action.refresh')}
            </button>
          </div>

          <a className="btn btn-outline w-full text-base" href={appConfig.links.mausamgram} target="_blank" rel="noopener">
            {t('weather.mausamgram')}
            <ExternalLink className="size-4 shrink-0" aria-hidden />
          </a>
          <p className="text-center text-sm">
            <a className="text-stone-600 underline" href={appConfig.links.openMeteo} target="_blank" rel="noopener">
              {t('weather.credit')}
            </a>
          </p>
        </>
      )}
    </div>
  );
}
