// End-to-end checks on the synthetic fixture (tests/fixtures/returns-synthetic.json, same format
// as src/data/returns.json but NOT real data: 1871-1960, CAPE from 1881).
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import {
  compareRules,
  defaultPlan,
  percentile,
  planCompare,
  planPortfolioForFloor,
  planReplay,
  planSafeFloor,
  planSimulate,
  planToEngine,
  ruleFor,
  simulateHistorical,
} from '../src/engine';
import type { ReturnsData } from '../src/engine';

const data: ReturnsData = JSON.parse(
  readFileSync(fileURLToPath(new URL('./fixtures/returns-synthetic.json', import.meta.url)), 'utf8'),
);
// Pinned market values: tests never depend on src/data/defaults.json's numbers.
const plan = { ...defaultPlan(2027), capeUS: 39.8, capeEx: 21.5, bondReturn: 0.02 };

describe('historical simulation on the synthetic fixture', () => {
  const sim = planSimulate(plan, data);

  it('uses every full 60-year window from 1881', () => {
    expect(sim.historical.windows).toBe(1960 - 60 + 1 - 1881 + 1);
    expect(sim.historical.firstStartYear).toBe(1881);
    expect(sim.historical.lastStartYear).toBe(1901);
    expect(sim.historical.fewWindows).toBe(false);
    for (const p of sim.historical.paths) {
      expect(p.partial).toBe(false);
      expect(p.rows.length).toBe(60);
      expect(p.rows[0].year).toBe(p.startYear);
      expect(p.rows[59].age).toBe(99);
    }
  });

  it('warns when fewer than 20 windows fit', () => {
    const run = simulateHistorical({ ...sim.inputs, horizon: 75 }, data);
    expect(run.windows).toBe(6);
    expect(run.fewWindows).toBe(true);
  });

  it('uses the January CAPE of each simulated year for r', () => {
    const p = sim.historical.paths[3];
    const i = p.startYear! + 10 - data.firstYear;
    const cape = data.capeUS[i]!;
    const ey = 0.6 / cape + (1 - 0.6) / cape;
    const rVal = Math.min(Math.max(0.0175 + 0.5 * ey, 0.03), 0.07);
    expect(p.rows[10].r).toBe((0.045 + rVal) / 2 - 0.001);
  });

  it('chains balances and returns year to year', () => {
    for (const p of sim.historical.paths) {
      for (let k = 1; k < p.rows.length; k++) expect(p.rows[k].balance).toBe(p.rows[k - 1].endBalance);
      const i = p.startYear! - data.firstYear;
      const real0 = 1 * (0.6 * data.usStock[i] + (1 - 0.6) * data.exUsStock[i]) + (1 - 1) * data.usBond[i] - 0.001 - 0;
      expect(p.rows[0].realReturn).toBe(real0);
      expect(p.rows[0].nominalReturn).toBe((1 + real0) * (1 + data.inflation[i]) - 1);
    }
  });

  it('percentiles, decades, risk and end balances are consistent with the paths', () => {
    expect(sim.percentiles.ages.length).toBe(60);
    const col = sim.historical.paths.map((p) => p.rows[20].spendActual);
    expect(sim.percentiles.spend.p10[20]).toBe(percentile(col, 10));
    expect(sim.decades.map((d) => d.decade)).toEqual([40, 50, 60, 70, 80, 90]);
    expect(sim.risk.windows).toBe(21);
    expect(sim.risk.failed.length).toBe(sim.historical.paths.filter((p) => p.failed).length);
    expect(sim.endBalances.values.length).toBe(21);
    expect(sim.badYear).not.toBeNull();
    expect(sim.fixed.rows.length).toBe(60);
  });

  it('results are plain JSON (a Web Worker can post them)', () => {
    const back = JSON.parse(JSON.stringify(sim));
    expect(back).toEqual(sim);
  });
});

describe('named-year replay', () => {
  it('a start year near the end of the data is partial and labelled', () => {
    const p = planReplay(plan, data, 1931)!;
    expect(p.partial).toBe(true);
    expect(p.years).toBe(30);
    expect(p.rows[29].year).toBe(1960);
  });
  it('year 0 of a replay matches the full run', () => {
    const p = planReplay(plan, data, 1890)!;
    const full = planSimulate(plan, data).historical.paths.find((x) => x.startYear === 1890)!;
    expect(p.rows).toEqual(full.rows);
  });
});

describe('comparison and solvers end to end', () => {
  it('runs all five rules on the same inputs', () => {
    const c = planCompare(plan, data);
    expect(c.map((e) => e.rule)).toEqual(['combined', 'fixed', 'vanguard', 'gk', 'vpw']);
    for (const e of c) {
      expect(e.summary.windows).toBe(21);
      expect(e.percentiles.ages.length).toBe(60);
    }
    const fixed = c[1];
    expect(fixed.percentiles.spend.p50[0]).toBeCloseTo(0.04 * 1_000_000 + 0, 6);
  });

  it('the shared rate applies to fixed, Vanguard and GK', () => {
    const { inputs } = planToEngine(plan);
    const c = compareRules(inputs, data, { rate: 0.035, rules: ['fixed'] });
    expect(c[0].percentiles.spend.p50[0]).toBeCloseTo(35000, 6);
  });

  it('solvers report start years tested', () => {
    const f = planSafeFloor(plan, data);
    expect(f.startYearsTested).toBe(21);
    expect(f.value).not.toBeNull();
    const P = planPortfolioForFloor(plan, data, 30000);
    expect(P.startYearsTested).toBe(21);
    expect(P.value).not.toBeNull();
    // the portfolio found is enough for the floor
    const { inputs } = planToEngine({ ...plan, portfolio: P.value!, floorFollowsPortfolio: false, floor: 30000 });
    const run = simulateHistorical(inputs, data, { rule: ruleFor('combined') });
    expect(run.paths.every((p) => !p.failed)).toBe(true);
  });

  it('a full recalculation is fast enough for every keystroke', () => {
    const t0 = performance.now();
    planSimulate(plan, data);
    planCompare(plan, data);
    planSafeFloor(plan, data);
    const ms = performance.now() - t0;
    expect(ms).toBeLessThan(2000);
  });
});
