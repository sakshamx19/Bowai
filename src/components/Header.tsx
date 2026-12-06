import { Languages, Sprout } from 'lucide-react';
import { LANGS, useI18n } from '../i18n';

/** Brand bar with the language toggle, shown on every screen. */
export function Header() {
  const { t, lang, setLang } = useI18n();
  const next = LANGS[(LANGS.findIndex((l) => l.code === lang) + 1) % LANGS.length];

  return (
    <header className="sticky top-0 z-20 bg-green-800 text-white shadow-sm">
      <div className="mx-auto flex h-16 max-w-md items-center justify-between gap-2 px-4">
        <div className="flex min-w-0 items-center gap-2">
          <span className="grid size-9 shrink-0 place-items-center rounded-lg bg-white text-green-800">
            <Sprout className="size-6" aria-hidden strokeWidth={2.25} />
          </span>
          <div className="min-w-0">
            <div className="text-xl font-extrabold leading-tight tracking-tight">{t('app.brand')}</div>
            <div className="truncate text-sm leading-tight text-green-100">{t('app.tagline')}</div>
          </div>
        </div>
        {LANGS.length > 1 && (
          <button
            className="flex min-h-12 shrink-0 items-center gap-1.5 rounded-xl border-2 border-white/70 px-3 font-semibold active:bg-green-900"
            onClick={() => setLang(next.code)}
            aria-label={`${t('lang.switch')}: ${next.name}`}
            lang={next.locale}
          >
            <Languages className="size-5" aria-hidden />
            {next.name}
          </button>
        )}
      </div>
    </header>
  );
}
