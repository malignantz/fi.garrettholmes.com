// Runs the combined rule and the comparison rules on the same inputs (spec section 11).
import { comparisonSummary, percentilesByAge } from './aggregates';
import { ruleFor, RULE_NAMES } from './rules';
import { simulateHistorical } from './simulate';
import type { AgePercentiles, ComparisonSummary, EngineInputs, HistoricalRun, ReturnsData, RuleName, RuleParams } from './types';

export interface CompareOptions {
  /** The shared starting rate for fixed, Vanguard and Guyton-Klinger (default 0.04). */
  rate?: number;
  /** Rules to run (default all five, combined first). */
  rules?: readonly RuleName[];
  /** Extra parameters per rule (override the defaults; `rate` above wins for the rate rules). */
  params?: Partial<Record<RuleName, RuleParams>>;
  /** Also return the full runs (large; default false). */
  keepRuns?: boolean;
}

export interface CompareEntry {
  /** Rule name. */
  rule: RuleName;
  /** Summary for the comparison table. */
  summary: ComparisonSummary;
  /** Spending and balance percentiles by age, for charts. */
  percentiles: AgePercentiles;
  /** The full run when keepRuns was set. */
  run?: HistoricalRun;
}

/** Same returns, fees, haircut, income and one-offs for every rule. */
export function compareRules(inputs: EngineInputs, data: ReturnsData, opts: CompareOptions = {}): CompareEntry[] {
  const names = opts.rules ?? RULE_NAMES;
  return names.map((name) => {
    const params: RuleParams = { ...(opts.params?.[name] ?? {}) };
    if (opts.rate !== undefined && (name === 'fixed' || name === 'vanguard' || name === 'gk')) params.rate = opts.rate;
    const run = simulateHistorical({ ...inputs, rule: name, ruleParams: params }, data, { rule: ruleFor(name, params) });
    const entry: CompareEntry = { rule: name, summary: comparisonSummary(run), percentiles: percentilesByAge(run) };
    if (opts.keepRuns) entry.run = run;
    return entry;
  });
}
