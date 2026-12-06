import cropTable from '../config/crops.json';
import { archiveUrl, climateYears, toCell, toClimate, type Climate, type OMArchive } from '../shared/openMeteo';
import { getJSON, qs, viaApi } from './http';
import { load, loadEntry, remove, saveEntry } from './storage';

export type { Climate } from '../shared/openMeteo';
export { computeClimate, climateYears } from '../shared/openMeteo';

// One record per ~10 km cell, so every saved place keeps its crop suggestions offline.
const CACHE = 'climates';
const LEGACY = 'climate'; // one record only, from before places could be saved

/**
 * 10-year monthly normals for the farm's ~10 km cell, via /api/climate.
 * Kept on the phone afterwards: normals only change once a year.
 */
export async function loadClimate(place: { lat: number; lon: number }): Promise<Climate> {
  const { lat, lon } = toCell(place.lat, place.lon);
  const years = climateYears();
  const frostMinC = cropTable.scoring.frostMinC;
  const key = `v2,${lat},${lon},${years.join('-')},${frostMinC}`;

  const cached = loadEntry<Climate>(CACHE, key);
  if (cached) return cached;
  const old = load<{ key: string; climate: Climate }>(LEGACY);
  if (old?.key === key) return old.climate;

  const climate = await viaApi(`/api/climate?${qs({ lat, lon, frostMinC })}`, async () =>
    toClimate(await getJSON<OMArchive>(archiveUrl(lat, lon, years)), years, frostMinC),
  );
  saveEntry(CACHE, key, climate);
  remove(LEGACY);
  return climate;
}
