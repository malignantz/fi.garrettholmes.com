import { describe, expect, it } from 'vitest';
import { defaultPlan, planThisYear } from '../../engine/plan';
import { moneyHero } from '../format';
import { plainSummary } from './summary';

describe('plain-language summary', () => {
  it('states the year’s figure, base and bonus, and stays honest', () => {
    const plan = defaultPlan(2026);
    const t = planThisYear(plan);
    const s = plainSummary(plan, t, null);
    expect(s).toContain(`At 40 with $1,000,000, the rule suggests spending about ${moneyHero(t.result.spend)} this year`);
    expect(s).toContain(`${moneyHero(t.result.base)} base and a`);
    expect(s).toContain(`only the ${moneyHero(t.floor)} floor holds`);
    expect(s).not.toMatch(/base that holds/);
    expect(s).toContain('Social Security of $1,800 a month from 67, counted at 80%');
    expect(s).not.toMatch(/\b(will|safe|guaranteed)\b/i);
    expect(s).toMatch(/could be worse/);
  });
  it('says when the limit on cuts holds this year’s spending up, and when it cannot apply', () => {
    const plan = defaultPlan(2027);
    plan.portfolio = 600_000;
    plan.floorFollowsPortfolio = false;
    plan.january = { ...plan.january, lastYearBase: 31000, lastYearInflation: 0.03, lastYearPlanned: 52000 };
    const t = planThisYear(plan, { january: true });
    expect(t.result.cutLimit.bound).toBe(true);
    const s = plainSummary(plan, t, null);
    expect(s).toContain(`holds spending at 75% of last year’s ${moneyHero(t.result.cutLimit.spendPrev!)}`);
    expect(s).toContain('comes out of later years');
    const none = { ...plan, january: { ...plan.january, lastYearPlanned: null } };
    expect(plainSummary(none, planThisYear(none, { january: true }), null)).toMatch(/limit on cuts does not apply this year/);
  });
  it('says so in a shock year', () => {
    const plan = defaultPlan(2026);
    plan.shock.on = true;
    plan.shock.variant = 'cliff';
    plan.january.lastYearReturn = -0.25;
    const t = planThisYear(plan, { january: true });
    expect(t.result.status).toBe('shock');
    expect(plainSummary(plan, t, null)).toMatch(/base only/);
  });
  it('says what share of the bonus is paid when the shock rule is graduated', () => {
    const plan = defaultPlan(2026);
    plan.shock.on = true;
    plan.shock.variant = 'graduated';
    plan.january.lastYearReturn = -0.25;
    const t = planThisYear(plan, { january: true });
    const s = plainSummary(plan, t, null);
    if (t.result.status === 'shock' && t.result.bonusShare > 0) expect(s).toMatch(/% of a \$[\d,]+ bonus/);
    else expect(s).toMatch(/base only|bonus that moves/);
  });
  it('reads the past record when the simulation is in', () => {
    const plan = defaultPlan(2026);
    const t = planThisYear(plan);
    const sim = {
      windows: 81, firstStartYear: 1881, lastStartYear: 1961,
      risk: { floorTouches: [{ startYear: 1929, years: 3 }], failed: [], ranOut: [], lowestSpend: { value: 30000, startYear: 1929, age: 43, k: 3 } },
    } as never;
    const s = plainSummary(plan, t, sim);
    expect(s).toContain('81 past start years from 1881 to 1961');
    expect(s).toContain('1 start year');
    expect(s).toContain('the floor would always have been paid');
    expect(s).toContain('thin evidence');
  });
});
