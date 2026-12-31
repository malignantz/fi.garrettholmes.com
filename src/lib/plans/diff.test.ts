import { describe, expect, it } from 'vitest';
import { defaultPlan } from '../../engine/plan';
import { planDifferences } from './diff';

describe('plan differences', () => {
  it('lists nothing for the same plan', () => {
    expect(planDifferences(defaultPlan(2026), defaultPlan(2026))).toEqual([]);
  });
  it('labels each difference in words, in a fixed order', () => {
    const a = defaultPlan(2026);
    const b = defaultPlan(2026);
    b.portfolio = 1_500_000;
    b.person1.age = 45;
    b.taxRate = 0.15;
    b.floorOn = false;
    const d = planDifferences(a, b);
    expect(d.map((x) => x.key)).toEqual(['portfolio', 'age1', 'floor', 'taxRate']);
    expect(d[0]).toEqual({ key: 'portfolio', label: 'Portfolio', a: '$1,000,000', b: '$1,500,000' });
    expect(d[2].b).toBe('off');
  });
  it('shows January fields only when asked', () => {
    const a = defaultPlan(2026);
    const b = defaultPlan(2026);
    b.january.lastYearReturn = -0.25;
    expect(planDifferences(a, b)).toEqual([]);
    expect(planDifferences(a, b, { january: true }).map((x) => x.label)).toEqual(['Last year’s return']);
  });
});

describe('shock rule in words', () => {
  it('describes each variant from the plan, and never mentions a peak balance', async () => {
    const { shockWords } = await import('./diff');
    const p = defaultPlan(2026);
    p.shock.on = false;
    expect(shockWords(p)).toBe('off');
    p.shock.on = true;
    p.shock.variant = 'graduated';
    expect(shockWords(p)).toMatch(/shrinks from all to none as last year’s fall goes from 10% to 30%/);
    p.shock.variant = 'cliff';
    expect(shockWords(p)).toMatch(/no bonus the year after a fall of 20% or more/);
    const b = defaultPlan(2026);
    b.january.peakBalance = 2e6;
    expect(planDifferences(defaultPlan(2026), b, { january: true })).toEqual([]);
  });
});
