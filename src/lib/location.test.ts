import { describe, expect, it } from 'vitest';
import { MAX_SAVED_PLACES, samePlace, withPlace, type Place } from './location';

const p = (name: string, lat: number, lon = 85.2): Place => ({ name, lat, lon });

describe('saved places', () => {
  it('puts the newest place first', () => {
    expect(withPlace([p('Mahua', 25.8)], p('Hajipur', 25.69)).map((x) => x.name)).toEqual(['Hajipur', 'Mahua']);
  });

  it('a place picked again (within ~1 km) moves to the front instead of being listed twice', () => {
    const list = [p('Hajipur', 25.69), p('Mahua', 25.8)];
    const again = { ...p('Mahua', 25.803), stateCode: 'BR' };
    expect(withPlace(list, again)).toEqual([again, list[0]]);
  });

  it(`keeps at most ${MAX_SAVED_PLACES}`, () => {
    let list: Place[] = [];
    for (let i = 0; i < 8; i++) list = withPlace(list, p(`v${i}`, 25 + i * 0.1));
    expect(list.map((x) => x.name)).toEqual(['v7', 'v6', 'v5', 'v4', 'v3']);
  });

  it('places 2 km apart are different farms', () => {
    expect(samePlace(p('a', 25.8), p('b', 25.818))).toBe(false);
    expect(samePlace(p('a', 25.8), p('b', 25.805))).toBe(true);
  });
});
