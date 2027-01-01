// Aggregates across start years (spec section 12, docs/research/comparison-rules.md).
// Only full windows are summarised: partial paths (named-year replays) are filtered out.
import { CENT_TOLERANCE } from './defaults';
import type {
  AgePercentiles,
  BadYearPick,
  ComparisonSummary,
  DecadeAverage,
  EndBalances,
  HistoricalRun,
  LargestCut,
  PathResult,
  PercentileSeries,
  RiskSummary,
  WhereWhen,
} from './types';

/**
 * Percentile q (0..100) of values with linear interpolation between order statistics: the
 * method of numpy's default `percentile`, including its two-sided interpolation formula.
 * Returns 0 for an empty list.
 */
export function percentile(values: readonly number[], q: number): number {
  const n = values.length;
  if (n === 0) return 0;
  const sorted = values.slice().sort((a, b) => a - b);
  return percentileSorted(sorted, q);
}

/** percentile() on an already ascending-sorted list. */
export function percentileSorted(sorted: readonly number[], q: number): number {
  const n = sorted.length;
  if (n === 0) return 0;
  const quantile = q / 100;
  const vi = (n - 1) * quantile;
  if (vi <= 0) return sorted[0];
  if (vi >= n - 1) return sorted[n - 1];
  const lo = Math.floor(vi);
  const hi = lo + 1;
  const t = vi - lo;
  const a = sorted[lo];
  const b = sorted[hi];
  const diff = b - a;
  // numpy _lerp: a + diff * t, but b - diff * (1 - t) where t >= 0.5.
  return t >= 0.5 ? b - diff * (1 - t) : a + diff * t;
}

/** Arithmetic mean (0 for an empty list). */
export function mean(values: readonly number[]): number {
  if (values.length === 0) return 0;
  let s = 0;
  for (const v of values) s += v;
  return s / values.length;
}

function fullPaths(run: HistoricalRun | readonly PathResult[]): PathResult[] {
  const paths = Array.isArray(run) ? (run as PathResult[]) : (run as HistoricalRun).paths;
  return paths.filter((p) => !p.partial && p.rows.length > 0);
}

function series(columns: number[][]): PercentileSeries {
  const out: PercentileSeries = { p10: [], p50: [], p90: [] };
  for (const col of columns) {
    const sorted = col.slice().sort((a, b) => a - b);
    out.p10.push(percentileSorted(sorted, 10));
    out.p50.push(percentileSorted(sorted, 50));
    out.p90.push(percentileSorted(sorted, 90));
  }
  return out;
}

/** 10th, 50th and 90th percentile of actual spending and of start balance, by age. */
export function percentilesByAge(run: HistoricalRun | readonly PathResult[]): AgePercentiles {
  const paths = fullPaths(run);
  const n = paths.length ? Math.min(...paths.map((p) => p.rows.length)) : 0;
  const spendCols: number[][] = [];
  const balCols: number[][] = [];
  const ages: number[] = [];
  const ks: number[] = [];
  for (let k = 0; k < n; k++) {
    spendCols.push(paths.map((p) => p.rows[k].spendActual));
    balCols.push(paths.map((p) => p.rows[k].balance));
    ages.push(paths[0].rows[k].age);
    ks.push(k);
  }
  return { ages, k: ks, spend: series(spendCols), balance: series(balCols), windows: paths.length };
}

/** Decade averages by age band (40s, 50s, ...) of the percentile spending series. */
export function decadeAverages(p: AgePercentiles): DecadeAverage[] {
  const out: DecadeAverage[] = [];
  let i = 0;
  while (i < p.ages.length) {
    const decade = Math.floor(p.ages[i] / 10) * 10;
    const idx: number[] = [];
    while (i < p.ages.length && Math.floor(p.ages[i] / 10) * 10 === decade) idx.push(i++);
    out.push({
      decade,
      fromAge: p.ages[idx[0]],
      toAge: p.ages[idx[idx.length - 1]],
      p10: mean(idx.map((j) => p.spend.p10[j])),
      p50: mean(idx.map((j) => p.spend.p50[j])),
      p90: mean(idx.map((j) => p.spend.p90[j])),
    });
  }
  return out;
}

/** Falls closer than this count as equal when picking the largest one-year cut (spec section 12). */
const CUT_TIE = 1e-9;

