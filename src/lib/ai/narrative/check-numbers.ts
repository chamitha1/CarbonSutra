const EPSILON = 1e-9; // absorbs float noise in stored totals, far below any rounding a reader would notice

export type NumberCheck = { ok: true } | { ok: false; violations: string[] };

// A run of digits joined by "," or "." is one token, so "1,25,000" is never read as just "1".
// Any Unicode decimal digit counts, so other numeral systems cannot hide a figure.
const DIGIT_FIGURE = /(?<!\p{Nd})(?<!\p{Nd}[.,])(?:\p{Nd}+(?:[.,]\p{Nd}+)*|\.\p{Nd}+)/gu;
// CO2 in tCO2e, kgCO2e, CO2eq is a unit, not a figure. Blanked out (same length) before scanning.
const CO2_UNIT = /(?:k?g|t|m)?CO2(?:e|eq)?/gi;
const PLAIN_OR_THOUSANDS = /^(?:\d{1,3}(?:,\d{3})+|\d+)?(?:\.\d+)?$/;

const NUMBER_WORDS: Record<string, number> = {
  zero: 0, one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10,
  eleven: 11, twelve: 12, thirteen: 13, fourteen: 14, fifteen: 15, sixteen: 16, seventeen: 17,
  eighteen: 18, nineteen: 19, twenty: 20, thirty: 30, forty: 40, fifty: 50, sixty: 60, seventy: 70,
  eighty: 80, ninety: 90, hundred: 100, thousand: 1_000, million: 1_000_000, billion: 1_000_000_000,
  // Quantity words that smuggle in arithmetic or an invented magnitude. NaN is never an allowed value.
  dozen: NaN, half: NaN, halved: NaN, quarter: NaN, double: NaN, doubled: NaN, twice: NaN, thrice: NaN,
  triple: NaN, tripled: NaN, hundreds: NaN, thousands: NaN,
};
const WORD_FIGURE = new RegExp(`\\b(?:${Object.keys(NUMBER_WORDS).join("|")})\\b`, "giu");

type Figure = { index: number; raw: string; value: number };

/**
 * Every figure in the text, digits and number words, in text order. A digit token that is not
 * plain ("1234.5") or thousands-grouped ("1,234.5") gets value NaN, so it can never be allowed.
 */
export function extractFigures(raw: string): Figure[] {
  const text = raw.replace(CO2_UNIT, (u) => " ".repeat(u.length));
  const found: Figure[] = [];
  for (const m of text.matchAll(DIGIT_FIGURE)) {
    const value = PLAIN_OR_THOUSANDS.test(m[0]) ? Number(m[0].replaceAll(",", "")) : NaN;
    found.push({ index: m.index, raw: m[0], value });
  }
  for (const m of text.matchAll(WORD_FIGURE)) {
    found.push({ index: m.index, raw: m[0], value: NUMBER_WORDS[m[0].toLowerCase()] });
  }
  return found.sort((a, b) => a.index - b.index);
}

/**
 * Rejects any figure in `text` whose value is not in `allowedNumbers`. Compares values, so
 * "1,234.5", "1234.50" and 1234.5 are the same figure; a rounded value is a different figure.
 * Numbers written as words are checked too. Violations are returned in text order.
 */
export function checkNumbers(text: string, allowedNumbers: readonly number[]): NumberCheck {
  const violations = extractFigures(text)
    .filter((f) => !allowedNumbers.some((a) => Math.abs(a - f.value) < EPSILON))
    .map((f) => f.raw);
  return violations.length === 0 ? { ok: true } : { ok: false, violations };
}
