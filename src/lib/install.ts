// "Add to home screen": Chrome on Android offers it through the beforeinstallprompt event.
// This module is imported before React starts, because the event can fire very early.
import { useSyncExternalStore } from 'react';
import { load, save } from './storage';

type InstallPromptEvent = Event & {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
};

let deferred: InstallPromptEvent | null = null;
const listeners = new Set<() => void>();
const notify = () => listeners.forEach((l) => l());

if (typeof window !== 'undefined') {
  window.addEventListener('beforeinstallprompt', (e) => {
    // Keep Chrome's own banner away; Bowai shows its own card in Hindi.
    e.preventDefault();
    deferred = e as InstallPromptEvent;
    notify();
  });
  window.addEventListener('appinstalled', () => {
    deferred = null;
    notify();
  });
}

const subscribe = (l: () => void) => {
  listeners.add(l);
  return () => listeners.delete(l);
};

/** Whether the phone can add Bowai to the home screen right now, and the action that does it. */
export function useInstall() {
  const canInstall = useSyncExternalStore(subscribe, () => deferred != null, () => false);
  async function install() {
    if (!deferred) return;
    const e = deferred;
    await e.prompt();
    await e.userChoice;
    deferred = null;
    notify();
  }
  return { canInstall, install };
}

// The Home card comes back two weeks after "Not now". Help always has the button.
const SNOOZE_KEY = 'installSnoozedAt';
const SNOOZE_MS = 14 * 86_400_000;

export const installSnoozed = () => {
  const at = load<number>(SNOOZE_KEY);
  return at != null && Date.now() - at < SNOOZE_MS;
};
export const snoozeInstall = () => save(SNOOZE_KEY, Date.now());
