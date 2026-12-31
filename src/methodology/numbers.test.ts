import { describe, expect, it } from 'vitest';
import { cents, dataFacts, monthName, pct, workedExample } from './numbers';
import { TOC } from './toc';

describe('worked example', () => {
  const ex = workedExample(2026);
  it('is the engine’s own arithmetic on the default plan', () => {
    const t = ex.t;
    expect(t.wealth).toBeCloseTo(ex.plan.portfolio + t.pv, 6);
    expect(t.target).toBeCloseTo(t.wealth * t.factor * ex.plan.tilt, 6);
    expect(t.base).toBe(ex.floor);
    expect(t.bonus).toBeCloseTo(t.target - t.base, 6);
  });
  it('counts Social Security at its share', () => {
    const ss = ex.plan.socialSecurity.person1;
    expect(ex.ssYearly).toBeCloseTo(12 * ss.monthlyBenefitAtClaim * ss.countedShare, 9);
    expect(ex.ssStartsIn).toBe(ss.claimAge - ex.plan.person1.age);
    expect(ex.noSs.pv).toBe(0);
  });
  it('the US-only signal uses the US CAPE for both readings', () => {
    expect(ex.usOnly.ret.ey).toBeCloseTo(1 / ex.plan.capeUS, 12);
  });
});

describe('data facts', () => {
  it('counts complete windows from the first CAPE year', () => {
    const d = dataFacts();
    expect(d.firstCapeYear).toBe(1881);
    expect(d.windows(60)).toBe(81);
    expect(d.lastStartYear(60)).toBe(1961);
  });
});

describe('formatting and contents', () => {
  it('formats', () => {
    expect(monthName('2026-12')).toBe('December 2026');
    expect(monthName('2026')).toBe('2026');
    expect(pct(0.0393935, 2)).toBe('3.94%');
    expect(cents(46905.088)).toBe('$46,905.09');
  });
  it('keeps the anchors other pages link to', () => {
    const ids = TOC.map((e) => e.id);
    for (const id of ['the-rule', 'data', 'comparison-rules', 'research', 'limits', 'licences', 'changes', 'social-security']) {
      expect(ids).toContain(id);
    }
    expect(new Set(ids).size).toBe(ids.length);
  });
});
