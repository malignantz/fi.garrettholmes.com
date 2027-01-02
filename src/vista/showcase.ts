// Every figure on the VISTA page, worked out by the engine on the default plan when the page
// loads, so the page cannot drift from the code.
import { defaultPlan, effectiveFloor, planCompare, planReplay, planThisYear, resolveFloor } from '../engine/plan';
import type { Plan } from '../engine/plan';
import type { LargestCut, PathResult, ReturnsData, RuleName, ThisYearResult } from '../engine/types';
import returns from '../data/returns.json';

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
  cut: LargestCut | null;
}

export interface Showcase {
  plan: Plan;
  floor: number;
  t: ThisYearResult;
  rate: number;
  /** The full start years every strategy was tried on. */
  record: { windows: number; firstStartYear: number | null; lastStartYear: number | null };
  rows: ShowcaseRow[];
  /** One hard start year, year by year. */
  replay: PathResult | null;
}

export const REPLAY_YEAR = 1929;
const RATE = 0.04;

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
      cut: e.summary.largestCut,
    })),
    replay: planReplay(plan, data, REPLAY_YEAR),
  };
}
