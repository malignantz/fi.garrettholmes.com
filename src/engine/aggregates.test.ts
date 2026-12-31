import { describe, expect, it } from 'vitest';
import {
  comparisonSummary,
  decadeAverages,
  endBalances,
  largestCut,
  percentile,
  percentilesByAge,
  representativeBadYear,
  riskSummary,
} from './aggregates';
import type { AgePercentiles, HistoricalRun, PathResult, YearRow } from './types';

describe('percentile (numpy default linear interpolation)', () => {
  // Expected values computed with numpy 2.6.0 np.percentile.
  it('matches numpy on small lists', () => {
    expect([10, 25, 40, 50, 90].map((q) => percentile([1, 2, 3, 4], q))).toEqual([1.3, 1.75, 2.2, 2.5, 3.7]);
    expect([10, 25, 40, 50, 90].map((q) => percentile([15, 20, 35, 40, 50], q))).toEqual([17, 20, 29, 35, 46]);
  });
  it('matches numpy to the last bit, including the t >= 0.5 branch', () => {
    const v = [0.1, 0.7, 0.3, 0.9, 0.2, 0.55, 0.61];
    expect([10, 25, 40, 50, 90].map((q) => percentile(v, q))).toEqual([
      0.16000000000000003, 0.25, 0.40000000000000013, 0.55, 0.78,
    ]);
    const m = [47089.04, 31000.5, 30000, 52000.25, 29999.99, 41234.567, 38000.1, 60000.9, 45000];
    expect([10, 25, 40, 50, 90].map((q) => percentile(m, q))).toEqual([
      29999.998, 31000.5, 38646.9934, 41234.567, 53600.380000000005,
    ]);
  });
  it('handles one value, the ends and empty lists', () => {
    expect(percentile([7], 90)).toBe(7);
    expect(percentile([3, 1, 2], 0)).toBe(1);
    expect(percentile([3, 1, 2], 100)).toBe(3);
    expect(percentile([], 50)).toBe(0);
    expect(percentile(Array.from({ length: 81 }, (_, i) => i), 10)).toBe(8);
  });
  it('does not reorder its input', () => {
    const v = [3, 1, 2];
    percentile(v, 50);
    expect(v).toEqual([3, 1, 2]);
  });
});

function row(k: number, spendActual: number, extra: Partial<YearRow> = {}): YearRow {
  return {
    year: 2000 + k, k, age: 40 + k, balance: 1000 - k, r: 0.04, H: 10, pv: 0, target: spendActual, total: spendActual,
    base: 0, bonus: 0, spend: spendActual, spendActual, withdrawal: spendActual, scheduled: null, shortfall: 0, income: 0, oneOff: 0,
    status: 'normal', bonusShare: 1, stockShare: 1, realReturn: 0, nominalReturn: 0, inflation: 0,
    endBalance: 1000 - k - 1, failed: false, ranOut: false, ...extra,
  };
}

function path(startYear: number, spends: number[], extra: (k: number) => Partial<YearRow> = () => ({})): PathResult {
  const rows = spends.map((s, k) => row(k, s, extra(k)));
  return {
    rule: 'combined', kind: 'historical', label: String(startYear), startYear, partial: false,
    years: rows.length, horizon: rows.length, failed: rows.some((r) => r.failed),
    failedYears: rows.filter((r) => r.failed).length, ranOut: false, rows,
  };
}

const run = (paths: PathResult[]): HistoricalRun => ({
  rule: 'combined', horizon: paths[0].rows.length, paths, windows: paths.length,
  firstStartYear: paths[0].startYear, lastStartYear: paths[paths.length - 1].startYear, fewWindows: true,
});

