// Claiming-age adjustments: full retirement age, early-retirement reduction
// and delayed retirement credits.
//
// Rules (ssa.gov/OACT/quickcalc/early_late.html, .../planner/delayret.html):
//  - reduction of 5/9 of 1% for each of the first 36 months before full
//    retirement age, and 5/12 of 1% for each month beyond 36;
//  - delayed retirement credit after full retirement age, up to age 70:
//    2/3 of 1% a month (8% a year) for people born in 1943 or later, less for
//    earlier birth years;
//  - the monthly benefit is the PIA times the factor, rounded down to the dollar.
// Arithmetic is exact (integer cents and integer fractions), so results never
// drift by a floating-point cent.
//
// Delayed credits are shown fully applied, as SSA's calculators show them "for
// comparison purposes". In practice credits for the year of claiming are added
// the following January.
//
// People born on January 1 are treated by SSA as born in the previous year;
// callers should pass that year.

import { defaultTables, findByBirthYear, type AgeYM, type SsaTables } from './tables';

export const MIN_CLAIM_AGE_MONTHS = 62 * 12;
export const MAX_CLAIM_AGE_MONTHS = 70 * 12;

export interface FullRetirementAge extends AgeYM {
  totalMonths: number;
}

export function fullRetirementAge(birthYear: number, tables: SsaTables = defaultTables): FullRetirementAge {
  const row = findByBirthYear(tables.fraByBirthYear, birthYear);
  if (!row) throw new RangeError(`No full retirement age for birth year ${birthYear}`);
  return { years: row.years, months: row.months, totalMonths: row.years * 12 + row.months };
}

export interface ClaimingAdjustment {
  /** Claiming age in months. */
  claimAgeMonths: number;
  fra: FullRetirementAge;
  /** Months before full retirement age (reduction) or after it (credits); 0 at FRA. */
  monthsEarly: number;
  monthsLate: number;
  /** Exact factor numerator / denominator; factor = numerator / denominator. */
  numerator: number;
  denominator: number;
  factor: number;
  /** Percent change from the PIA, e.g. -30 or +24. */
  percentChange: number;
}

function drcAnnualPercent(birthYear: number, tables: SsaTables): number {
  const row = findByBirthYear(tables.drcAnnualPercentByBirthYear, birthYear);
  if (!row) throw new RangeError(`No delayed retirement credit rate for birth year ${birthYear}`);
  return row.percent;
}

function checkClaimAge(years: number, months: number): number {
  if (!Number.isInteger(years) || !Number.isInteger(months) || months < 0 || months > 11) {
    throw new RangeError('Claiming age must be whole years and 0-11 months');
  }
  const total = years * 12 + months;
  if (total < MIN_CLAIM_AGE_MONTHS || total > MAX_CLAIM_AGE_MONTHS) {
    throw new RangeError('Claiming age must be between 62 and 70');
  }
  return total;
}

/** The factor applied to the PIA when benefits start at the given age. */
export function claimingAdjustment(
  birthYear: number,
  claimAgeYears: number,
  claimAgeMonths = 0,
  tables: SsaTables = defaultTables,
): ClaimingAdjustment {
  const age = checkClaimAge(claimAgeYears, claimAgeMonths);
  const fra = fullRetirementAge(birthYear, tables);
  let numerator: number;
  let denominator: number;
  let monthsEarly = 0;
  let monthsLate = 0;
  if (age < fra.totalMonths) {
    monthsEarly = fra.totalMonths - age;
    // In 1/3600ths: 5/9 % a month = 20/3600; 5/12 % a month = 15/3600.
    const first = Math.min(monthsEarly, 36);
    const rest = Math.max(monthsEarly - 36, 0);
    denominator = 3600;
    numerator = 3600 - (first * 20 + rest * 15);
  } else {
    monthsLate = age - fra.totalMonths;
    // annual% / 12 per month; in 1/2400ths so half-percent rates stay exact.
    const annual2 = Math.round(drcAnnualPercent(birthYear, tables) * 2);
    denominator = 2400;
    numerator = 2400 + monthsLate * annual2;
  }
  const factor = numerator / denominator;
  return {
    claimAgeMonths: age,
    fra,
    monthsEarly,
    monthsLate,
    numerator,
    denominator,
    factor,
    percentChange: Math.round((factor - 1) * 1e6) / 1e4,
  };
}

/** PIA in dollars (multiple of $0.10) to integer cents. */
function toCents(dollars: number): number {
  return Math.round(dollars * 100);
}

/**
 * Monthly benefit, rounded down to the dollar, for benefits starting at the
 * given age. `pia` is the primary insurance amount in dollars.
 */
export function benefitAtClaimAge(
  pia: number,
  birthYear: number,
  claimAgeYears: number,
  claimAgeMonths = 0,
  tables: SsaTables = defaultTables,
): number {
  if (!(pia > 0)) return 0;
  const adj = claimingAdjustment(birthYear, claimAgeYears, claimAgeMonths, tables);
  const cents = Math.floor((toCents(pia) * adj.numerator) / adj.denominator);
  return Math.floor(cents / 100);
}

export interface KnownBenefitInput {
  /** The monthly amount the user knows, in dollars. */
  amount: number;
  birthYear: number;
  /** Age the known amount applies to. Omit for "at full retirement age". */
  statedAgeYears?: number;
  statedAgeMonths?: number;
  /** Age at which the user will claim. */
  claimAgeYears: number;
  claimAgeMonths?: number;
  tables?: SsaTables;
}

export interface KnownBenefitResult {
  /** PIA implied by the known amount (amount divided by its age factor). */
  impliedPia: number;
  /** Monthly benefit at the chosen claiming age, rounded down to the dollar. */
  benefit: number;
  notes: string[];
}

/**
 * The "known benefit" path: convert a monthly amount the user typed (at full
 * retirement age, or at a stated age) to the amount at another claiming age.
 * The typed amount was already rounded to the dollar, so the result can be up
 * to about $1 lower than SSA's own figure.
 */
export function benefitFromKnownAmount(input: KnownBenefitInput): KnownBenefitResult {
  const tables = input.tables ?? defaultTables;
  const notes: string[] = [];
  const fra = fullRetirementAge(input.birthYear, tables);
  const sy = input.statedAgeYears ?? fra.years;
  const sm = input.statedAgeYears === undefined ? fra.months : (input.statedAgeMonths ?? 0);
  if (!(input.amount > 0)) return { impliedPia: 0, benefit: 0, notes: ['No amount entered.'] };
  const stated = claimingAdjustment(input.birthYear, sy, sm, tables);
  const claim = claimingAdjustment(input.birthYear, input.claimAgeYears, input.claimAgeMonths ?? 0, tables);
  // Keep the implied PIA exact as a fraction: amount * den / num.
  const impliedPia = (input.amount * stated.denominator) / stated.numerator;
  const cents = Math.floor((Math.round(input.amount * 100) * stated.denominator * claim.numerator) / (stated.numerator * claim.denominator));
  const benefit = Math.floor(cents / 100);
  if (stated.monthsEarly || stated.monthsLate) {
    notes.push(`The amount was given at ${sy} years ${sm} months; it was converted back to the full-retirement-age amount first.`);
  }
  notes.push('A statement figure assumes you keep working until you claim; if you stop earlier the real amount is lower.');
  return { impliedPia: Math.round(impliedPia * 100) / 100, benefit, notes };
}
