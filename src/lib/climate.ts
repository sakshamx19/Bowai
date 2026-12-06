import cropTable from '../config/crops.json';
import { archiveUrl, climateYears, toCell, toClimate, type Climate, type OMArchive } from '../shared/openMeteo';
import { getJSON, qs, viaApi } from './http';
import { load, save } from './storage';

export type { Climate } from '../shared/openMeteo';
export { computeClimate, climateYears } from '../shared/openMeteo';

type Cached = { key: string; climate: Climate };

/**
 * 10-year monthly normals for the farm's ~10 km cell, via /api/climate.
 * Kept on the phone afterwards: normals only change once a year.
 */
export async function loadClimate(place: { lat: number; lon: number }): Promise<Climate> {
  const { lat, lon } = toCell(place.lat, place.lon);
  const years = climateYears();
  const frostMinC = cropTable.scoring.frostMinC;
  const key = `v2,${lat},${lon},${years.join('-')},${frostMinC}`;

  const cached = load<Cached>('climate');
  if (cached?.key === key) return cached.climate;

  const climate = await viaApi(`/api/climate?${qs({ lat, lon, frostMinC })}`, async () =>
    toClimate(await getJSON<OMArchive>(archiveUrl(lat, lon, years)), years, frostMinC),
  );
  save('climate', { key, climate } satisfies Cached);
  return climate;
}
