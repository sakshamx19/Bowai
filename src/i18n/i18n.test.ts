import { describe, expect, it } from 'vitest';

// Same discovery as the app: every locales/*.json file is a language.
const dicts = import.meta.glob<Record<string, string>>('./locales/*.json', { eager: true, import: 'default' });
const hi = dicts['./locales/hi.json'];

describe('translation files', () => {
  it('every language has every key that Hindi has', () => {
    const keys = Object.keys(hi).sort();
    for (const [file, d] of Object.entries(dicts)) expect(Object.keys(d).sort(), file).toEqual(keys);
  });

  it('placeholders match between languages', () => {
    const vars = (s: string) => (s.match(/\{\w+\}/g) ?? []).sort();
    for (const [key, text] of Object.entries(hi)) {
      for (const [file, d] of Object.entries(dicts)) expect(vars(d[key]), `${file} ${key}`).toEqual(vars(text));
    }
  });
});