describe('aggregates over start years', () => {
  const paths = [
    path(1900, [100, 110, 90, 95]),
    path(1901, [100, 50, 60, 70], (k) => ({ status: k === 1 ? 'shock' : k === 2 ? 'recovery' : 'normal', failed: k === 1 })),
    path(1902, [120, 130, 140, 150]),
    path(1903, [80, 80, 30, 30], (k) => ({ endBalance: k === 3 ? 5 : 900 })),
  ];
  const r = run(paths);

  it('percentiles by age', () => {
    const p = percentilesByAge(r);
    expect(p.ages).toEqual([40, 41, 42, 43]);
    expect(p.windows).toBe(4);
    expect(p.spend.p50[0]).toBe(percentile([100, 100, 120, 80], 50));
    expect(p.spend.p10[2]).toBe(percentile([90, 60, 140, 30], 10));
    expect(p.balance.p90[1]).toBe(999);
  });

  it('ignores partial paths', () => {
    const partial = { ...path(1950, [1, 1]), partial: true };
    expect(percentilesByAge([...paths, partial]).windows).toBe(4);
  });

  it('risk summary', () => {
    const s = riskSummary(r, 60);
    expect(s.windows).toBe(4);
    expect(s.floorTouches).toEqual([
      { startYear: 1901, years: 2 },
      { startYear: 1903, years: 2 },
    ]);
    expect(s.floorYears).toBe(4);
    expect(s.failed).toEqual([{ startYear: 1901, years: 1, firstAge: 41 }]);
    expect(s.largestCut).toEqual({ share: 0.625, from: 80, to: 30, startYear: 1903, age: 42, k: 2 });
    expect(s.shockYears).toBe(1);
    expect(s.recoveryYears).toBe(1);
    expect(s.shocks[1]).toEqual({ startYear: 1901, shock: 1, recovery: 1 });
    expect(s.lowestSpend).toEqual({ value: 30, startYear: 1903, age: 42, k: 2 });
    // the cut is a share of the prior year: 1901's 100 -> 50 is 50%, less than 1903's 80 -> 30
    expect(largestCut(paths.slice(0, 2))).toEqual({ share: 0.5, from: 100, to: 50, startYear: 1901, age: 41, k: 1 });
  });

  it('no floor touches are counted when the floor is off', () => {
    expect(riskSummary(r, 0).floorTouches).toEqual([]);
  });

  it('end balances', () => {
    const e = endBalances(r);
    expect(e.values.map((v) => v.value)).toEqual([996, 996, 996, 5]);
    expect(e.p50).toBe(996);
    expect(e.p10).toBe(percentile([996, 996, 996, 5], 10));
  });

  it('decade averages by age band', () => {
    const p: AgePercentiles = {
      ages: [47, 48, 49, 50, 51],
      k: [0, 1, 2, 3, 4],
      spend: { p10: [1, 2, 3, 10, 20], p50: [2, 4, 6, 20, 40], p90: [3, 6, 9, 30, 60] },
      balance: { p10: [], p50: [], p90: [] },
      windows: 3,
    };
    expect(decadeAverages(p)).toEqual([
      { decade: 40, fromAge: 47, toAge: 49, p10: 2, p50: 4, p90: 6 },
      { decade: 50, fromAge: 50, toAge: 51, p10: 15, p50: 30, p90: 45 },
    ]);
  });

  it('comparison summary', () => {
    const c = comparisonSummary(r);
    expect(c.windows).toBe(4);
    expect(c.firstDecade.median).toBe(percentile([98.75, 70, 135, 55], 50));
    expect(c.lowestYear.worst).toBe(30);
    expect(c.lowestYear.worstStartYear).toBe(1903);
    expect(c.lowestYear.median).toBe(percentile([90, 50, 120, 30], 50));
    expect(c.failedCount).toBe(1);
    expect(c.failedStartYears).toEqual([1901]);
    expect(c.endBalance.median).toBe(996);
  });

  it('representative bad start year is the one nearest the 10th percentile of lifetime averages', () => {
    // lifetime averages: 98.75, 70, 135, 55 -> p10 = 59.5 -> nearest is 1903 (55)
    const b = representativeBadYear(r)!;
    expect(b.p10).toBeCloseTo(59.5, 12);
    expect(b.startYear).toBe(1903);
    expect(b.lifetimeAverage).toBe(55);
  });
});
