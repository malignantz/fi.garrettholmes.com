// Simulation harness (spec sections 9-11): runs any rule over any return path.
import {
  at,
  horizonAt,
  nextBalance,
  nominalReturn,
  portfolioReturn,
  realIncome,
  settleSpending,
  settleWithdrawal,
  stockShareAt,
} from './components';
import { DEFAULT_ASSUMED_INFLATION } from './defaults';
import { returnFor, ruleFor } from './rules';
import type { RealizedYear, Rule, RuleContext } from './rules';
import type {
  EngineInputs,
  HistoricalRun,
  PathResult,
  ReturnPath,
  ReturnsData,
  ValuationSignal,
  YearRow,
} from './types';

/** Fewer full windows than this and the caller must warn the user (spec section 10). */
export const MIN_WINDOWS = 20;

export interface RunOptions {
  /** Collect year-by-year rows (default true). Solvers turn this off. */
  collectRows?: boolean;
  /** Stop the path at the first failed year (solvers only; default false). */
  stopOnFail?: boolean;
}

function signalOf(inputs: EngineInputs): ValuationSignal {
  return inputs.valuation ?? 'us';
}

/** Runs one rule over one path. */
export function runPath(
  rule: Rule<unknown>,
  inputs: EngineInputs,
  path: ReturnPath,
  opts: RunOptions = {},
): PathResult {
  const collect = opts.collectRows !== false;
  const H0 = inputs.horizon;
  const n = Math.min(path.length, H0);
  const signal: ValuationSignal = path.kind === 'historical' ? signalOf(inputs) : 'us';
  const rows: YearRow[] = [];
  let P = inputs.portfolio;
  let priceLevel = 1;
  let last: RealizedYear | null = null;
  let last2: RealizedYear | null = null;
  let failed = false;
  let failedYears = 0;
  let ranOut = false;
  let state: unknown = undefined;

  for (let k = 0; k < n; k++) {
    const s = stockShareAt(inputs.stockShare, k);
    const capeUS = path.capeUS[k];
    const capeEx = path.capeEx[k];
    const ctx: RuleContext = {
      inputs,
      k,
      year: path.calendarYear[k] ?? null,
      age: inputs.age + k,
      H0,
      H: horizonAt(H0, k),
      balance: P,
      priceLevel,
      stockShare: s,
      capeUS,
      capeEx,
      signal,
      ret: returnFor(inputs, s, capeUS, capeEx, signal),
      last,
      last2,
    };
    if (k === 0) state = rule.init(ctx);
    const out = rule.step(ctx, state);
    state = out.state;
    const d = out.decision;

    const real = path.portfolioReal
      ? path.portfolioReal[k]
      : portfolioReturn(s, inputs.wUS, path.usStock[k], path.exUsStock[k], path.bond[k], inputs.fee, inputs.haircut);
    const inflation = path.inflation[k] ?? 0;
    const nominal = nominalReturn(real, inflation);
    const income = realIncome(inputs, k, priceLevel);
    const oneOff = at(inputs.oneOff, k);

    let row: YearRow;
    let endBalance: number;
    if (d.mode === 'spend') {
      const st = settleSpending(d.spend, income, oneOff, P, inputs.floor);
      endBalance = nextBalance(P, st.withdrawal, real);
      row = {
        year: ctx.year,
        k,
        age: ctx.age,
        balance: P,
        r: ctx.ret.r,
        H: ctx.H,
        pv: d.pv,
        target: d.target,
        total: d.total,
        base: d.base,
        bonus: d.bonus,
        spend: d.spend,
        spendActual: st.spendActual,
        withdrawal: st.withdrawal,
        scheduled: null,
        shortfall: st.shortfall,
        income,
        oneOff,
        status: d.status,
        bonusShare: d.bonusShare,
        stockShare: s,
        realReturn: real,
        nominalReturn: nominal,
        inflation,
        endBalance,
        failed: st.failed,
        ranOut: st.ranOut,
      };
    } else {
      const st = settleWithdrawal(d.withdrawal, income, oneOff, P);
      endBalance = st.afterWithdrawal * (1 + real);
      row = {
        year: ctx.year,
        k,
        age: ctx.age,
        balance: P,
        r: ctx.ret.r,
        H: ctx.H,
        pv: 0,
        target: d.withdrawal,
        total: d.withdrawal,
        base: 0,
        bonus: 0,
        spend: st.spend,
        spendActual: st.spendActual,
        withdrawal: st.withdrawal,
        scheduled: d.withdrawal,
        shortfall: st.shortfall,
        income,
        oneOff,
        status: 'normal',
        bonusShare: 1,
        stockShare: s,
        realReturn: real,
        nominalReturn: nominal,
        inflation,
        endBalance,
        failed: st.failed,
        ranOut: st.failed,
      };
    }
    if (row.failed) {
      failed = true;
      failedYears++;
    }
    if (row.ranOut) ranOut = true;
    if (collect) rows.push(row);
    if (opts.stopOnFail && failed) break;
    last2 = last;
    last = { real, nominal, inflation };
    // The fixed-return path has no inflation of its own, so fixed-dollar income there shrinks at the assumed rate.
    priceLevel *= 1 + (path.kind === 'fixed' ? (inputs.assumedInflation ?? DEFAULT_ASSUMED_INFLATION) : inflation);
    P = endBalance;
  }

  return {
    rule: rule.name,
    kind: path.kind,
    label: path.label,
    startYear: path.startYear,
    partial: path.partial,
    years: n,
    horizon: H0,
    failed,
    failedYears,
    ranOut,
    rows,
  };
}

