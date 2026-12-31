// Dated market values pre-filled into a new plan (src/data/defaults.json), with their as-of dates
// and sources so the page can show them and warn when one is more than a year old.
// Engine tests never depend on these numbers: they pin their own CAPE values.
import defaultsJson from '../data/defaults.json';

/** One dated value from defaults.json. */
export interface DatedValue {
  /** The value (CAPE as a ratio; returns and inflation as decimals). */
  value: number;
  /** As-of date as written in the file: "YYYY", "YYYY-MM" or "YYYY-MM-DD". */
  asOf: string;
  /** Source description. */
  source: string;
  /** Source link. */
  url: string;
  /** Free-text note, if any. */
  note: string | null;
}

export interface MarketDefaults {
  /** Date the file was last checked ("YYYY-MM-DD"). */
  asOf: string;
  /** US CAPE (Shiller). */
  capeUS: DatedValue;
  /** Ex-US CAPE (Siblis). */
  capeEx: DatedValue;
  /** Default real bond return (decimal). */
  bondRealReturn: DatedValue;
  /** Last calendar year's US inflation (decimal) and the calendar year it is for. */
  lastYearInflation: DatedValue & { year: number | null };
}

/** Values used if the file is missing or unreadable (the build plan's figures). */
const FALLBACK: MarketDefaults = {
  asOf: '2026-12-31',
  capeUS: { value: 39.8, asOf: '2026-02', source: 'build plan placeholder', url: '', note: null },
  capeEx: { value: 21.5, asOf: '2026-08', source: 'build plan placeholder', url: '', note: null },
  bondRealReturn: { value: 0.02, asOf: '2026-12', source: 'rule-v1 default', url: '', note: null },
  lastYearInflation: { value: 0, asOf: '2026-12', source: 'none', url: '', note: null, year: null },
};

type Obj = Record<string, unknown>;
const isObj = (x: unknown): x is Obj => typeof x === 'object' && x !== null && !Array.isArray(x);

function dated(raw: unknown, fallback: DatedValue, key: string, warnings: string[]): DatedValue {
  if (!isObj(raw) || typeof raw.value !== 'number' || !Number.isFinite(raw.value)) {
    warnings.push(`defaults.json: ${key} missing or not a number; placeholder used`);
    return { ...fallback };
  }
  return {
    value: raw.value,
    asOf: typeof raw.asOf === 'string' ? raw.asOf : fallback.asOf,
    source: typeof raw.source === 'string' ? raw.source : '',
    url: typeof raw.url === 'string' ? raw.url : '',
    note: typeof raw.note === 'string' ? raw.note : null,
  };
}

/** Reads the shape of src/data/defaults.json. Never throws; problems are listed in `warnings`. */
export function parseMarketDefaults(raw: unknown): { defaults: MarketDefaults; warnings: string[] } {
  const warnings: string[] = [];
  const o = isObj(raw) ? raw : {};
  if (!isObj(raw)) warnings.push('defaults.json: not an object; placeholders used');
  const infl = dated(o.lastYearInflation, FALLBACK.lastYearInflation, 'lastYearInflation', warnings);
  const year = isObj(o.lastYearInflation) && typeof o.lastYearInflation.year === 'number' ? o.lastYearInflation.year : null;
  return {
    defaults: {
      asOf: typeof o.asOf === 'string' ? o.asOf : FALLBACK.asOf,
      capeUS: dated(o.capeUS, FALLBACK.capeUS, 'capeUS', warnings),
      capeEx: dated(o.capeEx, FALLBACK.capeEx, 'capeEx', warnings),
      bondRealReturn: dated(o.bondRealReturn, FALLBACK.bondRealReturn, 'bondRealReturn', warnings),
      lastYearInflation: { ...infl, year },
    },
    warnings,
  };
}

const parsed = parseMarketDefaults(defaultsJson);

/** The dated values shipped in src/data/defaults.json. */
export const MARKET_DEFAULTS: MarketDefaults = parsed.defaults;

/** Problems found reading src/data/defaults.json (empty when it is well formed). */
export const MARKET_DEFAULTS_WARNINGS: readonly string[] = parsed.warnings;

/** Months elapsed from an as-of string ("YYYY", "YYYY-MM", "YYYY-MM-DD") to today; null if unreadable. */
export function monthsSince(asOf: string, today: { year: number; month: number }): number | null {
  const m = /^(\d{4})(?:-(\d{2}))?/.exec(asOf);
  if (!m) return null;
  const y = Number(m[1]);
  const mo = m[2] ? Number(m[2]) : 12;
  return today.year * 12 + today.month - (y * 12 + mo);
}

export interface StaleValue {
  /** Key in defaults.json. */
  key: 'capeUS' | 'capeEx' | 'bondRealReturn' | 'lastYearInflation';
  /** Its as-of string. */
  asOf: string;
  /** Months since then; null when the date cannot be read. */
  months: number | null;
}

/**
 * The dated values more than a year old on `today` (passed in by the caller: month is 1..12).
 * An unreadable date counts as stale.
 */
export function staleMarketValues(
  today: { year: number; month: number },
  market: MarketDefaults = MARKET_DEFAULTS,
): StaleValue[] {
  const keys: StaleValue['key'][] = ['capeUS', 'capeEx', 'bondRealReturn', 'lastYearInflation'];
  const out: StaleValue[] = [];
  for (const key of keys) {
    const asOf = market[key].asOf;
    const months = monthsSince(asOf, today);
    if (months === null || months > 12) out.push({ key, asOf, months });
  }
  return out;
}
