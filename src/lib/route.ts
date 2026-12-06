import { useEffect, useState } from 'react';

export type Route = 'home' | 'crops' | 'help' | 'location';
const ROUTES: Route[] = ['crops', 'help', 'location'];

function parse(): Route {
  const h = window.location.hash.replace(/^#\/?/, '').split('?')[0] as Route;
  return ROUTES.includes(h) ? h : 'home';
}

/** A value after the route, e.g. season in #/crops?season=zaid. */
export function routeParam(name: string): string | null {
  return new URLSearchParams(window.location.hash.split('?')[1] ?? '').get(name);
}

/** Hash routes (#/crops) so the Android back button works without a router library. */
export function useRoute(): [Route, (r: Route) => void] {
  const [route, setRoute] = useState<Route>(parse);
  useEffect(() => {
    const onChange = () => {
      setRoute(parse());
      window.scrollTo(0, 0);
    };
    window.addEventListener('hashchange', onChange);
    return () => window.removeEventListener('hashchange', onChange);
  }, []);
  const go = (r: Route) => {
    window.location.hash = r === 'home' ? '/' : `/${r}`;
  };
  return [route, go];
}
