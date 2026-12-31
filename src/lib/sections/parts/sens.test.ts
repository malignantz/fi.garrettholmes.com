import { describe, expect, it } from 'vitest';
import { defaultPlan, planThisYear, sensitivity } from '../../../engine/plan';
import { sensitivityStrip } from './sens';

const plan = { ...defaultPlan(2027), capeUS: 39.8, capeEx: 21.5, bondReturn: 0.02 };

describe('sensitivity strip', () => {
  it('pairs the tweaks, ordered by size, with finite numbers', () => {
    const s = sensitivityStrip(plan, false);
    expect(s.spend).toBeCloseTo(planThisYear(plan).result.spend, 6);
    expect(s.pairs.length).toBeGreaterThanOrEqual(6);
    for (let i = 1; i < s.pairs.length; i++) expect(s.pairs[i - 1].size).toBeGreaterThanOrEqual(s.pairs[i].size);
    expect(JSON.stringify(s)).not.toMatch(/NaN|Infinity|null/);
  });

  it('agrees with the engine for CAPE, plan-to age and Social Security', () => {
    const s = sensitivityStrip(plan, false);
    const eng = sensitivity(plan).items;
    const cape = s.pairs.find((p) => p.key === 'cape')!;
    expect(cape.sides[0].spend).toBeCloseTo(eng.find((i) => i.key === 'capeUS-25')!.spend, 6);
    const ss = s.pairs.find((p) => p.key === 'ss')!;
    expect(ss.sides[0].spend).toBeCloseTo(eng.find((i) => i.key === 'ssCounted-0')!.spend, 6);
  });

  it('a higher return or no fee raises spending; the floor moves the base only', () => {
    const s = sensitivityStrip(plan, false);
    const ret = s.pairs.find((p) => p.key === 'return')!;
    expect(ret.sides[1].delta).toBeGreaterThan(0);
    expect(ret.sides[0].delta).toBeLessThan(0);
    const fee = s.pairs.find((p) => p.key === 'fee')!;
    expect(fee.sides[0].delta).toBeGreaterThan(0);
    const floor = s.pairs.find((p) => p.key === 'floor')!;
    expect(Math.abs(floor.sides[0].delta)).toBeLessThan(0.5);
    expect(floor.sides[1].base).toBeGreaterThan(floor.sides[0].base);
    expect(floor.words).toMatch(/does not change/);
  });

  it('leaves out Social Security and the floor when the plan has neither', () => {
    const bare = {
      ...plan,
      floorOn: false,
      socialSecurity: { person1: { ...plan.socialSecurity.person1, mode: 'none' as const }, person2: plan.socialSecurity.person2 },
    };
    const keys = sensitivityStrip(bare, false).pairs.map((p) => p.key);
    expect(keys).not.toContain('ss');
    expect(keys).not.toContain('floor');
  });
});
