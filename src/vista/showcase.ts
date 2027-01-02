// Every figure on the VISTA page, worked out by the engine on the default plan when the page
// loads, so the page cannot drift from the code.
import { mean, percentile } from '../engine/aggregates';
import { defaultPlan, effectiveFloor, planCompare, planReplay, planSimulate, planThisYear, resolveFloor } from '../engine/plan';
import type { Plan } from '../engine/plan';
import type { LargestCut, PathResult, ReturnsData, RuleName, ThisYearResult } from '../engine/types';
import returns from '../data/returns.json';
import { ACTIVE_UNTIL } from '../lib/sections/parts/compareYears';

export interface ShowcaseRow {
  rule: RuleName;
  /** Start years in which the strategy could not pay what it set out to. */
  short: number;
  /** Median start year's average yearly spending, after inflation. */
  average: number;
  /** Median balance left at the end of the plan. */
  end: number;
  /** Lowest single year of any start year. */
  lowest: number;
  /** Start years with at least one year of spending below the base. */
  belowBase: number;
  cut: LargestCut | null;
  steps: Steps;
}

/** Medians over the start years, each ranked on its own. */
export interface Steps {
  /** Everything spent before ACTIVE_UNTIL. */
  early: number;
  /** Average size of a year's change in spending, up or down, as a share. */
  change: number;
  /** Years in which spending fell by more than a tenth. */
  bigCuts: number;
}

export function steps(paths: readonly PathResult[]): Steps {
  const mid = (pick: (spend: number[], p: PathResult) => number) => percentile(paths.map((p) => pick(p.rows.map((r) => r.spendActual), p)), 50);
  const moves = (spend: number[]) => spend.slice(1).map((c, k) => (spend[k] > 0 ? c / spend[k] - 1 : 0));
  return {
    early: mid((_, p) => p.rows.reduce((a, r) => (r.age < ACTIVE_UNTIL ? a + r.spendActual : a), 0)),
    change: mid((spend) => mean(moves(spend).map(Math.abs))),
    bigCuts: mid((spend) => moves(spend).filter((m) => m < -0.1).length),
  };
}

export interface Showcase {
  plan: Plan;
  floor: number;
  t: ThisYearResult;
  rate: number;
  /** The full start years every strategy was tried on. */
  record: { windows: number; firstStartYear: number | null; lastStartYear: number | null };
  rows: ShowcaseRow[];
  /** VISTA with one assumed return for every year, so stock prices no longer count. */
  noPrices: Steps;
  /** One hard start year, year by year. */
  replay: PathResult | null;
}

export const REPLAY_YEAR = 1929;
const RATE = 0.04;
/** VISTA's own average assumed return before fees, 1881 on (docs/research/b9-smoothness.md). */
const AVERAGE_RETURN = 0.049;

export function showcase(year: number): Showcase {
  const data = returns as unknown as ReturnsData;
  const plan = resolveFloor(defaultPlan(year), data);
  const entries = planCompare(plan, data, { rate: RATE, keepRuns: true });
  const starts = entries[0]?.run?.paths ?? [];
  return {
    plan,
    floor: effectiveFloor(plan),
    t: planThisYear(plan).result,
    rate: RATE,
    record: {
      windows: starts.length,
      firstStartYear: starts[0]?.startYear ?? null,
      lastStartYear: starts[starts.length - 1]?.startYear ?? null,
    },
    rows: entries.map((e) => ({
      rule: e.rule as RuleName,
      short: e.summary.failedCount,
      average: e.summary.lifetime.median,
      end: e.summary.endBalance.median,
      lowest: e.summary.lowestYear.worst,
      belowBase: (e.run?.paths ?? []).filter((p) => p.rows.some((r) => r.spendActual < effectiveFloor(plan) - 1)).length,
      cut: e.summary.largestCut,
      steps: steps(e.run?.paths ?? []),
    })),
    noPrices: steps(planSimulate({ ...plan, returnOverride: AVERAGE_RETURN }, data).historical.paths),
    replay: planReplay(plan, data, REPLAY_YEAR),
  };
}
