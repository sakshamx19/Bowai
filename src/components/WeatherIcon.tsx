import { Cloud, CloudDrizzle, CloudFog, CloudLightning, CloudRain, CloudRainWind, CloudSnow, CloudSun, Sun, type LucideIcon } from 'lucide-react';
import type { WeatherKind } from '../lib/weather';

const ICONS: Record<WeatherKind, [LucideIcon, string]> = {
  clear: [Sun, 'text-amber-500'],
  partly: [CloudSun, 'text-amber-600'],
  cloudy: [Cloud, 'text-stone-500'],
  fog: [CloudFog, 'text-stone-500'],
  drizzle: [CloudDrizzle, 'text-sky-600'],
  rain: [CloudRain, 'text-sky-700'],
  heavyRain: [CloudRainWind, 'text-blue-800'],
  storm: [CloudLightning, 'text-violet-700'],
  snow: [CloudSnow, 'text-sky-500'],
};

export function WeatherIcon({ kind, className = 'size-8' }: { kind: WeatherKind; className?: string }) {
  const [Icon, color] = ICONS[kind];
  return <Icon className={`${className} ${color} shrink-0`} aria-hidden strokeWidth={2} />;
}
