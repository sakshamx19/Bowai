import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import hi from './locales/hi.json';
import { load, save } from '../lib/storage';

export type TKey = keyof typeof hi;
type Dict = Record<string, string>;
export type Vars = Record<string, string | number>;

// Every locales/*.json file is a language. Adding bn.json adds Bengali, no code change.
const files = import.meta.glob<Dict>('./locales/*.json', { eager: true, import: 'default' });
const DICTS: Record<string, Dict> = Object.fromEntries(
  Object.entries(files).map(([path, dict]) => [path.replace(/^.*\/(\w+)\.json$/, '$1'), dict]),
);
export const DEFAULT_LANG = 'hi';

export type LangInfo = { code: string; name: string; locale: string; speechLang: string };
export const LANGS: LangInfo[] = Object.entries(DICTS)
  .map(([code, d]) => ({ code, name: d['meta.name'], locale: d['meta.locale'], speechLang: d['meta.speechLang'] }))
  .sort((a, b) => (a.code === DEFAULT_LANG ? -1 : b.code === DEFAULT_LANG ? 1 : a.code.localeCompare(b.code)));

export function translate(lang: string, key: TKey, vars?: Vars): string {
  const text = DICTS[lang]?.[key] ?? DICTS[DEFAULT_LANG][key] ?? key;
  return vars ? text.replace(/\{(\w+)\}/g, (m, k) => (k in vars ? String(vars[k]) : m)) : text;
}

type Ctx = {
  lang: string;
  info: LangInfo;
  hasChosen: boolean;
  setLang: (code: string) => void;
  t: (key: TKey, vars?: Vars) => string;
};

const I18nContext = createContext<Ctx | null>(null);

export function I18nProvider({ children }: { children: ReactNode }) {
  const stored = load<string>('lang');
  const [lang, setLangState] = useState(stored && DICTS[stored] ? stored : DEFAULT_LANG);
  const [hasChosen, setHasChosen] = useState(Boolean(stored && DICTS[stored]));

  const setLang = useCallback((code: string) => {
    save('lang', code);
    setLangState(code);
    setHasChosen(true);
  }, []);

  const info = LANGS.find((l) => l.code === lang) ?? LANGS[0];
  useEffect(() => {
    document.documentElement.lang = info.locale;
  }, [info.locale]);

  const value = useMemo<Ctx>(
    () => ({ lang, info, hasChosen, setLang, t: (key, vars) => translate(lang, key, vars) }),
    [lang, info, hasChosen, setLang],
  );
  return <I18nContext.Provider value={value}>{children}</I18nContext.Provider>;
}

export function useI18n(): Ctx {
  const ctx = useContext(I18nContext);
  if (!ctx) throw new Error('useI18n outside I18nProvider');
  return ctx;
}

// ---- Formatting: weekday names, month names, times in the farmer's language ----

export function weekdayName(date: Date, locale: string, style: 'long' | 'short' = 'long'): string {
  return new Intl.DateTimeFormat(locale, { weekday: style }).format(date);
}

export function monthName(month: number, locale: string): string {
  return new Intl.DateTimeFormat(locale, { month: 'long' }).format(new Date(2000, month - 1, 1));
}

export function timeLabel(ts: number, locale: string): string {
  const d = new Date(ts);
  const sameDay = d.toDateString() === new Date().toDateString();
  return new Intl.DateTimeFormat(locale, {
    ...(sameDay ? {} : { day: 'numeric', month: 'short' }),
    hour: 'numeric',
    minute: '2-digit',
  }).format(d);
}

export function joinList(items: string[], andWord: string): string {
  if (items.length <= 1) return items.join('');
  return `${items.slice(0, -1).join(', ')} ${andWord} ${items[items.length - 1]}`;
}
