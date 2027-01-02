import { describe, expect, it } from 'vitest';
import { showcase } from './showcase';

describe('the base and bonus page', () => {
  const s = showcase(2026);
  it('compares all five strategies over the same start years, base and bonus first', () => {
    expect(s.record).toEqual({ windows: 81, firstStartYear: 1881, lastStartYear: 1961 });
    expect(s.rows.map((r) => r.rule)).toEqual(['combined', 'fixed', 'vanguard', 'gk', 'vpw']);
  });
  it('supports what the page says about them', () => {
    const by = Object.fromEntries(s.rows.map((r) => [r.rule, r]));
    // "the floor would have been paid in every start year"
    expect(by.combined.short).toBe(0);
    expect(by.combined.lowest).toBeGreaterThanOrEqual(s.floor - 0.01);
    // "the best worst year of the five", and "three of the others spent more in a typical start year"
    for (const r of s.rows) if (r.rule !== 'combined') expect(r.lowest).toBeLessThan(by.combined.lowest);
    for (const k of ['vanguard', 'gk', 'vpw']) expect(by[k].average).toBeGreaterThan(by.combined.average);
    // "The 4% rule spends less in a typical start year and runs short in some"
    expect(by.fixed.short).toBeGreaterThan(0);
    expect(by.fixed.average).toBeLessThan(by.combined.average);
    // the limit on cuts
    expect(by.combined.cut!.share).toBeLessThanOrEqual(s.plan.cutLimit.maxCut + 1e-9);
  });
  it('supports the reasons and the drawbacks it gives', () => {
    const by = Object.fromEntries(s.rows.map((r) => [r.rule, r]));
    const v = by.combined.steps;
    // "more of the money comes while you can use it"
    for (const k of ['fixed', 'vanguard', 'gk', 'vpw']) expect(v.early).toBeGreaterThan(by[k].steps.early);
    // "counting stock prices makes it steadier", "barely changed how much was spent by 70", "did not prevent failures"
    expect(v.change).toBeLessThan(s.noPrices.change - 0.01);
    expect(Math.abs(v.early / s.noPrices.early - 1)).toBeLessThan(0.02);
    // "bumpier than Vanguard or Guyton-Klinger"
    for (const k of ['vanguard', 'gk']) {
      expect(v.change).toBeGreaterThan(by[k].steps.change);
      expect(v.bigCuts).toBeGreaterThan(by[k].steps.bigCuts);
    }
    // the study's figures (docs/research/b9-smoothness.md), whose base is the older $30,000
    expect(v.change).toBeCloseTo(0.077, 2);
    expect(s.noPrices.change).toBeCloseTo(0.091, 2);
    expect(by.vanguard.steps.early).toBeCloseTo(1_590_776, -1);
    expect(by.gk.steps.early).toBeCloseTo(1_548_967, -1);
    // "it keeps a base you can budget around"
    expect(by.combined.belowBase).toBe(0);
    expect(by.vpw.belowBase).toBeGreaterThan(by.gk.belowBase);
    expect(by.gk.belowBase).toBeGreaterThan(by.vanguard.belowBase);
    expect(by.vanguard.belowBase).toBeGreaterThan(0);
    // "the balance at the end is usually the smallest of the five"
    for (const r of s.rows) if (r.rule !== 'combined') expect(r.end).toBeGreaterThan(by.combined.end);
  });
  it('has the replay it draws', () => {
    expect(s.replay?.partial).toBe(false);
    // "cut by 1932. It recovered, sank again, and was highest late in the plan"
    const spend = s.replay!.rows.map((r) => r.spendActual);
    expect(Math.min(...spend.slice(0, 5))).toBe(Math.min(...spend));
    expect(Math.max(...spend.slice(5, 15))).toBeGreaterThan(45_000);
    expect(Math.min(...spend.slice(15, 25))).toBeLessThan(32_000);
    expect(spend.indexOf(Math.max(...spend))).toBeGreaterThan(spend.length / 2);
  });
});
