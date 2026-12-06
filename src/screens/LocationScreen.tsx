import { ArrowLeft, LoaderCircle, LocateFixed, MapPin, Search } from 'lucide-react';
import { useState, type FormEvent } from 'react';
import { useI18n, type TKey } from '../i18n';
import { getGpsPosition, reverseGeocode, searchPlaces, type Place } from '../lib/location';

type Status = { kind: 'idle' } | { kind: 'busy'; key: TKey } | { kind: 'message'; key: TKey };

export function LocationScreen({ onPick, onCancel }: { onPick: (p: Place) => void; onCancel?: () => void }) {
  const { t, lang } = useI18n();
  const [query, setQuery] = useState('');
  const [results, setResults] = useState<Place[] | null>(null);
  const [status, setStatus] = useState<Status>({ kind: 'idle' });
  const busy = status.kind === 'busy';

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
    if (query.trim().length < 2) return;
    setStatus({ kind: 'busy', key: 'loc.searching' });
    setResults(null);
    try {
      const found = await searchPlaces(query, lang);
      setResults(found);
      setStatus(found.length ? { kind: 'idle' } : { kind: 'message', key: 'loc.noResults' });
    } catch {
      setStatus({ kind: 'message', key: 'loc.searchFailed' });
    }
  }

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-2xl font-bold">{t('loc.title')}</h1>
        <p className="text-stone-700">{t('loc.subtitle')}</p>
      </div>

      <button className="btn btn-primary min-h-14 w-full text-xl" onClick={useGps} disabled={busy}>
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
        <button className="btn btn-outline min-h-14 shrink-0" disabled={busy} aria-label={t('loc.searchButton')}>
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
                  <span className="block text-base text-stone-600">
                    {[p.district, p.state].filter(Boolean).join(', ')}
                  </span>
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
