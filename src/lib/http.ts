// Every data call times out after 10 seconds (weak 2G in the fields).
export const TIMEOUT_MS = 10_000;

export async function getJSON<T>(url: string, timeoutMs = TIMEOUT_MS): Promise<T> {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), timeoutMs);
  try {
    const res = await fetch(url, { signal: ctrl.signal });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    return (await res.json()) as T;
  } finally {
    clearTimeout(timer);
  }
}

export function round(n: number, decimals: number): number {
  const f = 10 ** decimals;
  return Math.round(n * f) / f;
}

export function qs(params: Record<string, string | number>): string {
  return new URLSearchParams(Object.entries(params).map(([k, v]) => [k, String(v)])).toString();
}

/** The phone could not reach the network at all (offline or timed out), as opposed to a server error. */
export function isNetworkError(e: unknown): boolean {
  return e instanceof TypeError || (e instanceof Error && (e.name === 'AbortError' || e.name === 'TimeoutError'));
}

/**
 * Bowai's own /api first (shared cache per area). If it answers with an error, or isn't
 * there (a static host), go to Open-Meteo directly from the phone. If the phone is offline, fail fast.
 */
export async function viaApi<T>(apiUrl: string, direct: () => Promise<T>): Promise<T> {
  try {
    return await getJSON<T>(apiUrl);
  } catch (e) {
    if (isNetworkError(e)) throw e;
    return direct();
  }
}
