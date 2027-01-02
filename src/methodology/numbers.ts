// Every figure the methodology page computes rather than quotes. It runs the engine on the
// default plan, so the worked example cannot drift from the code: when a default changes, the
// page changes with it. Quoted research figures live in the components, each with its source file.
import { defaultPlan, effectiveFloor, planSimulate, planThisYear, resolveFloor } from '../engine/plan';
import type { Plan } from '../engine/plan';
import { DEFAULT_SHOCK, MIN_YEARS_LEFT, RETURN_CONSTANTS } from '../engine/defaults';
import { MARKET_DEFAULTS } from '../engine/market';
import type { ReturnsData, ThisYearResult } from '../engine/types';
import { defaultTables } from '../engine/ss';
import returns from '../data/returns.json';

export interface WorkedExample {
  plan: Plan;
  year: number;
  floor: number;
  /** Social Security counted per year (12 x monthly x share), and the year index it starts. */
  ssYearly: number;
  ssStartsIn: number;
  ssEndsIn: number;
  t: ThisYearResult;
  /** The same plan with no Social Security. */
  noSs: ThisYearResult;
  /** The same plan with the US CAPE standing in for both readings (the backtest's signal). */
  usOnly: ThisYearResult;
}

export function workedExample(year: number): WorkedExample {
  const plan = resolveFloor(defaultPlan(year), returns as unknown as ReturnsData);
  const ss = plan.socialSecurity.person1;
  const t = planThisYear(plan).result;
  const noSs = planThisYear({ ...plan, socialSecurity: { ...plan.socialSecurity, person1: { ...ss, mode: 'none' } } }).result;
  const usOnly = planThisYear({ ...plan, capeEx: plan.capeUS }).result;
  return {
    plan,
    year,
    floor: effectiveFloor(plan),
    ssYearly: ss.mode === 'known' ? 12 * ss.monthlyBenefitAtClaim * ss.countedShare : 0,
    ssStartsIn: ss.claimAge - plan.person1.age,
    ssEndsIn: t.H - 1,
    t,
    noSs,
    usOnly,
  };
}

/** Money counted before it arrives: the default plan, and the same plan with a large inheritance far ahead. */
export interface FutureMoneyExample {
  /** Share of total wealth that is outside money still to come, in the default plan. */
  defaultShare: number;
  inheritance: number;
  inheritanceYear: number;
  /** This year's spending with the inheritance counted in full. */
  spend: number;
  /** Start years that fail with it, and how many were tested. */
  failed: number;
  windows: number;
}

export function futureMoneyExample(year: number): FutureMoneyExample {
  const plan = resolveFloor(defaultPlan(year), returns as unknown as ReturnsData);
  const t = planThisYear(plan).result;
  const inheritance = 5_000_000;
  const inheritanceYear = year + 14;
  const withIt: Plan = { ...plan, oneOffs: [{ label: 'Inheritance', amount: inheritance, year: inheritanceYear }] };
  const sim = planSimulate(withIt, returns as unknown as ReturnsData);
  return {
    defaultShare: t.wealth > 0 ? (t.pv - t.income - t.oneOff) / t.wealth : 0,
    inheritance,
    inheritanceYear,
    spend: planThisYear(withIt).result.spend,
    failed: sim.risk.failed.length,
    windows: sim.risk.windows,
  };
}

export interface DataFacts {
  firstYear: number;
  lastYear: number;
  /** First January with a US CAPE reading (the first possible start year). */
  firstCapeYear: number;
  /** Complete windows of `years` years from firstCapeYear to lastYear. */
  windows: (years: number) => number;
  lastStartYear: (years: number) => number;
  built: string;
}

export function dataFacts(): DataFacts {
  const firstYear = returns.firstYear;
  const lastYear = returns.lastYear;
  const idx = returns.capeUS.findIndex((v) => typeof v === 'number');
  const firstCapeYear = firstYear + Math.max(0, idx);
  const lastStartYear = (years: number): number => lastYear - years + 1;
  return {
    firstYear,
    lastYear,
    firstCapeYear,
    windows: (years) => Math.max(0, lastStartYear(years) - firstCapeYear + 1),
    lastStartYear,
    built: returns.meta.built,
  };
}

/** "December 2026" from "2026-12"; "2026" stays as it is. */
export function monthName(asOf: string): string {
  const m = /^(\d{4})-(\d{2})/.exec(asOf);
  if (!m) return asOf;
  const months = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
  return `${months[Number(m[2]) - 1] ?? ''} ${m[1]}`.trim();
}

export const market = MARKET_DEFAULTS;
export const constants = RETURN_CONSTANTS;
export const shockDefaults = DEFAULT_SHOCK;
export const minYearsLeft = MIN_YEARS_LEFT;
export const ssTables = defaultTables;

/** Percent with a fixed number of decimals: pct(0.03939, 2) = "3.94%". */
export function pct(x: number, digits = 2): string {
  return Number.isFinite(x) ? `${(x * 100).toFixed(digits)}%` : '—';
}

/** Money to the cent: "$46,905.09". */
export function cents(x: number): string {
  if (!Number.isFinite(x)) return '—';
  const s = Math.abs(x).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  return `${x < 0 ? '−' : ''}$${s}`;
}
