import { describe, expect, it } from 'vitest';
import { cropCoverage } from './location';
import { stateCodeFromIso, stateCodeFromName } from './states';

describe('state from geocoder names (Hindi and English spellings)', () => {
  it.each([
    ['दिल्ली', 'DL'],
    ['National Capital Territory of Delhi', 'DL'],
    ['हिमाचल प्रदेश', 'HP'],
    ['Himachal Pradesh', 'HP'],
    ['लद्दाख़', 'LA'],
    ['चण्डीगढ़', 'CH'],
    ['चंडीगढ़', 'CH'],
    ['उत्तराखण्ड', 'UK'],
    ['उत्तराखंड', 'UK'],
    ['Uttar Pradesh', 'UP'],
    ['उत्तर प्रदेश', 'UP'],
    ['जम्मू और कश्मीर', 'JK'],
    ['बिहार', 'BR'],
    ['राजस्थान', 'RJ'],
    ['Punjab', 'PB'],
    ['हरियाणा', 'HR'],
  ])('%s → %s', (name, code) => {
    expect(stateCodeFromName(name)).toBe(code);
  });

  it('other states are not matched', () => {
    expect(stateCodeFromName('महाराष्ट्र')).toBeNull();
    expect(stateCodeFromName('Madhya Pradesh')).toBeNull();
    expect(stateCodeFromName(undefined)).toBeNull();
  });

  it('ISO codes from OpenStreetMap', () => {
    expect(stateCodeFromIso('IN-HP')).toBe('HP');
    expect(stateCodeFromIso('IN-UT')).toBe('UK');
    expect(stateCodeFromIso(undefined)).toBeNull();
  });
});

describe('crop coverage', () => {
  it('pilot district, then North Indian states, else outside', () => {
    expect(cropCoverage({ lat: 25.81, lon: 85.4, name: 'Mahua' }, 'BR')).toBe('pilot');
    expect(cropCoverage({ lat: 28.61, lon: 77.21, name: 'Delhi' }, 'DL')).toBe('region');
    expect(cropCoverage({ lat: 31.1, lon: 77.17, name: 'Shimla' }, 'HP')).toBe('region');
    expect(cropCoverage({ lat: 19.07, lon: 72.88, name: 'Mumbai' }, 'MH')).toBe('outside');
    expect(cropCoverage({ lat: 19.07, lon: 72.88, name: 'Mumbai' }, null)).toBe('outside');
  });
});
