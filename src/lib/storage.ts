// Everything the farmer chooses stays on the phone (no login, no server copy).
const PREFIX = 'bowai.';

export function load<T>(key: string): T | null {
  try {
    const raw = localStorage.getItem(PREFIX + key);
    return raw ? (JSON.parse(raw) as T) : null;
  } catch {
    return null;
  }
}

export function save(key: string, value: unknown): void {
  try {
    localStorage.setItem(PREFIX + key, JSON.stringify(value));
  } catch {
    // Storage full or blocked: the app still works for this visit.
  }
}

export function remove(key: string): void {
  try {
    localStorage.removeItem(PREFIX + key);
  } catch {
    // Nothing to do.
  }
}

type Entries<T> = [string, T][];

const entries = <T>(name: string): Entries<T> => {
  const list = load<Entries<T>>(name);
  return Array.isArray(list) ? list : [];
};

/** One entry of a small store kept per place (a forecast, climate normals), or null. */
export function loadEntry<T>(name: string, key: string): T | null {
  return entries<T>(name).find(([k]) => k === key)?.[1] ?? null;
}

/** Saves an entry, newest first, keeping at most `max` (one per saved place). */
export function saveEntry(name: string, key: string, value: unknown, max = 6): void {
  save(name, [[key, value], ...entries(name).filter(([k]) => k !== key)].slice(0, max));
}
