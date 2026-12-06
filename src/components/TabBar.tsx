import { CloudSun, Phone, Sprout, type LucideIcon } from 'lucide-react';
import { useI18n, type TKey } from '../i18n';
import type { Route } from '../lib/route';

const TABS: [Route, TKey, LucideIcon][] = [
  ['home', 'nav.home', CloudSun],
  ['crops', 'nav.crops', Sprout],
  ['help', 'nav.help', Phone],
];

export function TabBar({ route, go }: { route: Route; go: (r: Route) => void }) {
  const { t } = useI18n();
  return (
    <nav className="fixed inset-x-0 bottom-0 z-20 border-t border-stone-300 bg-white pb-[env(safe-area-inset-bottom)]">
      <div className="mx-auto grid max-w-md grid-cols-3">
        {TABS.map(([r, key, Icon]) => {
          const active = route === r;
          return (
            <button
              key={r}
              onClick={() => go(r)}
              aria-current={active ? 'page' : undefined}
              className={`relative flex min-h-16 flex-col items-center justify-center gap-0.5 text-base ${
                active ? 'font-bold text-green-800' : 'text-stone-600'
              }`}
            >
              {active && <span className="absolute inset-x-6 top-0 h-1 rounded-b bg-green-800" />}
              <Icon className="size-6" aria-hidden strokeWidth={active ? 2.5 : 2} />
              {t(key)}
            </button>
          );
        })}
      </div>
    </nav>
  );
}
