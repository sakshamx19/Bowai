import { Phone, Settings, WifiOff } from 'lucide-react';
import { useState } from 'react';
import { InstallButton } from '../components/Install';
import appConfig from '../config/app.json';
import { useI18n, type TKey } from '../i18n';
import { loadTextSize, saveTextSize, TEXT_SIZES, type TextSize } from '../lib/textSize';

function HelpCard({ title, desc, phone, display }: { title: string; desc: string; phone: string; display: string }) {
  const { t } = useI18n();
  return (
    <div className="card">
      <h2 className="text-xl font-bold">{title}</h2>
      <p className="text-stone-700">{desc}</p>
      {phone ? (
        <a className="btn btn-primary mt-3 min-h-14 w-full text-xl" href={`tel:${phone}`} aria-label={`${t('help.call')}: ${title}, ${display}`}>
          <Phone className="size-6" aria-hidden />
          <span className="tabular-nums">{display}</span>
        </a>
      ) : (
        <p className="mt-3 rounded-xl bg-stone-100 px-4 py-3 text-stone-700">{t('help.kvkMissing')}</p>
      )}
    </div>
  );
}

/** Text size, add to home screen, and a word on offline use. A helper sets these up once. */
function SettingsCard() {
  const { t } = useI18n();
  const [size, setSize] = useState<TextSize>(loadTextSize);
  return (
    <section className="card mt-6 bg-stone-50" aria-labelledby="settings-title">
      <h2 id="settings-title" className="flex items-center gap-2 text-xl font-bold">
        <Settings className="size-5 text-green-800" aria-hidden />
        {t('settings.title')}
      </h2>
      <p className="mt-3 font-semibold">{t('settings.textSize')}</p>
      <div className="mt-2 grid grid-cols-2 gap-2" role="group" aria-label={t('settings.textSize')}>
        {TEXT_SIZES.map((s) => (
          <button
            key={s}
            aria-pressed={s === size}
            onClick={() => {
              saveTextSize(s);
              setSize(s);
            }}
            className={`flex min-h-14 items-center justify-center gap-2 rounded-xl border-2 px-2 font-semibold ${
              s === size ? 'border-green-800 bg-green-800 text-white' : 'border-stone-400 bg-white'
            }`}
          >
            <span aria-hidden className={s === 'large' ? 'text-2xl font-bold' : 'text-lg font-bold'}>
              {t('textSize.sample')}
            </span>
            {t(`textSize.${s}` as TKey)}
          </button>
        ))}
      </div>
      <InstallButton />
      <p className="mt-3 flex items-start gap-2 text-base text-stone-700">
        <WifiOff className="mt-1 size-4 shrink-0" aria-hidden />
        {t('settings.offline')}
      </p>
    </section>
  );
}

export function HelpScreen() {
  const { t, lang } = useI18n();
  const d = appConfig.pilotDistrict.name as Record<string, string>;
  const h = appConfig.helplines;
  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-2xl font-bold">{t('help.title')}</h1>
        <p className="text-stone-700">{t('help.subtitle')}</p>
      </div>
      <HelpCard
        title={t('help.kvk', { district: d[lang] ?? d.hi })}
        desc={t('help.kvkDesc')}
        phone={appConfig.kvk.phone}
        display={appConfig.kvk.phone}
      />
      <HelpCard title={t('help.kcc')} desc={t('help.kccDesc')} phone={h.kcc.phone} display={h.kcc.display} />
      <HelpCard title={t('help.vistaar')} desc={t('help.vistaarDesc')} phone={h.vistaar.phone} display={h.vistaar.display} />
      <SettingsCard />
    </div>
  );
}
