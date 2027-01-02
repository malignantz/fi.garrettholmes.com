// Typed messages between the page and the calculation worker. Everything here is plain JSON data.
import type { Plan } from '../../engine/plan';
import type {
  AgePercentiles,
  BadYearPick,
  ComparisonSummary,
  DecadeAverage,
  EndBalances,
  PathResult,
  RiskSummary,
  RuleName,
  SolverResult,
} from '../../engine/types';

/** One line per historical start year, for a start-year strip chart. */
export interface StartYearSummary {
  startYear: number;
  /** Lowest yearly spending actually paid, real $. */
  lowestSpend: number;
  /** Mean yearly spending over the whole plan, real $. */
  lifetimeAverage: number;
  /** Mean yearly spending over the first ten years, real $. */
  firstDecadeAverage: number;
  /** Years in which spending sat at the floor (0 when there is no floor). */
  floorYears: number;
  /** Years in which the floor could not be paid. */
  failedYears: number;
  /** Shock years (base only) and recovery years (part of the bonus). */
  shockYears: number;
  recoveryYears: number;
  /** Balance left at the plan-to age, real $. */
  endBalance: number;
}

/** Start years a replay can use. */
export interface ReplayRange {
  /** First start year with data. */
  first: number;
  /** Last start year with a full window; null when no full window fits. */
  fullLast: number | null;
  /** Last start year at all (later full windows run out of data: the replay is partial). */
  partialLast: number;
  /** Last calendar year of the data. */
  dataLastYear: number;
}

/** What `simulate` returns: planSimulate minus the per-path rows, plus per-start-year lines. */
export interface SimBundle {
  /** The strategy that was run. */
  rule: RuleName;
  /** Plan horizon H0 in years. */
  horizon: number;
  /** Full start-year windows used. */
  windows: number;
  firstStartYear: number | null;
  lastStartYear: number | null;
  /** Fewer than 20 full windows: say so. */
  fewWindows: boolean;
  /** Floor in effect, real $; 0 when it is off, and for every strategy without one. */
  floor: number;
  /** True when that floor was worked out as the most that never failed, not typed or carried forward. */
  workedOut: boolean;
  percentiles: AgePercentiles;
  decades: DecadeAverage[];
  risk: RiskSummary;
  endBalances: EndBalances;
  badYear: BadYearPick | null;
  /** The "returns equal the assumed rate" path, with its rows. */
  fixed: PathResult;
  /** One line per full start year, in start-year order. */
  starts: StartYearSummary[];
  replayRange: ReplayRange | null;
}

/** Every yearly spending figure of a rule, pooled over all start years and all years, real $. */
export interface SpendSpread {
  lowest: number;
  p10: number;
  median: number;
  p90: number;
  highest: number;
}

export interface CompareBundleEntry {
  rule: RuleName;
  summary: ComparisonSummary;
  /** Spending in year 0 with today's valuation reading (the fixed-return path's first row), real $. Added for the comparison table. */
  firstYear?: number;
  /** Spread of all yearly spending figures, for the comparison chart. */
  spread?: SpendSpread;
  /** Start years that paid less than planned at some point ("ran out of money"). */
  ranOutStartYears?: (number | null)[];
  /** Total yearly spending paid, real $ to the nearest dollar: one list per start year, in the order of `CompareBundle.startYears`. */
  spend?: number[][];
  /** Balance at the start of each year, before the withdrawal, in the same layout. */
  balance?: number[][];
  /** Balance left at the plan-to age, one per start year. */
  end?: number[];
  /** First year index in which the rule could not pay what it set out to, or -1; one per start year. */
  shortAt?: number[];
}

