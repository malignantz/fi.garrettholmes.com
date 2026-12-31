// Glue between the Social Security panel and the engine (src/engine/ss). Pure functions: nothing
// here stores or sends anything, and nothing throws. Every result the panel shows comes from the
// engine; this file only picks inputs, catches the engine's RangeErrors and words the outcome.
import {
  benefitAtClaimAge,
  benefitFromKnownAmount,
  computeBenefit,
  COMPUTATION_YEARS,
  defaultTables,
  fullRetirementAge,
  MIN_BIRTH_YEAR,
  parseEarnings,
  quickEstimate,
} from '../../engine/ss';
import type { BenefitResult, EarningsRow, FutureWork, SsaTables } from '../../engine/ss';

/** Whole claiming ages the plan accepts (PLAN_LIMITS.claimAge). */
export const CLAIM_AGES = [62, 63, 64, 65, 66, 67, 68, 69, 70] as const;

export type EntryMethod = 'known' | 'record' | 'quick';

export interface StripRow {
  age: number;
  /** Monthly benefit from this age, whole dollars, today's dollars. */
  monthly: number;
}

/** A best guess at the birth year from a whole-number age this year (could be a year out). */
export function birthYearFromAge(currentYear: number, age: number): number {
  return Math.round(currentYear - age);
}

/** null when the birth year can be used, otherwise a friendly reason. */
export function birthYearProblem(birthYear: number | null, currentYear: number): string | null {
  if (birthYear === null || !Number.isFinite(birthYear)) return 'Enter a birth year to see the figures.';
  if (!Number.isInteger(birthYear)) return 'The birth year needs to be a whole year.';
  if (birthYear < MIN_BIRTH_YEAR) return `This works for people born in ${MIN_BIRTH_YEAR} or later.`;
  if (birthYear > currentYear - 16) return `A birth year after ${currentYear - 16} leaves no working years to count.`;
  return null;
}

/** "67" or "66 and 8 months". */
export function fraLabel(birthYear: number, tables: SsaTables = defaultTables): string {
  try {
    const f = fullRetirementAge(birthYear, tables);
    return f.months ? `${f.years} and ${f.months} months` : String(f.years);
  } catch {
    return '67';
  }
}

/** Monthly benefit at each claiming age 62..70 from a PIA. */
export function stripFromPia(pia: number, birthYear: number, tables: SsaTables = defaultTables): StripRow[] {
  return CLAIM_AGES.map((age) => {
    let monthly = 0;
    try {
      monthly = benefitAtClaimAge(pia, birthYear, age, 0, tables);
    } catch {
      monthly = 0;
    }
    return { age, monthly };
  });
}

export interface KnownOutcome {
  ok: boolean;
  message: string | null;
  strip: StripRow[];
  /** The full-retirement-age amount implied by what was typed. */
  impliedPia: number;
}

/**
 * Entry (a): a monthly amount the reader read on their statement, at a stated age
 * ('fra' for "at full retirement age"), converted to every claiming age.
 */
export function knownOutcome(
  amount: number | null,
  statedAge: number | 'fra',
  birthYear: number | null,
  currentYear: number,
  tables: SsaTables = defaultTables,
): KnownOutcome {
  const empty: KnownOutcome = { ok: false, message: null, strip: [], impliedPia: 0 };
  const by = birthYearProblem(birthYear, currentYear);
  if (by) return { ...empty, message: by };
  if (amount === null || !Number.isFinite(amount) || amount <= 0) {
    return { ...empty, message: 'Enter the monthly amount from your statement to see it at each claiming age.' };
  }
  try {
    const strip = CLAIM_AGES.map((age) => ({
      age,
      monthly: benefitFromKnownAmount({
        amount,
        birthYear: birthYear as number,
        statedAgeYears: statedAge === 'fra' ? undefined : statedAge,
        claimAgeYears: age,
        tables,
      }).benefit,
    }));
    const implied = benefitFromKnownAmount({
      amount,
      birthYear: birthYear as number,
      statedAgeYears: statedAge === 'fra' ? undefined : statedAge,
      claimAgeYears: 67,
      tables,
    }).impliedPia;
    return { ok: true, message: null, strip, impliedPia: implied };
  } catch {
    return { ...empty, message: 'That amount and age could not be converted. Check the age the statement gives it for.' };
  }
}

