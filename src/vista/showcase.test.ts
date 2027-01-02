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
