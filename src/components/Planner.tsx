import { ChevronRight, CloudRain, SprayCan, Sprout, Sun, Wind } from 'lucide-react';
import appConfig from '../config/app.json';
import alertConfig from '../config/alerts.json';
import { monthName, useI18n, type TKey } from '../i18n';
import { rainText, sprayText } from '../lib/advice';
import type { Crop, SowingGroup } from '../lib/crops';
import { DAY_PARTS, type RainBlock, type SprayPlan } from '../lib/planner';
import type { Forecast } from '../lib/weather';
import { SectionTitle } from './ui';

function rainStyle(chance: number) {
  const R = alertConfig.rainTiming;
  if (chance >= R.likelyPct) return 'bg-sky-700 text-white';
  if (chance >= R.showPct) return 'bg-sky-100 text-sky-950';
  return 'bg-stone-100 text-stone-700';
}

/** Today and tomorrow by part of the day: when rain is likely, so work can be planned around it. */
export function RainCard({ blocks }: { blocks: RainBlock[] }) {
  const { t } = useI18n();
  const headline = rainText(blocks, t);
  if (!headline) return null;
  const anyRain = blocks.some((b) => b.chance >= alertConfig.rainTiming.showPct);
  const cell = (day: 0 | 1, part: string) => blocks.find((b) => b.day === day && b.part === part);

  return (
    <section>
      <SectionTitle>{t('rain.title')}</SectionTitle>
      <div className="card">
        <p className="flex items-start gap-2 text-lg font-bold leading-snug">
          {anyRain ? (
            <CloudRain className="mt-0.5 size-6 shrink-0 text-sky-700" aria-hidden />
          ) : (
            <Sun className="mt-0.5 size-6 shrink-0 text-amber-500" aria-hidden />
          )}
          {headline}
        </p>
        {anyRain && (
          <table className="mt-3 w-full table-fixed border-separate border-spacing-1 text-base">
            <thead>
              <tr>
                <td className="w-[34%]" />
                <th scope="col" className="font-semibold text-stone-600">{t('weather.todayLabel')}</th>
                <th scope="col" className="font-semibold text-stone-600">{t('weather.tomorrowLabel')}</th>
              </tr>
            </thead>
            <tbody>
              {DAY_PARTS.map((part) => (
                <tr key={part}>
                  <th scope="row" className="text-left font-semibold">{t(`part.${part}` as TKey)}</th>
                  {([0, 1] as const).map((day) => {
                    const b = cell(day, part);
                    return (
                      <td key={day} className={`rounded-lg px-1 py-1.5 text-center tabular-nums leading-tight ${b ? rainStyle(b.chance) : 'text-stone-400'}`}>
                        {b ? (
                          <>
                            <span className="font-bold">{b.chance}%</span>
                            {b.mm >= 1 && <span className="block text-sm">{Math.round(b.mm)} mm</span>}
                          </>
                        ) : (
                          '–'
                        )}
                      </td>
                    );
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </section>
  );
}

/** The first good day to spray in the next few days, or why to wait. */
export function SprayCard({ plan, forecast }: { plan: SprayPlan; forecast: Forecast }) {
  const { t, info } = useI18n();
  const s = sprayText(plan, forecast, t, info.locale);
  if (!s) return null;
  if (s.ok) {
    return (
      <div className="card border-l-8 border-green-700 bg-green-50">
        <div className="flex gap-3">
          <span className="grid size-11 shrink-0 place-items-center rounded-full bg-green-200 text-green-900">
            <SprayCan className="size-6" aria-hidden />
          </span>
          <div className="min-w-0">
            <p className="text-lg font-bold leading-snug">{s.title}</p>
            <p className="text-2xl font-extrabold text-green-900">{s.day}</p>
            <p className="mt-1 text-stone-700">
              <span className="font-semibold">{t('week.why')}</span> {s.detail}
            </p>
            <p className="mt-1 text-stone-700">{s.tip}</p>
          </div>
        </div>
      </div>
    );
  }
  const Icon = plan.ok === false && plan.blocker === 'wind' ? Wind : CloudRain;
  return (
    <div className="card border-l-8 border-stone-400 bg-stone-50">
      <div className="flex gap-3">
        <span className="grid size-11 shrink-0 place-items-center rounded-full bg-stone-200 text-stone-800">
          <Icon className="size-6" aria-hidden />
        </span>
        <div className="min-w-0">
          <p className="text-lg font-bold leading-snug">{s.title}</p>
          <p className="mt-1 text-stone-700">{s.detail}</p>
        </div>
      </div>
    </div>
  );
}

/** Local name first, then English: गेहूं (Wheat). */
const cropName = (c: Crop) => `${c.name[appConfig.localLanguage]} (${c.name.en})`;

/** Crops whose sowing time is now or coming soon, each linking to the Crops tab for that season. */
export function SowingCard({ groups }: { groups: SowingGroup[] }) {
  const { t, info } = useI18n();
  if (!groups.length) return null;
  return (
    <section>
      <SectionTitle>{t('sow.title')}</SectionTitle>
      <div className="card py-1">
        <ul className="divide-y divide-stone-200">
          {groups.map((g) => {
            const month = monthName(g.month, info.locale);
            return (
              <li key={g.month}>
                <a href={`#/crops?season=${g.season}`} className="flex min-h-16 items-center gap-3 py-3 active:bg-green-50">
                  <Sprout className="size-7 shrink-0 text-green-800" aria-hidden />
                  <span className="min-w-0 flex-1">
                    <span className="block font-bold">
                      {g.daysUntil === 0 ? t('sow.now', { month }) : t('sow.in', { month, n: g.daysUntil })}
                    </span>
                    <span className="block text-base text-stone-700">{g.crops.map(cropName).join(', ')}</span>
                    <span className="block text-base font-semibold text-green-800">{t('sow.see')}</span>
                  </span>
                  <ChevronRight className="size-6 shrink-0 text-green-800" aria-hidden />
                </a>
              </li>
            );
          })}
        </ul>
        <p className="border-t border-stone-200 py-2 text-base text-stone-600">{t('sow.check')}</p>
      </div>
    </section>
  );
}
