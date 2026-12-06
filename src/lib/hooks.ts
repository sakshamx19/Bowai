import { useCallback, useEffect, useState } from 'react';
import { loadClimate, type Climate } from './climate';
import { inPilotDistrict, knownStateCode, loadSavedPlaces, lookupStateCode, samePlace, savePlace, type Place } from './location';
import { fetchForecast, readCachedForecast, writeCachedForecast, type Forecast } from './weather';

const FRESH_MS = 30 * 60_000;

function todayISO(): string {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

/** A saved forecast from an earlier day starts at today, so "today" is never yesterday. */
function fromToday(f: Forecast | null): Forecast | null {
  if (!f) return null;
  const today = todayISO();
  const days = f.days.filter((d) => d.date >= today);
  return days.length ? { ...f, days } : null;
}

type ForecastState = {
  forecast: Forecast | null;
  fetchedAt: number | null;
  loading: boolean;
  failed: boolean;
};

/** Shows the saved forecast at once, refreshes in the background, falls back to it offline. */
export function useForecast(place: Place) {
  const [state, setState] = useState<ForecastState>(() => {
    const c = readCachedForecast(place);
    return { forecast: c?.forecast ?? null, fetchedAt: c?.fetchedAt ?? null, loading: true, failed: false };
  });

  const refresh = useCallback(async () => {
    setState((s) => ({ ...s, loading: true }));
    try {
      const forecast = await fetchForecast(place);
      const fetchedAt = Date.now();
      writeCachedForecast(place, forecast, fetchedAt);
      setState({ forecast, fetchedAt, loading: false, failed: false });
    } catch {
      setState((s) => ({ ...s, loading: false, failed: true }));
    }
  }, [place.lat, place.lon]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    const c = readCachedForecast(place);
    if (c && Date.now() - c.fetchedAt < FRESH_MS) {
      setState({ forecast: c.forecast, fetchedAt: c.fetchedAt, loading: false, failed: false });
    } else {
      refresh();
    }
    window.addEventListener('online', refresh);
    return () => window.removeEventListener('online', refresh);
  }, [refresh]); // eslint-disable-line react-hooks/exhaustive-deps

  const forecast = fromToday(state.forecast);
  return {
    forecast,
    fetchedAt: state.fetchedAt,
    loading: state.loading,
    /** Showing saved data because the network call failed. */
    offline: state.failed && forecast != null,
    /** Nothing to show at all. */
    error: state.failed && forecast == null,
    refresh,
  };
}

export function useClimate(place: Place, enabled: boolean) {
  const [climate, setClimate] = useState<Climate | null>(null);
  const [error, setError] = useState(false);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    if (!enabled) return;
    let alive = true;
    setError(false);
    loadClimate(place)
      .then((c) => alive && setClimate(c))
      .catch(() => alive && setError(true));
    return () => {
      alive = false;
    };
  }, [place.lat, place.lon, enabled, attempt]); // eslint-disable-line react-hooks/exhaustive-deps

  return { climate, error, retry: () => setAttempt((n) => n + 1) };
}

/**
 * The place's state code. Usually known from when the place was picked; otherwise
 * looked up once and saved with the place.
 */
export function useStateCode(place: Place) {
  // Looked up earlier (on another tab) and saved with the place?
  const known =
    knownStateCode(place) ?? loadSavedPlaces().find((p) => samePlace(p, place) && p.stateCode)?.stateCode ?? null;
  const needed = !inPilotDistrict(place) && !known;
  const [code, setCode] = useState<string | null>(known);
  const [status, setStatus] = useState<'ok' | 'loading' | 'error'>(needed ? 'loading' : 'ok');
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    if (!needed) return;
    let alive = true;
    setStatus('loading');
    lookupStateCode(place)
      .then((c) => {
        if (!alive) return;
        setCode(c);
        setStatus('ok');
        if (c) savePlace({ ...place, stateCode: c });
      })
      .catch(() => alive && setStatus('error'));
    return () => {
      alive = false;
    };
  }, [place.lat, place.lon, needed, attempt]); // eslint-disable-line react-hooks/exhaustive-deps

  return { code, status, retry: () => setAttempt((n) => n + 1) };
}
