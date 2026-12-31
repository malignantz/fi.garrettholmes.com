import { describe, expect, it } from 'vitest';
import { withDefaults } from './defaults';
import { replayStartYear, simulateHistorical, startYearRange } from './simulate';
import { highestSafeFloor, portfolioForFloor } from './solvers';
import { thisYear } from './thisYear';
import type { ReturnsData } from './types';

// Synthetic 30-year data set: a steady 5% real with two crashes.
function synthetic(): ReturnsData {
  const firstYear = 1880;
  const lastYear = 1909;
  const n = lastYear - firstYear + 1;
  const us = Array.from({ length: n }, (_, i) => [0.05, 0.08, -0.04, 0.12, 0.03][i % 5]);
  us[1890 - firstYear] = -0.32;
  us[1891 - firstYear] = -0.18;
  us[1900 - firstYear] = -0.25;
  return {
    firstYear,
    lastYear,
    usStock: us,
    exUsStock: us.map((x) => x * 0.9),
    usBond: new Array(n).fill(0.01),
    bill: new Array(n).fill(0.0),
    inflation: new Array(n).fill(0.02),
    capeUS: Array.from({ length: n }, (_, i) => (i === 0 ? null : 12 + (i % 7))),
  };
}

const inputs = (over: Record<string, unknown> = {}) =>
  withDefaults({
    portfolio: 1_000_000,
    age: 85,
    horizon: 15,
    capeUS: 30,
    capeEx: 20,
    wUS: 0.6,
    stockShare: 1,
    rBond: 0.02,
    fee: 0.001,
    floor: 30000,
    ...over,
  });

const data = synthetic();
const neverFails = (F: number, P = 1_000_000) =>
  simulateHistorical(inputs({ floor: F, portfolio: P }), data, { collectRows: false }).paths.every((p) => !p.failed);

describe('historical windows', () => {
  it('start years run from the first CAPE year to lastYear - H0 + 1', () => {
    expect(startYearRange(data, 15)).toEqual({ first: 1881, last: 1895 });
    const run = simulateHistorical(inputs(), data);
    expect(run.windows).toBe(15);
    expect(run.fewWindows).toBe(true);
    expect(run.paths[0].rows[0].year).toBe(1881);
    expect(run.paths[0].rows[0].r).toBe(thisYear(inputs({ capeUS: 13, capeEx: 13 })).r);
  });
  it('a named replay may be partial and says so', () => {
    const p = replayStartYear(inputs(), data, 1900)!;
    expect(p.partial).toBe(true);
    expect(p.years).toBe(10);
    expect(p.horizon).toBe(15);
    expect(replayStartYear(inputs(), data, 1881)!.partial).toBe(false);
    expect(replayStartYear(inputs(), data, 1700)).toBeNull();
  });
});

describe('solvers (section 13)', () => {
  it('highest safe floor matches a brute-force search', () => {
    const res = highestSafeFloor(inputs(), data);
    expect(res.startYearsTested).toBe(15);
    expect(res.value).not.toBeNull();
    const v = res.value!;
    expect(v % 100).toBe(0);
    expect(neverFails(v)).toBe(true);
    if (!res.atUpperBound) expect(neverFails(v + 100)).toBe(false);
    // brute force over every $100 step up to the first-year target
    const top = Math.floor(thisYear(inputs()).total / 100);
    let best = 0;
    for (let m = 0; m <= top; m++) {
      if (neverFails(m * 100)) best = m;
      else break;
    }
    expect(v).toBe(best * 100);
    expect(res.evaluations).toBeLessThan(20);
  });

  it('portfolio needed for a floor matches a direct check', () => {
    const F = 60000;
    const res = portfolioForFloor(inputs(), data, F);
    expect(res.value).not.toBeNull();
    const P = res.value!;
    expect(P % 1000).toBe(0);
    expect(neverFails(F, P)).toBe(true);
    expect(neverFails(F, P - 1000)).toBe(false);
    expect(res.startYearsTested).toBe(15);
  });

  it('respects the haircut: a worse future needs a lower floor', () => {
    const a = highestSafeFloor(inputs(), data).value!;
    const b = highestSafeFloor(inputs({ haircut: 0.02 }), data).value!;
    expect(b).toBeLessThanOrEqual(a);
  });

  it('reports no windows when the horizon is longer than the data', () => {
    const res = highestSafeFloor(inputs({ horizon: 40 }), data);
    expect(res.value).toBeNull();
    expect(res.startYearsTested).toBe(0);
  });
});