export interface RecordSummary {
  /** Years with an amount ("Not yet recorded" years are listed in notRecorded instead). */
  count: number;
  firstYear: number | null;
  lastYear: number | null;
  highest: { year: number; earnings: number } | null;
  /** Years marked "Not yet recorded". */
  notRecorded: number[];
  /** Years whose amount is 0. */
  zeroYears: number;
}

export interface ReadRecord {
  rows: EarningsRow[];
  warnings: string[];
  summary: RecordSummary;
}

export function summarizeRows(rows: ReadonlyArray<EarningsRow>): RecordSummary {
  let highest: RecordSummary['highest'] = null;
  for (const r of rows) {
    if (!r.notRecorded && (highest === null || r.earnings > highest.earnings)) highest = { year: r.year, earnings: r.earnings };
  }
  const recorded = rows.filter((r) => !r.notRecorded);
  return {
    count: recorded.length,
    firstYear: recorded.length ? recorded[0].year : null,
    lastYear: recorded.length ? recorded[recorded.length - 1].year : null,
    highest: highest && highest.earnings > 0 ? highest : null,
    notRecorded: rows.filter((r) => r.notRecorded).map((r) => r.year),
    zeroYears: rows.filter((r) => !r.notRecorded && r.earnings === 0).length,
  };
}

/** Longest paste read. A whole my Social Security page is a few thousand characters. */
export const MAX_PASTE = 100_000;
/** Unbroken runs this long are never a year or an amount; the parser's time grows with their square. */
const LONG_RUN = /\S{64,}/g;

/** Read pasted text. Never throws; an empty paste gives no rows and no warnings. */
export function readRecord(text: string, currentYear: number): ReadRecord {
  if (typeof text !== 'string' || text.trim() === '') return { rows: [], warnings: [], summary: summarizeRows([]) };
  const pre: string[] = [];
  let t = text;
  if (t.length > MAX_PASTE) {
    t = t.slice(0, MAX_PASTE);
    pre.push(`Only the first ${MAX_PASTE.toLocaleString('en-US')} characters were read.`);
  }
  if (LONG_RUN.test(t)) {
    t = t.replace(LONG_RUN, ' ');
    pre.push('Some long unbroken text with no spaces was skipped.');
  }
  let rows: EarningsRow[] = [];
  let warnings: string[] = [];
  try {
    const r = parseEarnings(t, { currentYear });
    rows = r.rows;
    warnings = r.warnings;
  } catch {
    warnings = ['That text could not be read. Paste the earnings table from your my Social Security account.'];
  }
  return { rows, warnings: [...pre, ...warnings], summary: summarizeRows(rows) };
}

/** Rows back to text the parser reads again: one "year<TAB>amount" line each, newest first. */
export function rowsToText(rows: ReadonlyArray<EarningsRow>): string {
  return [...rows]
    .sort((a, b) => b.year - a.year)
    .map((r) => `${r.year}\t${r.notRecorded ? 'Not yet recorded' : String(Math.round(r.earnings * 100) / 100)}`)
    .join('\n');
}

/**
 * Planned work: `salary` a year (today's dollars) from this year up to the year before `stopYear`.
 * None when there is no salary or the stop year is not after this year.
 */
export function futureWorkFor(stopYear: number | null, salary: number | null, currentYear: number): FutureWork | undefined {
  if (stopYear === null || salary === null || !Number.isFinite(stopYear) || !Number.isFinite(salary) || salary <= 0) return undefined;
  const last = Math.floor(stopYear) - 1;
  if (last < currentYear) return undefined;
  return [{ fromYear: currentYear, toYear: last, salary }];
}

