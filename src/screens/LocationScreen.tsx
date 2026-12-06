import { ArrowLeft, Bookmark, LoaderCircle, LocateFixed, MapPin, Mic, Search, Square, X } from 'lucide-react';
import { useEffect, useRef, useState, type FormEvent } from 'react';
import { useI18n, type TKey } from '../i18n';
import { forgetPlace, getGpsPosition, loadSavedPlaces, reverseGeocode, samePlace, searchPlaces, type Place } from '../lib/location';
import { listenOnce, voiceSupported, type VoiceError } from '../lib/voice';

type Status = { kind: 'idle' } | { kind: 'busy'; key: TKey } | { kind: 'listening' } | { kind: 'message'; key: TKey };

const VOICE_MESSAGES: Record<VoiceError, TKey> = { denied: 'loc.voiceDenied', nothing: 'loc.voiceFailed', failed: 'loc.voiceFailed' };

const placeDetail = (p: Place) => [p.district, p.state].filter(Boolean).join(', ');

/** Places used before, for one-tap switching between, say, the home village and the farm. */
function SavedPlaces({ current, onPick }: { current?: Place; onPick: (p: Place) => void }) {
  const { t } = useI18n();
  const [places, setPlaces] = useState(() => loadSavedPlaces());
  const others = places.filter((p) => !current || !samePlace(p, current));
  if (!others.length) return null;
  return (
    <section>
      <h2 className="mb-2 flex items-center gap-2 text-xl font-bold">
        <Bookmark className="size-5 text-green-800" aria-hidden />
        {t('loc.saved')}
      </h2>
      <ul className="card divide-y divide-stone-200 p-0">
        {others.map((p) => (
          <li key={`${p.lat},${p.lon}`} className="flex items-center">
            <button className="flex min-h-16 min-w-0 flex-1 items-center gap-3 px-4 py-2 text-left active:bg-green-50" onClick={() => onPick(p)}>
              <MapPin className="size-6 shrink-0 text-green-800" aria-hidden />
              <span className="min-w-0">
                <span className="block truncate font-semibold">{p.name}</span>
                {placeDetail(p) && <span className="block truncate text-base text-stone-600">{placeDetail(p)}</span>}
              </span>
            </button>
            <button
              className="mr-2 flex min-h-12 shrink-0 items-center gap-1 rounded-xl px-2 text-base text-stone-600 active:bg-stone-100"
              onClick={() => setPlaces(forgetPlace(p))}
              aria-label={t('loc.removeNamed', { place: p.name })}
            >
              <X className="size-5" aria-hidden />
              {t('loc.remove')}
            </button>
          </li>
        ))}
      </ul>
    </section>
  );
}