/** Largest one-year fall in actual spending, as a share of the prior year, over the paths. */
export function largestCut(paths: readonly PathResult[]): LargestCut | null {
  let best: LargestCut | null = null;
  for (const p of paths) {
    for (let k = 1; k < p.rows.length; k++) {
      const from = p.rows[k - 1].spendActual;
      const to = p.rows[k].spendActual;
      if (!(from > 0) || !(to < from)) continue;
      // 1 - to / from, as the spec and the Python reference write it. With the limit on cuts many
      // years fall by exactly 25%; a fall counts as larger only by more than 1e-9, so ties go to the
      // earliest start year and year (spec section 12).
      const share = 1 - to / from;
      if (best === null || share > best.share + CUT_TIE) {
        best = { share, from, to, startYear: p.startYear, age: p.rows[k].age, k };
      }
    }
  }
  return best;
}

function lowest(paths: readonly PathResult[]): (WhereWhen & { value: number }) | null {
  let best: (WhereWhen & { value: number }) | null = null;
  for (const p of paths) {
    for (const row of p.rows) {
      if (best === null || row.spendActual < best.value) {
        best = { value: row.spendActual, startYear: p.startYear, age: row.age, k: row.k };
      }
    }
  }
  return best;
}

/** Risk summary (spec section 12) for the combined rule at floor F. */
export function riskSummary(run: HistoricalRun | readonly PathResult[], floor: number): RiskSummary {
  const paths = fullPaths(run);
  const floorTouches: RiskSummary['floorTouches'] = [];
  const failed: RiskSummary['failed'] = [];
  const ranOut: RiskSummary['ranOut'] = [];
  const shocks: RiskSummary['shocks'] = [];
  let floorYears = 0;
  let shockYears = 0;
  let recoveryYears = 0;
  for (const p of paths) {
    let touch = 0;
    let fail = 0;
    let firstFailAge = -1;
    let out = 0;
    let firstOutAge = -1;
    let sh = 0;
    let rec = 0;
    for (const row of p.rows) {
      if (floor > 0 && row.spendActual <= floor + CENT_TOLERANCE) touch++;
      if (row.failed) {
        fail++;
        if (firstFailAge < 0) firstFailAge = row.age;
      }
      if (row.ranOut) {
        out++;
        if (firstOutAge < 0) firstOutAge = row.age;
      }
      if (row.status === 'shock') sh++;
      else if (row.status === 'recovery') rec++;
    }
    if (touch > 0) floorTouches.push({ startYear: p.startYear, years: touch });
    if (fail > 0) failed.push({ startYear: p.startYear, years: fail, firstAge: firstFailAge });
    if (out > 0) ranOut.push({ startYear: p.startYear, years: out, firstAge: firstOutAge });
    shocks.push({ startYear: p.startYear, shock: sh, recovery: rec });
    floorYears += touch;
    shockYears += sh;
    recoveryYears += rec;
  }
  return {
    windows: paths.length,
    floor,
    floorTouches,
    floorYears,
    failed,
    ranOut,
    largestCut: largestCut(paths),
    shocks,
    shockYears,
    recoveryYears,
    lowestSpend: lowest(paths),
  };
}

/** End balance (at the plan-to age) per start year, with percentiles. */
export function endBalances(run: HistoricalRun | readonly PathResult[]): EndBalances {
  const paths = fullPaths(run);
  const values = paths.map((p) => ({ startYear: p.startYear, value: p.rows[p.rows.length - 1].endBalance }));
  const sorted = values.map((v) => v.value).sort((a, b) => a - b);
  return {
    values,
    p10: percentileSorted(sorted, 10),
    p50: percentileSorted(sorted, 50),
    p90: percentileSorted(sorted, 90),
  };
}

/** Mean actual spending over each path's whole life, in path order. */
export function lifetimeAverages(run: HistoricalRun | readonly PathResult[]): { startYear: number | null; value: number }[] {
  return fullPaths(run).map((p) => ({ startYear: p.startYear, value: mean(p.rows.map((r) => r.spendActual)) }));
}

