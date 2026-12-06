import { describe, expect, it } from 'vitest';
import { toLatin } from './translit';

describe('Devanagari to Latin for place search', () => {
  it.each([
    ['महुआ', 'mahua'],
    ['हाजीपुर', 'hajipur'],
    ['लालगंज', 'lalganj'],
    ['पटना', 'patna'],
    ['वैशाली', 'vaishali'],
    ['बिहार', 'bihar'],
    ['दरभंगा', 'darbhanga'],
    ['समस्तीपुर', 'samastipur'],
    ['मुज़फ़्फ़रपुर', 'muzaffarpur'],
    ['चंपारण', 'champaran'],
    ['मोतिहारी', 'motihari'],
  ])('%s → %s', (hi, en) => {
    expect(toLatin(hi)).toBe(en);
  });
});