// ---------------------------------------------------------------------------------------------
// Paths
// ---------------------------------------------------------------------------------------------

function valuationAt(data: ReturnsData, i: number, signal: ValuationSignal): { us: number | null; ex: number | null } {
  const us = data.capeUS[i] ?? null;
  if (signal === 'blended') return { us, ex: data.valuationEx ? (data.valuationEx[i] ?? null) : null };
  return { us, ex: us };
}

/** Whether calendar year y has everything a historical year needs. */
function yearUsable(data: ReturnsData, y: number, signal: ValuationSignal): boolean {
  const i = y - data.firstYear;
  if (i < 0 || y > data.lastYear) return false;
  const v = valuationAt(data, i, signal);
  return typeof v.us === 'number' && typeof v.ex === 'number';
}

/** First calendar year usable as a start year (1881 with the Shiller CAPE); null if none. */
export function firstUsableYear(data: ReturnsData, signal: ValuationSignal = 'us'): number | null {
  for (let y = data.firstYear; y <= data.lastYear; y++) if (yearUsable(data, y, signal)) return y;
  return null;
}

/**
 * Historical path of up to `length` years starting in calendar year startYear. Stops early at the
 * end of the data (the path is then partial).
 */
export function historicalPath(
  data: ReturnsData,
  startYear: number,
  length: number,
  signal: ValuationSignal = 'us',
): ReturnPath {
  const p: ReturnPath = {
    kind: 'historical',
    label: String(startYear),
    startYear,
    length: 0,
    partial: false,
    calendarYear: [],
    usStock: [],
    exUsStock: [],
    bond: [],
    inflation: [],
    capeUS: [],
    capeEx: [],
  };
  for (let k = 0; k < length; k++) {
    const y = startYear + k;
    if (!yearUsable(data, y, signal)) break;
    const i = y - data.firstYear;
    const v = valuationAt(data, i, signal);
    p.calendarYear.push(y);
    p.usStock.push(data.usStock[i]);
    p.exUsStock.push(data.exUsStock[i]);
    p.bond.push(data.usBond[i]);
    p.inflation.push(data.inflation[i]);
    p.capeUS.push(v.us as number);
    p.capeEx.push(v.ex as number);
  }
  p.length = p.calendarYear.length;
  p.partial = p.length < length;
  return p;
}

/**
 * The fixed-return path (spec section 10): today's CAPE throughout, inflation 0, and each year's
 * real portfolio return equal to that year's r (fees inside it, no haircut). With a constant stock
 * share every year's r is the year-0 r.
 */
export function fixedPath(inputs: EngineInputs): ReturnPath {
  const n = inputs.horizon;
  const p: ReturnPath = {
    kind: 'fixed',
    label: 'fixed',
    startYear: null,
    length: n,
    partial: false,
    calendarYear: [],
    usStock: [],
    exUsStock: [],
    bond: [],
    inflation: [],
    capeUS: [],
    capeEx: [],
    portfolioReal: [],
  };
  for (let k = 0; k < n; k++) {
    const s = stockShareAt(inputs.stockShare, k);
    const r = returnFor(inputs, s, inputs.capeUS, inputs.capeEx, 'us').r;
    p.calendarYear.push(inputs.currentYear !== undefined ? inputs.currentYear + k : null);
    p.usStock.push(0);
    p.exUsStock.push(0);
    p.bond.push(0);
    p.inflation.push(0);
    p.capeUS.push(inputs.capeUS);
    p.capeEx.push(inputs.capeEx);
    p.portfolioReal!.push(r);
  }
  return p;
}

export interface SuppliedPathInput {
  /** Label. */
  label?: string;
  /** Real US stock returns per year. */
  usStock?: number[];
  /** Real ex-US stock returns per year (defaults to usStock). */
  exUsStock?: number[];
  /** Real bond returns per year (default 0). */
  bond?: number[];
  /** Inflation per year (default 0). */
  inflation?: number[];
  /** CAPE readings per year (default today's capeUS / capeEx from the inputs). */
  capeUS?: number[];
  capeEx?: number[];
  /** Portfolio real return per year, used as-is (fees and haircut already in it). */
  portfolioReal?: number[];
  /** Calendar years (default currentYear + k, or null). */
  calendarYear?: (number | null)[];
}

