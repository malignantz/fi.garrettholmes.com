// SSA tables used by the Social Security engine.
//
// The numbers live in src/data/ssa.json (one dated file, refreshed every
// October when SSA announces the new wage index, taxable maximum, bend points
// and COLA). This module only describes their shape and gives typed lookups.

import ssaJson from '../../data/ssa.json';

export interface AgeYM {
  years: number;
  months: number;
}

export interface BirthYearRange {
  from?: number;
  to?: number;
}

export interface TrusteesFigures {
  report: number;
  assumptionsSet: string;
  oasi: { fullBenefitsUntil: string; payablePercentAtDepletion: number; payablePercent2100: number };
  oasdiCombined: { fullBenefitsUntil: string; payablePercentAtDepletion: number; payablePercent2100: number };
  di: { fullBenefitsUntil: string };
  oasdiActuarialDeficitPercentOfPayroll: number;
}

export interface SsaTables {
  /** Date the tables were read from ssa.gov (ISO yyyy-mm-dd). */
  asOf: string;
  /** Latest year of eligibility (year of turning 62) whose bend points are published. */
  latestEligibilityYear: number;
  latestAwiYear: number;
  latestColaYear: number;
  /** National average wage index by year. */
  awi: Record<string, number>;
  /** Contribution and benefit base (taxable maximum) by year. */
  taxMax: Record<string, number>;
  /** PIA bend points by year of eligibility. */
  bendPoints: Record<string, readonly number[]>;
  /** COLA in percent, keyed by the year whose December it takes effect. */
  cola: Record<string, number>;
  /** Earnings needed for one quarter of coverage (credit), 1978 on. */
  qcAmount: Record<string, number>;
  fraByBirthYear: ReadonlyArray<BirthYearRange & AgeYM>;
  drcAnnualPercentByBirthYear: ReadonlyArray<BirthYearRange & { percent: number }>;
  trustees: TrusteesFigures;
  sources?: Record<string, { url: string; read: string; covers: string }>;
  note?: string;
}

/** The tables shipped with the site (src/data/ssa.json). */
export const defaultTables: SsaTables = ssaJson as SsaTables;

export function lookup(table: Record<string, number>, year: number): number | undefined {
  const v = table[String(year)];
  return typeof v === 'number' ? v : undefined;
}

export function maxYear(table: Record<string, unknown>): number {
  let m = -Infinity;
  for (const k of Object.keys(table)) {
    const y = Number(k);
    if (Number.isInteger(y) && y > m) m = y;
  }
  return m;
}

function inRange(r: BirthYearRange, y: number): boolean {
  return (r.from === undefined || y >= r.from) && (r.to === undefined || y <= r.to);
}

export function findByBirthYear<T extends BirthYearRange>(rows: ReadonlyArray<T>, birthYear: number): T | undefined {
  return rows.find((r) => inRange(r, birthYear));
}
