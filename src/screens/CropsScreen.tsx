import { CalendarDays, Check, ChevronDown, CircleCheck, Droplets, Info, Layers, Mountain, Phone, Thermometer, TriangleAlert, type LucideIcon } from 'lucide-react';
import { useState, type ReactNode } from 'react';
import appConfig from '../config/app.json';
import { PlaceBar } from '../components/PlaceBar';
import { ErrorBox, Loading, SectionTitle } from '../components/ui';
import { joinList, monthName, useI18n, type TKey } from '../i18n';
import { SEASONS, SOILS, seasonForMonth, suggestCrops, type Crop, type Factor, type Label, type Season, type Soil, type Water } from '../lib/crops';
import { useClimate, useStateCode } from '../lib/hooks';
import { cropCoverage, type Coverage, type Place } from '../lib/location';
import { routeParam } from '../lib/route';
import { load, save } from '../lib/storage';

const FACTOR_ICONS: Record<Factor['kind'], LucideIcon> = { temp: Thermometer, water: Droplets, soil: Layers, risk: TriangleAlert };

const LABEL_STYLE: Record<Label, [string, LucideIcon]> = {
  veryGood: ['bg-green-700 text-white', CircleCheck],
  good: ['bg-lime-200 text-lime-950', Check],
  risky: ['bg-amber-200 text-amber-950', TriangleAlert],
};

function useT() {
  const { t, info, lang } = useI18n();
  const district = (appConfig.pilotDistrict.name as Record<string, string>)[lang] ?? appConfig.pilotDistrict.name.hi;
  const reasonText = (f: Factor) => {
    const v = f.reason.vars;
    return t(f.reason.key, {
      ...(v as Record<string, number>),
      ...(v.soil ? { soil: t(`soil.${v.soil}` as TKey) } : {}),
      ...(v.month ? { month: monthName(v.month, info.locale) } : {}),
      ...(v.months ? { months: joinList(v.months.map((m) => monthName(m, info.locale)), t('list.and')) } : {}),
    });
  };
  /** Local name first, then English: गेहूं (Wheat). */
  const cropName = (c: Crop) => `${c.name[appConfig.localLanguage]} (${c.name.en})`;
  return { t, info, district, reasonText, cropName };
}

function Choice<T extends string>({ value, current, onPick, children }: { value: T; current: T | null; onPick: (v: T) => void; children: ReactNode }) {
  const on = value === current;
  return (
    <button
      aria-pressed={on}
      onClick={() => onPick(value)}
      className={`min-h-12 rounded-xl border-2 px-4 py-1 text-lg font-semibold ${
        on ? 'border-green-800 bg-green-800 text-white' : 'border-stone-400 bg-white text-stone-900 active:bg-stone-100'
      }`}
    >
      {children}
    </button>
  );
}

/** Disclaimer plus who to call: the pilot district's KVK, or elsewhere the Kisan Call Centre. */
function KvkBox({ coverage }: { coverage: Coverage }) {
  const { t, district } = useT();
  const phone = appConfig.kvk.phone;
  const kcc = appConfig.helplines.kcc;
  return (
    <div className="card mt-6 bg-stone-50">
      <p className="flex items-start gap-2 font-semibold">
        <Info className="mt-1 size-5 shrink-0 text-green-800" aria-hidden />
        {t('crops.disclaimer')}
      </p>
      {coverage === 'region' ? (
        <>
          <p className="mt-2 text-stone-700">{t('crops.askDistrictKvk')}</p>
          <a className="btn btn-primary mt-3 w-full" href={`tel:${kcc.phone}`}>
            <Phone className="size-5" aria-hidden />
            <span>
              {t('help.kcc')} · <span className="whitespace-nowrap tabular-nums">{kcc.display}</span>
            </span>
          </a>
        </>
      ) : phone ? (
        <a className="btn btn-primary mt-3 w-full" href={`tel:${phone}`}>
          <Phone className="size-5" aria-hidden />
          <span>
            {t('crops.callKvk')} · <span className="whitespace-nowrap tabular-nums">{phone}</span>
          </span>
        </a>
      ) : (
        <p className="mt-2 text-stone-700">
          {t('help.kvk', { district })}: {t('help.kvkMissing')}
        </p>
      )}
    </div>
  );
}

