// Social Security estimated from the portfolio, for a reader who types no benefit.
//
// The idea: pay follows the national average wage index from age 22 until now, the same share of it
// is saved every year, and the savings grow with US stocks. Exactly one level of pay then gives
// today's portfolio. That pay, capped each year at the taxable maximum, is the earnings record.
//
// With a high savings rate (40% by default) this is the least pay that explains the portfolio for
// almost everyone: whoever saved a smaller share, or earned less on it, was paid more, and is due
// more. It can be too high for an inheritance, a few very good investments, or a savings rate above
// the one assumed; the taxable maximum limits by how much. Tests: docs/research/ss-from-portfolio.md.

import savings from '../../data/savings-returns.json';
import { computeBenefit, MIN_BIRTH_YEAR } from './benefit';
import { benefitAtClaimAge } from './claiming';
import type { EarningsRow } from './parse';
import { defaultTables, lookup, maxYear, type SsaTables } from './tables';

export const FIRST_WORK_AGE = 22;
export const DEFAULT_SAVINGS_RATE = 0.4;

const RETURNS: Record<string, number> = savings.usStockNominal;
/** For a year the returns file does not have yet: near the long-run nominal average. */
const LATER_RETURN = 0.1;
/** Likewise for the wage index. */
const LATER_WAGE_GROWTH = 0.035;

export interface FromPortfolioInput {
  /** This person's share of today's portfolio, in today's dollars. */
  portfolio: number;
  age: number;
  currentYear: number;
  claimAge: number;
  /** Share of pay saved every year (decimal). */
  savingsRate: number;
  tables?: SsaTables;
}

export interface FromPortfolioResult {
  /** Monthly benefit at the claiming age, today's dollars. */
  monthly: number;
  /** The level of pay, in last year's wages. Not capped. */
  pay: number;
  /** Forty credits: about ten years of work. */
  insured: boolean;
}

const NOTHING: FromPortfolioResult = { monthly: 0, pay: 0, insured: false };

export function benefitFromPortfolio(input: FromPortfolioInput): FromPortfolioResult {
  const { portfolio, age, currentYear, claimAge, savingsRate } = input;
  const tables = input.tables ?? defaultTables;
  const birthYear = currentYear - age;
  const first = Math.max(1951, birthYear + FIRST_WORK_AGE);
  if (!(portfolio > 0) || !(savingsRate > 0) || birthYear < MIN_BIRTH_YEAR || first >= currentYear) return NOTHING;

  const lastAwi = maxYear(tables.awi);
  const wage = (y: number): number => lookup(tables.awi, y) ?? lookup(tables.awi, lastAwi)! * (1 + LATER_WAGE_GROWTH) ** (y - lastAwi);
  const lastCap = maxYear(tables.taxMax);

  // What saving from pay equal to the average wage would have grown to by now. A year's savings
  // arrive through the year, so they get half of its return.
  let perWage = 0;
  for (let y = first; y < currentYear; y++) {
    const r = RETURNS[String(y)] ?? LATER_RETURN;
    perWage = perWage * (1 + r) + savingsRate * wage(y) * (1 + r / 2);
  }
  const level = portfolio / perWage;
  const rows: EarningsRow[] = [];
  for (let y = first; y < currentYear; y++) {
    rows.push({ year: y, earnings: Math.min(level * wage(y), lookup(tables.taxMax, y) ?? lookup(tables.taxMax, lastCap)!) });
  }
  const r = computeBenefit({ birthYear, currentYear, rows, tables });
  const insured = r.insured === 'yes';
  return {
    monthly: insured ? benefitAtClaimAge(r.pia, birthYear, claimAge, 0, tables) : 0,
    pay: level * wage(currentYear - 1),
    insured,
  };
}