/** Comparison summary for one rule's run (docs/research/comparison-rules.md). */
export function comparisonSummary(run: HistoricalRun): ComparisonSummary {
  const paths = fullPaths(run);
  const firstDecade = paths.map((p) => mean(p.rows.slice(0, 10).map((r) => r.spendActual)));
  const mins = paths.map((p) => Math.min(...p.rows.map((r) => r.spendActual)));
  const low = lowest(paths);
  const ends = paths.map((p) => p.rows[p.rows.length - 1].endBalance);
  const life = lifetimeAverages(paths).map((x) => x.value);
  const failedStartYears = paths.filter((p) => p.failed).map((p) => p.startYear);
  return {
    rule: run.rule,
    windows: paths.length,
    firstDecade: { p10: percentile(firstDecade, 10), median: percentile(firstDecade, 50) },
    lowestYear: {
      worst: low ? low.value : 0,
      worstStartYear: low ? low.startYear : null,
      worstAge: low ? low.age : 0,
      median: percentile(mins, 50),
    },
    largestCut: largestCut(paths),
    endBalance: { p10: percentile(ends, 10), median: percentile(ends, 50) },
    failedCount: failedStartYears.length,
    failedStartYears,
    lifetime: { p10: percentile(life, 10), median: percentile(life, 50) },
  };
}

/**
 * A representative bad start year for the replay view: the start year whose lifetime average
 * spending is nearest the 10th percentile of lifetime averages (ties: the lower average, then the
 * earlier start year).
 */
export function representativeBadYear(run: HistoricalRun | readonly PathResult[]): BadYearPick | null {
  const life = lifetimeAverages(run);
  if (life.length === 0) return null;
  const p10 = percentile(
    life.map((x) => x.value),
    10,
  );
  let best = life[0];
  let bestGap = Math.abs(best.value - p10);
  for (const x of life.slice(1)) {
    const gap = Math.abs(x.value - p10);
    if (gap < bestGap || (gap === bestGap && x.value < best.value)) {
      best = x;
      bestGap = gap;
    }
  }
  return { startYear: best.startYear, lifetimeAverage: best.value, p10 };
}

/**
 * The level withdrawal, as a share of the starting balance, that uses the balance up exactly at the
 * end of the last year: taken at the start of each year, with the year's real return after it. It
 * depends only on the returns and their order, so it ranks start years without favouring any rule.
 * 0 for an empty list.
 */
export function levelWithdrawalRate(realReturns: readonly number[]): number {
  let growth = 1;
  let annuity = 0;
  for (const r of realReturns) {
    if (!(growth > 0)) break;
    annuity += 1 / growth;
    growth *= 1 + r;
  }
  return annuity > 0 ? 1 / annuity : 0;
}

export interface StartYearStats {
  /** Start year. */
  startYear: number | null;
  /** Lowest actual spending in the path, real $/year. */
  minSpend: number;
  /** Largest one-year fall in actual spending as a share of the prior year (0 if it never fell). */
  maxCut: number;
  /** Years that failed (floor not paid). */
  failedYears: number;
  /** Years at the floor (spendActual <= F + 0.005; 0 when F is 0). */
  floorYears: number;
  /** Shock and recovery years. */
  shock: number;
  recovery: number;
  /** Balance at the end of the last year, real $. */
  endBalance: number;
  /** Annualised (geometric) real portfolio return over the path, after fee and haircut. */
  lifetimeRealReturn: number;
  /** Mean actual spending over the path, real $/year. */
  lifetimeAverage: number;
}

/** One line per start year, for the risk table. */
export function perStartYear(run: HistoricalRun | readonly PathResult[], floor: number): StartYearStats[] {
  return fullPaths(run).map((p) => {
    let minSpend = Infinity;
    let maxCut = 0;
    let failedYears = 0;
    let floorYears = 0;
    let shock = 0;
    let recovery = 0;
    let growth = 1;
    for (let k = 0; k < p.rows.length; k++) {
      const row = p.rows[k];
      if (row.spendActual < minSpend) minSpend = row.spendActual;
      if (k > 0) {
        const from = p.rows[k - 1].spendActual;
        if (from > 0 && row.spendActual < from) maxCut = Math.max(maxCut, 1 - row.spendActual / from);
      }
      if (row.failed) failedYears++;
      if (floor > 0 && row.spendActual <= floor + CENT_TOLERANCE) floorYears++;
      if (row.status === 'shock') shock++;
      else if (row.status === 'recovery') recovery++;
      growth *= 1 + row.realReturn;
    }
    return {
      startYear: p.startYear,
      minSpend,
      maxCut,
      failedYears,
      floorYears,
      shock,
      recovery,
      endBalance: p.rows[p.rows.length - 1].endBalance,
      lifetimeRealReturn: growth ** (1 / p.rows.length) - 1,
      lifetimeAverage: mean(p.rows.map((r) => r.spendActual)),
    };
  });
}