export interface CompareBundle {
  /** Shared starting rate used for fixed, Vanguard and Guyton-Klinger. */
  rate: number;
  /** Combined rule first, then the comparison rules. */
  entries: CompareBundleEntry[];
  /** Spending (and balance) percentiles by age for the fixed-rate ("4% rule") comparison. */
  fixedPercentiles: AgePercentiles | null;
  /** The full start years behind `spend` and `balance`, in order. */
  startYears: number[];
  /** Person 1's age in each year of the plan. */
  ages: number[];
  /**
   * How kind the market was to each start year, whatever the rule: the level yearly withdrawal, as
   * a share of the starting portfolio, that would have used the portfolio up exactly at the end.
   */
  levelRates: number[];
}

export interface CompareRequestOptions {
  /** Shared starting rate (default 0.04). */
  rate?: number;
  /** Rules to run (default all five). */
  rules?: RuleName[];
}

export interface PortfolioForFloorBundle {
  floor: number;
  result: SolverResult;
}

/** How much lower every yearly return is in the second look at the most fixed costs (decimal). */
export const FIXED_COST_MARGIN = 0.01;

/** The most fixed costs again, with returns worse than the past record. */
export interface FixedCostsBundle {
  margin: number;
  /** The highest floor that never failed with every yearly return lower by `margin`, real $ (0 when none). */
  withMargin: number;
}

/** One start year, year by year, in whole dollars: just enough to draw it. */
export interface PathLine {
  startYear: number;
  /** The data end before the plan does, so the path is shorter than the horizon. */
  partial: boolean;
  spend: number[];
  /** The part of `spend` counted as base. */
  base: number[];
  /** Balance at the start of each year. */
  balance: number[];
  endBalance: number;
  lowestSpend: number;
  floorYears: number;
  /**
   * How good the market was for this start year, whatever the strategy: the level yearly withdrawal,
   * as a share of the starting portfolio, that would have used it up exactly at the end. Not
   * comparable on a partial path, which has fewer years to pay for.
   */
  levelRate: number;
  /** Positions of the years that could not pay what the strategy set out to (the floor, for base and bonus). */
  failed: number[];
  /** Positions of the shock years. */
  shock: number[];
}

/** Every start year with enough data to draw, in start-year order, for the picture at the top. */
export interface PathsBundle {
  /** The strategy that was run. */
  rule: RuleName;
  horizon: number;
  floor: number;
  /** True when that floor was worked out as the most that never failed, not typed or carried forward. */
  workedOut: boolean;
  lines: PathLine[];
}

/** The strategy to run on the plan: default the combined rule. `rate` is read only by the rules that start from one. */
export interface StrategyChoice {
  rule?: RuleName;
  rate?: number;
}

/** Arguments of each request kind. `january` uses the plan's January fields for year 0. */
export interface EngineRequests {
  simulate: { plan: Plan; january: boolean } & StrategyChoice;
  replay: { plan: Plan; january: boolean; startYear: number } & StrategyChoice;
  paths: { plan: Plan; january: boolean } & StrategyChoice;
  compare: { plan: Plan; january: boolean; options?: CompareRequestOptions };
  fixedCosts: { plan: Plan; january: boolean };
  safeFloor: { plan: Plan; january: boolean };
  portfolioForFloor: { plan: Plan; january: boolean; floor: number };
}

/** Answer of each request kind. */
export interface EngineResponses {
  simulate: SimBundle;
  /** null when the start year is outside the data. */
  replay: PathResult | null;
  paths: PathsBundle;
  compare: CompareBundle;
  fixedCosts: FixedCostsBundle;
  safeFloor: SolverResult;
  portfolioForFloor: PortfolioForFloorBundle;
}

export type EngineKind = keyof EngineRequests;

/** Page to worker. */
export interface WorkerRequest<K extends EngineKind = EngineKind> {
  id: number;
  kind: K;
  args: EngineRequests[K];
}

/** Worker to page. */
export type WorkerResponse<K extends EngineKind = EngineKind> =
  | { id: number; ok: true; kind: K; data: EngineResponses[K] }
  | { id: number; ok: false; kind: K; error: string };
