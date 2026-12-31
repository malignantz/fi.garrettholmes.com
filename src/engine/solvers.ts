// Solvers (spec section 13). Both hold every other input fixed (fee, haircut, January values...)
// and test every full historical start year.
import { historicalPath, runPath, startYearRange } from './simulate';
import { combinedRule } from './rules';
import type { Rule } from './rules';
import { thisYear } from './thisYear';
import type { EngineInputs, ReturnPath, ReturnsData, SolverResult } from './types';

function windowsFor(inputs: EngineInputs, data: ReturnsData): ReturnPath[] {
  const signal = inputs.valuation ?? 'us';
  const range = startYearRange(data, inputs.horizon, signal);
  const out: ReturnPath[] = [];
  if (!range) return out;
  for (let y = range.first; y <= range.last; y++) {
    const p = historicalPath(data, y, inputs.horizon, signal);
    if (!p.partial) out.push(p);
  }
  return out;
}

/** True when no start year fails. Stops at the first failure. */
function neverFails(rule: Rule<unknown>, inputs: EngineInputs, paths: readonly ReturnPath[]): boolean {
  for (const p of paths) {
    if (runPath(rule, inputs, p, { collectRows: false, stopOnFail: true }).failed) return false;
  }
  return true;
}

export interface SolverOptions {
  /** Rule to test (default: the combined rule). */
  rule?: Rule<unknown>;
}

/**
 * Highest floor that never failed: the largest multiple of $100 between 0 and the first-year
 * target for which no historical start year fails. Bisection assumes failures only get worse as
 * the floor rises.
 */
export function highestSafeFloor(inputs: EngineInputs, data: ReturnsData, opts: SolverOptions = {}): SolverResult {
  const rule = opts.rule ?? (combinedRule as Rule<unknown>);
  const paths = windowsFor(inputs, data);
  const notes: string[] = [];
  let evaluations = 0;
  const passes = (m: number): boolean => {
    evaluations++;
    return neverFails(rule, { ...inputs, floor: m * 100 }, paths);
  };
  if (paths.length === 0) {
    return { value: null, startYearsTested: 0, evaluations, atUpperBound: false, notes: ['No full start-year window fits the horizon.'] };
  }
  const target0 = thisYear({ ...inputs, floor: 0 }).total;
  let hi = Math.floor(target0 / 100);
  if (hi < 0) hi = 0;
  if (!passes(0)) {
    notes.push('Even a floor of $0 fails (one-off costs exceed the money available).');
    return { value: null, startYearsTested: paths.length, evaluations, atUpperBound: false, notes };
  }
  if (passes(hi)) {
    notes.push('The floor equal to this year\'s total never failed; the search stops there.');
    return { value: hi * 100, startYearsTested: paths.length, evaluations, atUpperBound: true, notes };
  }
  let lo = 0; // passes
  while (hi - lo > 1) {
    const mid = Math.floor((lo + hi) / 2);
    if (passes(mid)) lo = mid;
    else hi = mid;
  }
  return { value: lo * 100, startYearsTested: paths.length, evaluations, atUpperBound: false, notes };
}

/** Upper limit of the portfolio search, real $. */
export const PORTFOLIO_SEARCH_MAX = 1e10;

/**
 * Portfolio needed for a floor: the smallest multiple of $1,000 for which floor F never fails
 * in any historical start year. Bisection assumes a larger portfolio never fails more.
 */
export function portfolioForFloor(
  inputs: EngineInputs,
  data: ReturnsData,
  floor: number,
  opts: SolverOptions = {},
): SolverResult {
  const rule = opts.rule ?? (combinedRule as Rule<unknown>);
  const paths = windowsFor(inputs, data);
  const notes: string[] = [];
  let evaluations = 0;
  const passes = (m: number): boolean => {
    evaluations++;
    return neverFails(rule, { ...inputs, floor, portfolio: m * 1000 }, paths);
  };
  if (paths.length === 0) {
    return { value: null, startYearsTested: 0, evaluations, atUpperBound: false, notes: ['No full start-year window fits the horizon.'] };
  }
  if (passes(0)) {
    notes.push('Outside income alone pays this floor in every start year.');
    return { value: 0, startYearsTested: paths.length, evaluations, atUpperBound: false, notes };
  }
  const maxM = Math.floor(PORTFOLIO_SEARCH_MAX / 1000);
  let lo = 0; // fails
  let hi = Math.max(1, Math.ceil((floor * 25) / 1000));
  while (!passes(hi)) {
    lo = hi;
    if (hi >= maxM) {
      notes.push('No portfolio up to $10 billion pays this floor in every start year.');
      return { value: null, startYearsTested: paths.length, evaluations, atUpperBound: true, notes };
    }
    hi = Math.min(hi * 2, maxM);
  }
  while (hi - lo > 1) {
    const mid = Math.floor((lo + hi) / 2);
    if (passes(mid)) hi = mid;
    else lo = mid;
  }
  return { value: hi * 1000, startYearsTested: paths.length, evaluations, atUpperBound: false, notes };
}
