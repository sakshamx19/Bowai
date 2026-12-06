// Devanagari → Latin, only to help place search: many villages have no Hindi
// name in the geocoders, but their usual English spelling is there.
// महुआ → mahua, हाजीपुर → hajipur, लालगंज → lalganj, दरभंगा → darbhanga.

const CONS: Record<string, string> = {
  क: 'k', ख: 'kh', ग: 'g', घ: 'gh', ङ: 'n', च: 'ch', छ: 'chh', ज: 'j', झ: 'jh', ञ: 'n',
  ट: 't', ठ: 'th', ड: 'd', ढ: 'dh', ण: 'n', त: 't', थ: 'th', द: 'd', ध: 'dh', न: 'n',
  प: 'p', फ: 'ph', ब: 'b', भ: 'bh', म: 'm', य: 'y', र: 'r', ल: 'l', ळ: 'l', व: 'v',
  श: 'sh', ष: 'sh', स: 's', ह: 'h',
  क़: 'k', ख़: 'kh', ग़: 'g', ज़: 'z', ड़: 'r', ढ़: 'rh', फ़: 'f', य़: 'y',
};
const NUKTA: Record<string, string> = { क: 'k', ख: 'kh', ग: 'g', ज: 'z', ड: 'r', ढ: 'rh', फ: 'f', य: 'y' };
const VOWELS: Record<string, string> = {
  अ: 'a', आ: 'a', इ: 'i', ई: 'i', उ: 'u', ऊ: 'u', ऋ: 'ri', ए: 'e', ऐ: 'ai', ओ: 'o', औ: 'au',
};
const MATRAS: Record<string, string> = {
  'ा': 'a', 'ि': 'i', 'ी': 'i', 'ु': 'u', 'ू': 'u', 'ृ': 'ri', 'े': 'e', 'ै': 'ai', 'ो': 'o', 'ौ': 'au',
};
const HALANT = '्';
const NUKTA_SIGN = '़';
const NASALS = new Set(['ं', 'ँ']);
const LABIALS = new Set(['p', 'ph', 'b', 'bh', 'm', 'f']);

type Unit = { c: string; v: string; schwa: boolean; nasal: boolean };

function word(w: string): string {
  const chars = [...w.normalize('NFC')];
  const units: Unit[] = [];
  for (let i = 0; i < chars.length; i++) {
    const ch = chars[i];
    if (CONS[ch] !== undefined) {
      let c = CONS[ch];
      if (chars[i + 1] === NUKTA_SIGN) {
        c = NUKTA[ch] ?? c;
        i++;
      }
      // ज्ञ is usually written "gy" (ज्ञानपुर → gyanpur)
      if (ch === 'ज' && chars[i + 1] === HALANT && chars[i + 2] === 'ञ') {
        c = 'gy';
        i += 2;
      }
      const next = chars[i + 1];
      if (next === HALANT) {
        units.push({ c, v: '', schwa: false, nasal: false });
        i++;
      } else if (next !== undefined && MATRAS[next] !== undefined) {
        units.push({ c, v: MATRAS[next], schwa: false, nasal: false });
        i++;
      } else {
        units.push({ c, v: 'a', schwa: true, nasal: false });
      }
    } else if (VOWELS[ch] !== undefined) {
      units.push({ c: '', v: VOWELS[ch], schwa: false, nasal: false });
    } else if (NASALS.has(ch) && units.length) {
      units[units.length - 1].nasal = true;
    } else if (ch === 'ः' && units.length) {
      units[units.length - 1].v += 'h';
    } else if (/[a-z0-9]/i.test(ch)) {
      units.push({ c: ch.toLowerCase(), v: '', schwa: false, nasal: false });
    }
  }

  // Hindi drops the inherent "a" at the end of a word and between syllables (VC_CV), right to left.
  for (let i = units.length - 1; i > 0; i--) {
    const u = units[i];
    if (!u.schwa || u.nasal) continue;
    const prev = units[i - 1];
    const next = units[i + 1];
    if (!next || (next.c && next.v && prev.v)) u.v = '';
  }

  return units
    .map((u, i) => {
      const nextC = units[i + 1]?.c ?? '';
      return u.c + u.v + (u.nasal ? (LABIALS.has(nextC) ? 'm' : 'n') : '');
    })
    .join('');
}

export const hasDevanagari = (s: string) => /[ऀ-ॿ]/.test(s);

export function toLatin(text: string): string {
  return text
    .split(/[\s,।-]+/)
    .filter(Boolean)
    .map(word)
    .join(' ');
}
