import { Sprout } from 'lucide-react';
import { LANGS, translate, useI18n } from '../i18n';

/** First visit only. Each option is written in its own language. */
export function LanguageScreen() {
  const { setLang } = useI18n();
  return (
    <main className="mx-auto flex min-h-dvh max-w-md flex-col justify-center gap-8 px-6 py-10">
      <div className="text-center">
        <span className="mx-auto grid size-20 place-items-center rounded-3xl bg-green-800 text-white shadow-lg">
          <Sprout className="size-12" aria-hidden strokeWidth={2.25} />
        </span>
        <h1 className="mt-4 text-4xl font-extrabold tracking-tight text-green-900">Bowai</h1>
        <p className="mt-1 text-lg text-stone-700">{translate('hi', 'app.tagline')}</p>
      </div>
      <div>
        <p className="mb-3 text-center text-xl font-semibold">
          {LANGS.map((l) => translate(l.code, 'lang.choose')).join(' / ')}
        </p>
        <div className="flex flex-col gap-3">
          {LANGS.map((l) => (
            <button
              key={l.code}
              lang={l.locale}
              onClick={() => setLang(l.code)}
              className="btn btn-outline min-h-16 text-2xl"
            >
              {l.name}
            </button>
          ))}
        </div>
      </div>
    </main>
  );
}
