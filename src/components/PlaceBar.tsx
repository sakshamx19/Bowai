import { MapPin } from 'lucide-react';
import { useI18n } from '../i18n';
import type { Place } from '../lib/location';

/** The farm's place, with a button to change it. Shown on Weather and Crops. */
export function PlaceBar({ place, onChange }: { place: Place; onChange: () => void }) {
  const { t } = useI18n();
  return (
    <div className="flex items-center gap-3">
      <MapPin className="size-7 shrink-0 text-green-800" aria-hidden />
      <div className="min-w-0 flex-1">
        <div className="truncate text-2xl font-bold leading-tight">{place.name}</div>
        {(place.district || place.state) && (
          <div className="truncate text-base text-stone-600">{[place.district, place.state].filter(Boolean).join(', ')}</div>
        )}
      </div>
      <button className="btn btn-outline shrink-0 px-3" onClick={onChange}>
        {t('loc.change')}
      </button>
    </div>
  );
}