export function CropsScreen({ place, onChangePlace }: { place: Place; onChangePlace: () => void }) {
  const { t, info, reasonText, cropName } = useT();
  // A sowing reminder on Home opens this tab on its season (#/crops?season=zaid).
  const [season, setSeason] = useState<Season>(() => {
    const asked = routeParam('season') as Season | null;
    return asked && SEASONS.includes(asked) ? asked : seasonForMonth(new Date().getMonth() + 1);
  });
  const [soil, setSoilState] = useState<Soil | null>(() => load<Soil>('soil'));
  const [water, setWaterState] = useState<Water | null>(() => load<Water>('water'));
  const state = useStateCode(place);
  const coverage = cropCoverage(place, state.code);
  const covered = state.status === 'ok' && coverage !== 'outside';
  const { climate, error, retry } = useClimate(place, covered);

  const setSoil = (s: Soil) => (save('soil', s), setSoilState(s));
  const setWater = (w: Water) => (save('water', w), setWaterState(w));

  if (state.status !== 'ok') {
    return (
      <div className="space-y-4">
        <PlaceBar place={place} onChange={onChangePlace} />
        <h1 className="text-2xl font-bold">{t('crops.title')}</h1>
        {state.status === 'loading' ? <Loading /> : <ErrorBox text={t('crops.stateError')} onRetry={state.retry} />}
      </div>
    );
  }

  if (coverage === 'outside') {
    return (
      <div className="space-y-4">
        <PlaceBar place={place} onChange={onChangePlace} />
        <h1 className="text-2xl font-bold">{t('crops.title')}</h1>
        <div className="card border-l-8 border-amber-500 bg-amber-50">
          <p className="text-lg font-bold">{t('crops.outsideCoverage')}</p>
          <p className="mt-1 text-stone-700">{t('crops.outsideDetail')}</p>
          <a className="btn btn-outline mt-3 w-full" href="#/help">
            <Phone className="size-5" aria-hidden />
            {t('help.title')}
          </a>
        </div>
      </div>
    );
  }

  const result = climate && soil && water ? suggestCrops(season, climate, soil, water) : null;
  const hill = climate?.elevation != null && climate.elevation >= appConfig.cropCoverage.hillElevationM;

  return (
    <div>
      <PlaceBar place={place} onChange={onChangePlace} />
      <h1 className="mt-4 text-2xl font-bold">{t('crops.title')}</h1>
      {coverage === 'region' && (
        <p className="mt-2 flex items-start gap-2 rounded-xl bg-amber-100 px-4 py-3 text-base font-semibold text-amber-950">
          <TriangleAlert className="mt-0.5 size-5 shrink-0" aria-hidden />
          {t('crops.generalEstimate')}
        </p>
      )}

      <SectionTitle>{t('crops.season')}</SectionTitle>
      <div className="grid grid-cols-3 gap-2" role="group" aria-label={t('crops.season')}>
        {SEASONS.map((s) => (
          <button
            key={s}
            aria-pressed={s === season}
            onClick={() => setSeason(s)}
            className={`flex min-h-16 flex-col items-center justify-center rounded-xl border-2 px-1 leading-tight ${
              s === season ? 'border-green-800 bg-green-800 text-white' : 'border-stone-400 bg-white'
            }`}
          >
            <span className="text-lg font-bold">{t(`season.${s}` as TKey)}</span>
            <span className={`text-sm ${s === season ? 'text-green-100' : 'text-stone-600'}`}>{t(`season.${s}.months` as TKey)}</span>
          </button>
        ))}
      </div>

      <SectionTitle>{t('crops.soil')}</SectionTitle>
      <div className="flex flex-wrap gap-2" role="group" aria-label={t('crops.soil')}>
        {SOILS.map((s) => (
          <Choice key={s} value={s} current={soil} onPick={setSoil}>
            {t(`soil.${s}` as TKey)}
          </Choice>
        ))}
      </div>

      <SectionTitle>{t('crops.water')}</SectionTitle>
      <div className="grid grid-cols-2 gap-2" role="group" aria-label={t('crops.water')}>
        {(['irrigated', 'rainfed'] as Water[]).map((w) => (
          <Choice key={w} value={w} current={water} onPick={setWater}>
            {t(`water.${w}` as TKey)}
          </Choice>
        ))}
      </div>

      <div className="mt-6 space-y-3">
        {!soil || !water ? (
          <p className="rounded-xl bg-green-50 px-4 py-3 text-lg font-semibold text-green-900">{t('crops.pickBoth')}</p>
        ) : error ? (
          <ErrorBox text={t('crops.error')} onRetry={retry} />
        ) : !result ? (
          <Loading text={t('crops.loadingClimate')} />
        ) : (
          <>
            {hill && (
              <p className="flex items-start gap-2 rounded-xl border-2 border-amber-400 bg-amber-50 px-4 py-3 text-base text-amber-950">
                <Mountain className="mt-0.5 size-5 shrink-0" aria-hidden />
                {t('crops.hillNote', { m: Math.round(climate!.elevation! / 100) * 100 })}
              </p>
            )}
            <p className="text-base text-stone-600">
              {t('crops.basedOn', { from: climate!.years[0], to: climate!.years[1] })}
            </p>
            {result.top.length === 0 && <p className="card">{t('crops.none')}</p>}
            <ol className="space-y-3">
              {result.top.map(({ crop, label, reasons }) => {
                const [style, LabelIcon] = LABEL_STYLE[label!];
                return (
                  <li key={crop.id} className="card">
                    <div className="flex items-start justify-between gap-2">
                      <h3 className="text-xl font-bold leading-snug">{cropName(crop)}</h3>
                      <span className={`inline-flex shrink-0 items-center gap-1 rounded-full px-3 py-1 text-base font-bold ${style}`}>
                        <LabelIcon className="size-4" aria-hidden />
                        {t(`label.${label}` as TKey)}
                      </span>
                    </div>
                    <p className="mt-1 flex items-center gap-1.5 text-base font-semibold text-stone-700">
                      <CalendarDays className="size-4 shrink-0" aria-hidden />
                      {t('crops.sowing', { month: monthName(crop.months[0], info.locale) })} · {t('crops.duration', { n: crop.months.length })}
                    </p>
                    <ul className="mt-2 space-y-1.5">
                      {reasons.map((f, i) => {
                        const Icon = FACTOR_ICONS[f.kind];
                        return (
                          <li key={i} className="flex gap-2 text-base leading-snug">
                            <Icon className={`mt-0.5 size-5 shrink-0 ${f.value >= 1 ? 'text-green-700' : 'text-amber-600'}`} aria-hidden />
                            <span>{reasonText(f)}</span>
                          </li>
                        );
                      })}
                    </ul>
                  </li>
                );
              })}
            </ol>
            {result.whyNot.length > 0 && (
              <details className="card group">
                <summary className="flex min-h-12 cursor-pointer list-none items-center justify-between font-bold">
                  {t('crops.whyNot')}
                  <ChevronDown className="size-5 transition group-open:rotate-180" aria-hidden />
                </summary>
                <ul className="mt-2 space-y-2">
                  {result.whyNot.map(({ crop, reasons }) => (
                    <li key={crop.id} className="border-t border-stone-200 pt-2 text-base">
                      <span className="font-bold">{cropName(crop)}</span>
                      <span className="block text-stone-700">{reasonText(reasons[0])}</span>
                    </li>
                  ))}
                </ul>
              </details>
            )}
          </>
        )}
      </div>

      <KvkBox coverage={coverage} />
    </div>
  );
}
