import { Phone } from 'lucide-react';
import appConfig from '../config/app.json';
import { useI18n } from '../i18n';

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
    </div>
  );
}
