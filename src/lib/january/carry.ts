// Pure helpers for the January check-in: which published inflation figure fits "last year",
// pre-filling last year's base and planned spending from the yearly log, and the log entry.
import type { Plan } from '../../engine/plan';
import type { ThisYearResult } from '../../engine/types';
import type { LogEntry } from '../persist/storage';

export interface InflationFigure {
  value: number;
  /** Calendar year the figure is for. */
  year: number;
  asOf: string;
  source: string;
  url: string;
  /** True when the figure is not yet the full calendar year (December's CPI is not out yet). */
  provisional: boolean;
  note: string | null;
}

interface DatedInflation {
  value: number;
  year: number | null;
  asOf: string;
  source: string;
  url: string;
  note: string | null;
}

interface PreviousInflation {
  value: number;
  year: number;
  source?: string;
  url?: string;
}

/** True when an as-of date ("YYYY-MM...") reaches December of `year` or later. */
function coversYear(asOf: string, year: number): boolean {
  const m = /^(\d{4})(?:-(\d{2}))?/.exec(asOf);
  if (!m) return false;
  const y = Number(m[1]);
  const mo = m[2] ? Number(m[2]) : 12;
  return y > year || (y === year && mo >= 12);
}

/**
 * The published inflation figure for `appYear - 1`: the file's main figure when it is for that
 * year (provisional until December is in), else its `previousYear` entry when that fits; null when
 * the file has nothing for that year.
 */
export function inflationForLastYear(appYear: number, main: DatedInflation, previous?: PreviousInflation | null): InflationFigure | null {
  const want = appYear - 1;
  if (main.year === want) {
    return {
      value: main.value,
      year: want,
      asOf: main.asOf,
      source: main.source,
      url: main.url,
      provisional: !coversYear(main.asOf, want),
      note: main.note,
    };
  }
  if (previous && previous.year === want && Number.isFinite(previous.value)) {
    return {
      value: previous.value,
      year: want,
      asOf: `${want}-12`,
      source: previous.source ?? main.source,
      url: previous.url ?? main.url,
      provisional: false,
      note: null,
    };
  }
  return null;
}

export interface LogBase {
  entry: LogEntry;
  /** Years between that entry and last year (0 when the entry is last year's). */
  gap: number;
}

/** The newest log entry before this year, for pre-filling last year's base. */
export function baseFromLog(log: readonly LogEntry[], appYear: number): LogBase | null {
  let best: LogEntry | null = null;
  for (const e of log) if (e.year < appYear && (!best || e.year > best.year)) best = e;
  return best ? { entry: best, gap: appYear - 1 - best.year } : null;
}

/** Last year's base carried into today's dollars, as the engine does it. */
export function carriedBase(lastYearBase: number | null, inflation: number | null): number | null {
  if (lastYearBase === null) return null;
  return lastYearBase * (1 + (inflation ?? 0));
}

/**
 * Last year's planned spending carried into today's dollars, as the engine does it for the limit on
 * cuts (spec section 10): the same conversion as the base.
 */
export function carriedPlanned(lastYearPlanned: number | null, inflation: number | null): number | null {
  return carriedBase(lastYearPlanned, inflation);
}

/** This year's check-in as a log entry (amounts in this year's dollars). */
export function makeLogEntry(plan: Plan, r: ThisYearResult, year: number, now: Date, note?: string): LogEntry {
  const e: LogEntry = {
    year,
    recordedAt: now.toISOString(),
    portfolio: plan.portfolio,
    base: r.base,
    bonus: r.bonus,
    spend: r.spend,
    status: r.status,
    lastYearReturn: plan.january.lastYearReturn,
    inflation: plan.january.lastYearInflation,
  };
  if (plan.january.lastYearSpend !== null) e.lastYearSpent = plan.january.lastYearSpend;
  const n = note?.trim();
  if (n) e.note = n;
  return e;
}
