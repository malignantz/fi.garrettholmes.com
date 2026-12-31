// Quick estimate from years worked and a typical salary.
//
// Simplification (stated to the user): the record is the most recent
// `yearsWorked` years ending last year, and each past year's earnings are the
// salary scaled back by the national average wage index, so every indexed year
// equals the salary in today's dollars (capped at the taxable maximum). The same
// benefit code then runs on that record.

import { computeBenefit, type BenefitResult, type FutureWork } from './benefit';
import type { EarningsRow } from './parse';
import { defaultTables, lookup, maxYear, type SsaTables } from './tables';

export interface QuickInput {
  yearsWorked: number;
  /** Typical annual salary in today's dollars. */
  salary: number;
  birthYear: number;
  currentYear: number;
  /** Optional planned work after today, as for computeBenefit. */
  futureWork?: FutureWork;
  tables?: SsaTables;
}

export interface QuickResult extends BenefitResult {
  /** The synthetic record that was used. */
  record: EarningsRow[];
}

export function quickEstimate(input: QuickInput): QuickResult {
  const tables = input.tables ?? defaultTables;
  const { birthYear, currentYear } = input;
  const salary = Math.max(0, input.salary);
  const lastYear = currentYear - 1;
  const notes: string[] = [];

  // Indexing year as computeBenefit will choose it.
  const latestElig = Math.min(tables.latestEligibilityYear, maxYear(tables.bendPoints));
  const ownElig = birthYear + 62;
  const elig = ownElig <= currentYear && ownElig <= latestElig ? ownElig : latestElig;
  const indexingYear = elig - 2;
  const indexingAwi = lookup(tables.awi, indexingYear) ?? NaN;

  let years = Math.max(0, Math.floor(input.yearsWorked));
  const earliest = Math.max(1951, birthYear + 16);
  if (lastYear - years + 1 < earliest) {
    years = Math.max(0, lastYear - earliest + 1);
    notes.push(`Years worked was limited to ${years} (from age 16 or 1951, whichever is later, to ${lastYear}).`);
  }
  const record: EarningsRow[] = [];
  for (let y = lastYear - years + 1; y <= lastYear; y++) {
    let e = salary;
    const awiY = lookup(tables.awi, y);
    if (y < indexingYear && awiY !== undefined) e = Math.round(((salary * awiY) / indexingAwi) * 100) / 100;
    record.push({ year: y, earnings: e });
  }
  notes.push(
    `Quick estimate: ${years} years ending ${lastYear} at $${salary.toLocaleString('en-US')} a year in today's dollars ` +
      `(earlier years scaled back by the national average wage index). A pasted earnings record gives a better answer.`,
  );
  const result = computeBenefit({ birthYear, currentYear, rows: record, futureWork: input.futureWork, tables });
  return { ...result, notes: [...notes, ...result.notes], record };
}
