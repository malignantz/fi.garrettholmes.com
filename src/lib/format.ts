// Formatting and parsing of the numbers people see and type. Every formatter returns a string
// that never contains "NaN", "Infinity" or "undefined"; every parser returns a finite number or
// null.

/** Shown wherever a number is missing or unusable. */
export const MISSING = '—';
const MINUS = '−';

export const isNum = (x: unknown): x is number => typeof x === 'number' && Number.isFinite(x);

const intFmt = new Intl.NumberFormat('en-US', { maximumFractionDigits: 0 });

function signed(x: number, body: (abs: number) => string): string {
  // Avoid "−$0" for tiny negatives that round to zero.
  const s = body(Math.abs(x));
  return x < 0 && /[1-9]/.test(s) ? MINUS + s : s;
}

/** Whole dollars, or to the nearest `step` dollars: money(46412) = "$46,412". */
export function money(x: number | null | undefined, step = 1): string {
  if (!isNum(x)) return MISSING;
  return signed(x, (a) => '$' + intFmt.format(Math.round(a / step) * step));
}

/** The hero figure: nearest $100 (decision D27). */
export const moneyHero = (x: number | null | undefined): string => money(x, 100);

/** Plain whole number with thousands separators, no currency sign. */
export function wholeNumber(x: number | null | undefined): string {
  if (!isNum(x)) return MISSING;
  return signed(x, (a) => intFmt.format(Math.round(a)));
}

function trimDecimal(x: number, digits: number): string {
  const s = x.toFixed(digits);
  return s.includes('.') ? s.replace(/0+$/, '').replace(/\.$/, '') : s;
}

/** Compact money for chart axes: $0, $850, $12k, $2.5k, $1.2m, $3bn. */
export function moneyCompact(x: number | null | undefined): string {
  if (!isNum(x)) return MISSING;
  return signed(x, (a) => {
    if (a < 1000) return '$' + intFmt.format(Math.round(a));
    if (a < 1e6) {
      const k = a / 1000;
      const s = k < 10 ? trimDecimal(k, 1) : String(Math.round(k));
      return s === '1000' ? '$1m' : `$${s}k`;
    }
    if (a < 1e9) {
      const m = a / 1e6;
      const s = m < 100 ? trimDecimal(m, 1) : String(Math.round(m));
      return s === '1000' ? '$1bn' : `$${s}m`;
    }
    return `$${trimDecimal(a / 1e9, 1)}bn`;
  });
}

/** A decimal as a percentage: percent(0.0464) = "4.6%". */
export function percent(x: number | null | undefined, digits = 1): string {
  if (!isNum(x)) return MISSING;
  return signed(x, (a) => (a * 100).toFixed(digits) + '%');
}

/** A decimal as a percentage with trailing zeros dropped: percentShort(0.8) = "80%", (0.045) = "4.5%". */
export function percentShort(x: number | null | undefined, maxDigits = 2): string {
  if (!isNum(x)) return MISSING;
  return signed(x, (a) => trimDecimal(a * 100, maxDigits) + '%');
}

/** A plain decimal number: decimal(39.8, 1) = "39.8". */
export function decimal(x: number | null | undefined, digits = 1): string {
  if (!isNum(x)) return MISSING;
  return signed(x, (a) => a.toFixed(digits));
}

/** "1 year", "60 years". */
export function years(n: number | null | undefined): string {
  if (!isNum(n)) return MISSING;
  const r = Math.round(n);
  return `${r} ${r === 1 ? 'year' : 'years'}`;
}

/** An age as a whole number. */
export function age(n: number | null | undefined): string {
  if (!isNum(n)) return MISSING;
  return String(Math.round(n));
}

// ---------------------------------------------------------------------------------------------
// Parsing what people type
// ---------------------------------------------------------------------------------------------

const MULTIPLIERS: Record<string, number> = {
  '': 1,
  k: 1e3,
  thousand: 1e3,
  m: 1e6,
  mm: 1e6,
  mn: 1e6,
  mil: 1e6,
  million: 1e6,
  b: 1e9,
  bn: 1e9,
  billion: 1e9,
};

function plainNumber(s: string): number | null {
  if (!/^\d*\.?\d*$/.test(s) || !/\d/.test(s)) return null;
  const v = Number(s);
  return Number.isFinite(v) ? v : null;
}

function readSign(s: string): { neg: boolean; rest: string } {
  const m = /^([-−–+])\s*/.exec(s);
  if (!m) return { neg: false, rest: s };
  return { neg: m[1] !== '+', rest: s.slice(m[0].length) };
}

/**
 * Money as typed: "1000000", "1,000,000", "$1m", "1.2m", "850k", "$ 46,400.50". Negative amounts
 * only when `allowNegative` is set. Returns null for anything else.
 */
export function parseMoney(input: string | null | undefined, opts: { allowNegative?: boolean } = {}): number | null {
  if (typeof input !== 'string') return null;
  let s = input.trim().toLowerCase();
  if (s === '') return null;
  const sign = readSign(s);
  if (sign.neg && !opts.allowNegative) return null;
  s = sign.rest.replace(/^\$\s*/, '').replace(/^usd\s*/, '').replace(/\s+(?=[a-z])/, '');
  // Commas only as thousands separators between digits; spaces and underscores likewise.
  if (/[,_ ](?!\d)/.test(s) || /(?<!\d)[,_]/.test(s)) return null;
  s = s.replace(/(\d)[,_ ](?=\d)/g, '$1');
  const m = /^([\d.]+)\s*([a-z]*)$/.exec(s);
  if (!m) return null;
  const mult = MULTIPLIERS[m[2]];
  if (mult === undefined) return null;
  const v = plainNumber(m[1]);
  if (v === null) return null;
  const out = Math.round(v * mult * 100) / 100;
  if (!Number.isFinite(out)) return null;
  return sign.neg ? -out : out;
}

/** A percentage as typed, "4", "4%", "4.5 %", returned as a decimal (0.04). */
export function parsePercent(input: string | null | undefined, opts: { allowNegative?: boolean } = {}): number | null {
  if (typeof input !== 'string') return null;
  const sign = readSign(input.trim());
  if (sign.neg && !opts.allowNegative) return null;
  const s = sign.rest.replace(/\s*%$/, '').trim();
  const v = plainNumber(s);
  if (v === null) return null;
  const out = Math.round((v / 100) * 1e10) / 1e10;
  return sign.neg ? -out : out;
}

/** A plain number as typed ("40", "39.8", "1,200"); null for anything else. */
export function parseNumber(input: string | null | undefined, opts: { allowNegative?: boolean } = {}): number | null {
  if (typeof input !== 'string') return null;
  const sign = readSign(input.trim());
  if (sign.neg && !opts.allowNegative) return null;
  const s = sign.rest.replace(/(\d),(?=\d{3}(\D|$))/g, '$1');
  const v = plainNumber(s);
  if (v === null) return null;
  return sign.neg ? -v : v;
}

/** Clamps x into [min, max] and says what happened, in the page's words. */
export function clampWithMessage(
  x: number,
  min: number,
  max: number,
  show: (v: number) => string,
): { value: number; message: string | null } {
  if (x > max) return { value: max, message: `Set to the highest allowed, ${show(max)}.` };
  if (x < min) return { value: min, message: `Set to the lowest allowed, ${show(min)}.` };
  return { value: x, message: null };
}