/** An arbitrary return path (tests, block bootstrap). Length = the longest series given. */
export function suppliedPath(inputs: EngineInputs, s: SuppliedPathInput): ReturnPath {
  const lens = [s.usStock, s.portfolioReal, s.exUsStock].filter((x): x is number[] => !!x).map((x) => x.length);
  const n = lens.length ? Math.max(...lens) : 0;
  const get = (arr: number[] | undefined, k: number, dflt: number): number =>
    arr && k < arr.length ? arr[k] : dflt;
  const p: ReturnPath = {
    kind: 'supplied',
    label: s.label ?? 'supplied',
    startYear: null,
    length: n,
    partial: n < inputs.horizon,
    calendarYear: [],
    usStock: [],
    exUsStock: [],
    bond: [],
    inflation: [],
    capeUS: [],
    capeEx: [],
  };
  if (s.portfolioReal) p.portfolioReal = [];
  for (let k = 0; k < n; k++) {
    const us = get(s.usStock, k, 0);
    p.usStock.push(us);
    p.exUsStock.push(get(s.exUsStock, k, us));
    p.bond.push(get(s.bond, k, 0));
    p.inflation.push(get(s.inflation, k, 0));
    p.capeUS.push(get(s.capeUS, k, inputs.capeUS));
    p.capeEx.push(get(s.capeEx, k, inputs.capeEx));
    p.calendarYear.push(
      s.calendarYear && k < s.calendarYear.length
        ? s.calendarYear[k]
        : inputs.currentYear !== undefined
          ? inputs.currentYear + k
          : null,
    );
    if (p.portfolioReal) p.portfolioReal.push(get(s.portfolioReal, k, 0));
  }
  return p;
}

// ---------------------------------------------------------------------------------------------
// Runs
// ---------------------------------------------------------------------------------------------

/** The rule named by inputs.rule unless one is given. */
function pickRule(inputs: EngineInputs, rule?: Rule<unknown>): Rule<unknown> {
  return rule ?? ruleFor(inputs.rule, inputs.ruleParams);
}

/** Start years with a full H0-year window: from the first CAPE year to lastYear - H0 + 1. */
export function startYearRange(data: ReturnsData, H0: number, signal: ValuationSignal = 'us'): { first: number; last: number } | null {
  const first = firstUsableYear(data, signal);
  if (first === null) return null;
  const last = data.lastYear - H0 + 1;
  if (last < first) return null;
  return { first, last };
}

export interface HistoricalOptions extends RunOptions {
  /** Rule to run (default: inputs.rule with inputs.ruleParams). */
  rule?: Rule<unknown>;
}

/** Every full historical start-year window (spec section 10). Partial windows are never included. */
export function simulateHistorical(inputs: EngineInputs, data: ReturnsData, opts: HistoricalOptions = {}): HistoricalRun {
  const rule = pickRule(inputs, opts.rule);
  const H0 = inputs.horizon;
  const signal = signalOf(inputs);
  const range = startYearRange(data, H0, signal);
  const paths: PathResult[] = [];
  if (range) {
    for (let y = range.first; y <= range.last; y++) {
      const path = historicalPath(data, y, H0, signal);
      if (path.partial) continue;
      paths.push(runPath(rule, inputs, path, opts));
    }
  }
  return {
    rule: rule.name,
    horizon: H0,
    paths,
    windows: paths.length,
    firstStartYear: paths.length ? paths[0].startYear : null,
    lastStartYear: paths.length ? paths[paths.length - 1].startYear : null,
    fewWindows: paths.length < MIN_WINDOWS,
  };
}

/**
 * Replays one named start year. If the data ends before the plan does (for example 2000 with data
 * through 2020) the path is partial and labelled so (`partial: true`, `years` < `horizon`).
 * Returns null if the start year is outside the data.
 */
export function replayStartYear(
  inputs: EngineInputs,
  data: ReturnsData,
  startYear: number,
  opts: HistoricalOptions = {},
): PathResult | null {
  const rule = pickRule(inputs, opts.rule);
  const path = historicalPath(data, startYear, inputs.horizon, signalOf(inputs));
  if (path.length === 0) return null;
  return runPath(rule, inputs, path, opts);
}

/** The fixed-return path run (spec section 10). */
export function simulateFixed(inputs: EngineInputs, opts: HistoricalOptions = {}): PathResult {
  return runPath(pickRule(inputs, opts.rule), inputs, fixedPath(inputs), opts);
}

/** Any supplied path. */
export function simulateSupplied(inputs: EngineInputs, path: ReturnPath, opts: HistoricalOptions = {}): PathResult {
  return runPath(pickRule(inputs, opts.rule), inputs, path, opts);
}
