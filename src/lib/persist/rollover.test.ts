import { describe, expect, it } from 'vitest';
import { defaultPlan, sanitizePlan } from '../../engine/plan';
import { decodeFragment, encodePlan } from './link';
import { rollJanuaryToYear } from './rollover';

describe('rollJanuaryToYear', () => {
  const made = (): Record<string, unknown> => {
    const p = defaultPlan(2026) as unknown as Record<string, unknown>;
    p.january = { ...(p.january as object), lastYearBase: 29_000, lastYearInflation: 0.027, lastYearReturn: 0.12, lastYearSpend: 45_000, lastYearPlanned: 47_000 };
    return p;
  };

  it('leaves a plan of this year alone', () => {
    const p = made();
    expect(rollJanuaryToYear(p, 2026)).toBe(p);
  });

  it('one year on: last year becomes the year before, the rest is cleared, ages count up', () => {
    const { plan } = sanitizePlan(rollJanuaryToYear(made(), 2027), 2027);
    expect(plan.january.lastYearBase).toBeNull();
    expect(plan.january.lastYearInflation).toBeNull();
    expect(plan.january.lastYearReturn).toBeNull();
    expect(plan.january.lastYearSpend).toBeNull();
    expect(plan.january.lastYearPlanned).toBeNull();
    expect(plan.january.returnYearBefore).toBe(0.12);
    expect(plan.january.inflationYearBefore).toBe(0.027);
    expect(plan.person1.age).toBe(41);
  });

  it('two years on: everything is cleared', () => {
    const { plan } = sanitizePlan(rollJanuaryToYear(made(), 2028), 2028);
    expect(plan.january.returnYearBefore).toBeNull();
    expect(plan.january.inflationYearBefore).toBeNull();
    expect(plan.person1.age).toBe(42);
  });

  it('applies to a link opened in a later year', () => {
    const { plan } = sanitizePlan(made(), 2026);
    const hash = encodePlan(plan);
    const back = decodeFragment(hash, 2027);
    expect(back?.plan.january.lastYearBase).toBeNull();
    expect(back?.plan.person1.age).toBe(41);
  });
});
