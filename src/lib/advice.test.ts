import { describe, expect, it } from 'vitest';
import { translate, type TKey, type Vars } from '../i18n';
import { shareText, speechText, type Plan } from './advice';
import type { Forecast } from './weather';

const hi = (key: TKey, vars?: Vars) => translate('hi', key, vars);

const forecast: Forecast = {
  current: { temp: 23.4, humidity: 60, wind: 8, code: 0 },
  days: Array.from({ length: 8 }, (_, i) => ({
    date: `2026-12-${String(6 + i).padStart(2, '0')}`,
    code: 0,
    tMax: 24,
    tMin: 12,
    rainMm: 0,
    rainChance: 10,
    windMax: 9,
  })),
};

const rainy: Plan = {
  rain: [{ day: 0, part: 'evening', chance: 70, mm: 4 }],
  spray: { ok: true, dayIndex: 2, wind: 9 },
};

describe('listen and share include rain timing and the spray day', () => {
  it('reads out when it will rain and which day to spray', () => {
    const text = speechText('महुआ', forecast, [], rainy, hi, 'hi-IN');
    expect(text).toContain('आज शाम बारिश हो सकती है, संभावना 70 प्रतिशत।');
    expect(text).toContain('दवा छिड़कने का सही दिन: मंगलवार।');
  });

  it('says why to wait when no day is good', () => {
    const plan: Plan = { rain: [], spray: { ok: false, blocker: 'wind', daysChecked: 4 } };
    const text = speechText('महुआ', forecast, [], plan, hi, 'hi-IN');
    expect(text).toContain('अगले 4 दिन छिड़काव के लिए ठीक नहीं। तेज़ हवा में दवा उड़ जाती है — रुकें।');
    expect(text).not.toContain('बारिश हो सकती है');
  });

  it('WhatsApp message carries the rain line and the spray day', () => {
    const text = shareText('महुआ', forecast, [], rainy, hi, 'hi-IN', 'https://bowai.test/');
    expect(text).toContain('🌧️ आज शाम बारिश हो सकती है — संभावना 70%');
    expect(text).toContain('🧴 दवा छिड़कने का सही दिन: मंगलवार');
  });
});

describe('an old forecast saved days ago', () => {
  it('leaves the spray day out instead of judging "the next 0 days"', () => {
    const plan: Plan = { rain: [], spray: { ok: false, blocker: 'rain', daysChecked: 0 } };
    expect(speechText('महुआ', forecast, [], plan, hi, 'hi-IN')).not.toContain('छिड़काव');
    expect(shareText('महुआ', forecast, [], plan, hi, 'hi-IN', 'https://bowai.test/')).not.toContain('🧴');
  });
});