export function LocationScreen({ current, onPick, onCancel }: { current?: Place; onPick: (p: Place) => void; onCancel?: () => void }) {
  const { t, lang, info } = useI18n();
  const [query, setQuery] = useState('');
  const [results, setResults] = useState<Place[] | null>(null);
  const [status, setStatus] = useState<Status>({ kind: 'idle' });
  const busy = status.kind === 'busy';
  const listening = status.kind === 'listening';
  const stopVoice = useRef<(() => void) | null>(null);
  useEffect(() => () => stopVoice.current?.(), []);

  async function useGps() {
    setStatus({ kind: 'busy', key: 'loc.finding' });
    try {
      const pos = await getGpsPosition();
      onPick(await reverseGeocode(pos.lat, pos.lon, lang, t('loc.myLocation')));
    } catch (err) {
      const denied = (err as GeolocationPositionError)?.code === 1;
      setStatus({ kind: 'message', key: denied ? 'loc.denied' : 'loc.gpsFailed' });
    }
  }

  async function search(e: FormEvent) {
    e.preventDefault();
    await runSearch(query);
  }

  async function runSearch(q: string) {
    if (q.trim().length < 2) return;
    setStatus({ kind: 'busy', key: 'loc.searching' });
    setResults(null);
    try {
      const found = await searchPlaces(q, lang);
      setResults(found);
      setStatus(found.length ? { kind: 'idle' } : { kind: 'message', key: 'loc.noResults' });
    } catch {
      setStatus({ kind: 'message', key: 'loc.searchFailed' });
    }
  }

  async function voiceSearch() {
    if (listening) {
      stopVoice.current?.();
      return;
    }
    setResults(null);
    setStatus({ kind: 'listening' });
    const { result, stop } = listenOnce(info.locale);
    stopVoice.current = stop;
    try {
      const heard = (await result).replace(/[।.!?]+$/, '');
      setQuery(heard);
      await runSearch(heard);
    } catch (err) {
      setStatus({ kind: 'message', key: VOICE_MESSAGES[err as VoiceError] ?? 'loc.voiceFailed' });
    } finally {
      stopVoice.current = null;
    }
  }

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-2xl font-bold">{t('loc.title')}</h1>
        <p className="text-stone-700">{t('loc.subtitle')}</p>
      </div>

      <SavedPlaces current={current} onPick={onPick} />

      <button className="btn btn-primary min-h-14 w-full text-xl" onClick={useGps} disabled={busy || listening}>
        <LocateFixed className="size-6" aria-hidden />
        {t('app.useLocation')}
      </button>

      <div className="flex items-center gap-3 text-stone-600" aria-hidden>
        <span className="h-px flex-1 bg-stone-300" />
        {t('loc.or')}
        <span className="h-px flex-1 bg-stone-300" />
      </div>

      <form onSubmit={search} className="flex gap-2" role="search">
        <label className="sr-only" htmlFor="place-search">
          {t('app.search')}
        </label>
        <input
          id="place-search"
          className="min-h-14 min-w-0 flex-1 rounded-xl border-2 border-stone-400 bg-white px-4 text-lg placeholder:text-stone-500 focus:border-green-800 focus:outline-none"
          placeholder={t('app.search')}
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          autoComplete="off"
          enterKeyHint="search"
        />
        {voiceSupported() && (
          <button
            type="button"
            className={`btn min-h-14 shrink-0 px-3 ${listening ? 'animate-pulse bg-red-700 text-white' : 'btn-outline'}`}
            onClick={voiceSearch}
            disabled={busy}
            aria-label={listening ? t('action.stop') : t('loc.voice')}
            aria-pressed={listening}
          >
            {listening ? <Square className="size-5 fill-current" aria-hidden /> : <Mic className="size-6" aria-hidden />}
          </button>
        )}
        <button className="btn btn-outline min-h-14 shrink-0" disabled={busy || listening} aria-label={t('loc.searchButton')}>
          <Search className="size-5" aria-hidden />
          <span className="max-[380px]:sr-only">{t('loc.searchButton')}</span>
        </button>
      </form>

      {status.kind === 'busy' && (
        <p className="flex items-center gap-2 text-stone-700" role="status">
          <LoaderCircle className="size-5 animate-spin text-green-800" aria-hidden />
          {t(status.key)}
        </p>
      )}
      {listening && (
        <p className="flex items-center gap-2 rounded-xl bg-red-50 px-4 py-3 text-lg font-semibold text-red-900" role="status">
          <Mic className="size-6 shrink-0" aria-hidden />
          {t('loc.listening')}
        </p>
      )}
      {status.kind === 'message' && (
        <p className="rounded-xl bg-amber-100 px-4 py-3 text-amber-950" role="alert">
          {t(status.key)}
        </p>
      )}

      {results && results.length > 0 && (
        <ul className="card divide-y divide-stone-200 p-0">
          {results.map((p, i) => (
            <li key={`${p.lat},${p.lon},${i}`}>
              <button
                className="flex min-h-16 w-full items-center gap-3 px-4 py-2 text-left active:bg-green-50"
                onClick={() => onPick(p)}
              >
                <MapPin className="size-6 shrink-0 text-green-800" aria-hidden />
                <span className="min-w-0">
                  <span className="block font-semibold">{p.name}</span>
                  <span className="block text-base text-stone-600">{placeDetail(p)}</span>
                </span>
              </button>
            </li>
          ))}
        </ul>
      )}

      {onCancel && (
        <button className="btn btn-ghost w-full" onClick={onCancel}>
          <ArrowLeft className="size-5" aria-hidden />
          {t('loc.cancel')}
        </button>
      )}

      <p className="text-center text-sm text-stone-500">{t('loc.credit')}</p>
    </div>
  );
}
