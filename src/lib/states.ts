// North Indian states and union territories, keyed by the ISO 3166-2:IN code
// that OpenStreetMap returns (IN-DL → "DL"). Names cover the spellings the
// geocoders use in Hindi and English.

const STATE_NAMES: Record<string, string[]> = {
  JK: ['jammu', 'kashmir', 'जम्मू', 'कश्मीर'],
  LA: ['ladakh', 'लद्दाख'],
  HP: ['himachal', 'हिमाचल'],
  PB: ['punjab', 'पंजाब'],
  CH: ['chandigarh', 'चंडीगढ'],
  HR: ['haryana', 'हरियाणा'],
  DL: ['delhi', 'दिल्ली'],
  UK: ['uttarakhand', 'uttaranchal', 'उत्तराखंड', 'उत्तरांचल'],
  UP: ['uttar pradesh', 'उत्तर प्रदेश'],
  BR: ['bihar', 'बिहार'],
  RJ: ['rajasthan', 'राजस्थान'],
};

// Older lists use UT for Uttarakhand.
const CODE_ALIASES: Record<string, string> = { UT: 'UK' };

/** Lowercase, drop accents (Hājīpur) and nukta (लद्दाख़), write ण्ड as ंड (चण्डीगढ़). */
function normalize(s: string): string {
  return s
    .normalize('NFD')
    .replace(/[̀-़ͯ]/g, '')
    .replace(/ण्(?=[टठडढ])/g, 'ं')
    .toLowerCase();
}

export function stateCodeFromName(name: string | undefined): string | null {
  if (!name) return null;
  const n = normalize(name);
  for (const [code, names] of Object.entries(STATE_NAMES)) {
    if (names.some((x) => n.includes(normalize(x)))) return code;
  }
  return null;
}

/** "IN-DL" → "DL" */
export function stateCodeFromIso(iso: string | undefined): string | null {
  const m = iso?.match(/^IN-([A-Z]{2})$/);
  return m ? (CODE_ALIASES[m[1]] ?? m[1]) : null;
}