export interface ComputedOutcome {
  ok: boolean;
  message: string | null;
  result: BenefitResult | null;
  strip: StripRow[];
  /** How many of the 35 computation years are zeros. */
  zeroYears: number;
  /** The 35-year average of indexed earnings, a year (top-35 total / 35). */
  averageYearly: number;
}

function fromResult(result: BenefitResult, tables: SsaTables): ComputedOutcome {
  return {
    ok: true,
    message: null,
    result,
    strip: stripFromPia(result.pia, result.birthYear, tables),
    zeroYears: Math.max(0, COMPUTATION_YEARS - result.yearsWithEarnings),
    averageYearly: result.top35Total / COMPUTATION_YEARS,
  };
}

const failed = (message: string): ComputedOutcome => ({ ok: false, message, result: null, strip: [], zeroYears: 0, averageYearly: 0 });

export interface RecordInput {
  rows: ReadonlyArray<EarningsRow>;
  birthYear: number | null;
  stopYear: number | null;
  futureSalary: number | null;
  currentYear: number;
  tables?: SsaTables;
}

/** Entry (b): the benefit from an earnings record plus any planned work. */
export function recordOutcome(input: RecordInput): ComputedOutcome {
  const tables = input.tables ?? defaultTables;
  const by = birthYearProblem(input.birthYear, input.currentYear);
  if (by) return failed(by);
  const futureWork = futureWorkFor(input.stopYear, input.futureSalary, input.currentYear);
  if (input.rows.length === 0 && !futureWork) return failed('Paste your earnings record above to see the figures.');
  try {
    return fromResult(
      computeBenefit({ birthYear: input.birthYear as number, rows: input.rows, futureWork, currentYear: input.currentYear, tables }),
      tables,
    );
  } catch {
    return failed('The benefit could not be worked out from these years. Check the birth year and the amounts.');
  }
}

export interface QuickInput {
  yearsWorked: number | null;
  salary: number | null;
  birthYear: number | null;
  currentYear: number;
  tables?: SsaTables;
}

/** Entry (c): years worked and a typical yearly pay in today's dollars. */
export function quickOutcome(input: QuickInput): ComputedOutcome {
  const tables = input.tables ?? defaultTables;
  const by = birthYearProblem(input.birthYear, input.currentYear);
  if (by) return failed(by);
  if (input.yearsWorked === null || !Number.isFinite(input.yearsWorked) || input.yearsWorked <= 0) {
    return failed('Enter how many years you have worked.');
  }
  if (input.salary === null || !Number.isFinite(input.salary) || input.salary <= 0) return failed('Enter a typical yearly pay.');
  try {
    return fromResult(
      quickEstimate({ yearsWorked: input.yearsWorked, salary: input.salary, birthYear: input.birthYear as number, currentYear: input.currentYear, tables }),
      tables,
    );
  } catch {
    return failed('The estimate could not be worked out. Check the birth year.');
  }
}

/** The amount at a claiming age from a strip (0 when absent). */
export function atAge(strip: ReadonlyArray<StripRow>, age: number): number {
  return strip.find((r) => r.age === age)?.monthly ?? 0;
}

/** Sentences on the trust fund shortfall, read from the dated SSA tables. */
export function trusteesWords(tables: SsaTables = defaultTables): { combined: string; retirement: string; report: number } {
  const t = tables.trustees;
  const when = (s: string): string => {
    const m = /^(\d{4})\s*Q([1-4])$/.exec(s);
    if (!m) return s;
    const q = ['first', 'second', 'third', 'fourth'][Number(m[2]) - 1];
    return `the ${q} quarter of ${m[1]}`;
  };
  return {
    report: t.report,
    combined: `the retirement and disability funds taken together could pay full benefits until ${when(t.oasdiCombined.fullBenefitsUntil)}, then about ${t.oasdiCombined.payablePercentAtDepletion}%, falling to ${t.oasdiCombined.payablePercent2100}% by 2100`,
    retirement: `the retirement fund alone could pay full benefits until ${when(t.oasi.fullBenefitsUntil)}, then about ${t.oasi.payablePercentAtDepletion}%, falling to ${t.oasi.payablePercent2100}% by 2100`,
  };
}
