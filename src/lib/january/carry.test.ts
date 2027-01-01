import { describe, expect, it } from 'vitest';
import { defaultPlan, planThisYear } from '../../engine/plan';
import { baseFromLog, carriedBase, inflationForLastYear, makeLogEntry } from './carry';
import type { LogEntry } from '../persist/storage';

const main = { value: 0.037, year: 2026, asOf: '2026-11', source: 'BLS', url: 'https://www.bls.gov', note: 'December out mid-January' };
const prev = { value: 0.027, year: 2025, source: 'FRED', url: 'https://fred' };

describe('inflation for last year', () => {
  it('uses the main figure in the January after, marked provisional until December is in', () => {
    const f = inflationForLastYear(2027, main, prev)!;
    expect(f.value).toBe(0.037);
    expect(f.year).toBe(2026);
    expect(f.provisional).toBe(true);
    expect(inflationForLastYear(2027, { ...main, asOf: '2026-12' }, prev)!.provisional).toBe(false);
    expect(inflationForLastYear(2027, { ...main, asOf: '2027-01-13' }, prev)!.provisional).toBe(false);
  });
  it('falls back to the previous-year figure, which is final', () => {
    const f = inflationForLastYear(2026, main, prev)!;
    expect(f).toMatchObject({ value: 0.027, year: 2025, provisional: false, source: 'FRED' });
  });
  it('has nothing for other years', () => {
    expect(inflationForLastYear(2029, main, prev)).toBeNull();
    expect(inflationForLastYear(2026, main, null)).toBeNull();
  });
});

const entry = (year: number, base: number): LogEntry => ({
  year, recordedAt: `${year}-01-05T00:00:00.000Z`, portfolio: 1e6, base, bonus: 1000, spend: base + 1000, status: 'normal', lastYearReturn: null, inflation: null,
});

describe('base from the log', () => {
  it('takes the newest entry before this year', () => {
    const log = [entry(2024, 30000), entry(2025, 31200), entry(2026, 32000)];
    expect(baseFromLog(log, 2026)).toEqual({ entry: log[1], gap: 0 });
    expect(baseFromLog(log, 2028)).toEqual({ entry: log[2], gap: 1 });
    expect(baseFromLog([], 2026)).toBeNull();
    expect(baseFromLog([entry(2026, 1)], 2026)).toBeNull();
  });
  it('carries the base forward with inflation, as the engine does', () => {
    expect(carriedBase(30000, 0.03)).toBeCloseTo(30900, 6);
    expect(carriedBase(30000, null)).toBe(30000);
    expect(carriedBase(null, 0.03)).toBeNull();
    const plan = defaultPlan(2027);
    plan.shock.on = false;
    plan.january = { ...plan.january, lastYearBase: 30000, lastYearInflation: 0.03 };
    const r = planThisYear(plan, { january: true }).result;
    // The carried base is the starting point: the base never falls below it unless the total does.
    expect(r.base).toBeGreaterThanOrEqual(30900 - 1e-6);
  });
});

describe('log entry', () => {
  it('records this year in this year’s dollars, with the January inputs', () => {
    const plan = defaultPlan(2027);
    plan.january = { ...plan.january, lastYearReturn: -0.25, lastYearInflation: 0.03, lastYearSpend: 45000 };
    const r = planThisYear(plan, { january: true }).result;
    const e = makeLogEntry(plan, r, 2027, new Date('2027-01-04T10:00:00Z'), '  first check-in ');
    expect(e).toMatchObject({ year: 2027, portfolio: 1e6, base: r.base, bonus: r.bonus, spend: r.spend, status: r.status, lastYearReturn: -0.25, inflation: 0.03, lastYearSpent: 45000, note: 'first check-in' });
    expect(makeLogEntry(defaultPlan(2027), r, 2027, new Date())).not.toHaveProperty('note');
  });
});

describe('last year’s planned spending (limit on cuts, rule 1.1.0)', () => {
  it('is carried with last year’s inflation and read as spendPrev; empty means the limit cannot apply', async () => {
    const { carriedPlanned } = await import('./carry');
    expect(carriedPlanned(52000, 0.03)).toBeCloseTo(53560, 6);
    expect(carriedPlanned(null, 0.03)).toBeNull();
    const plan = defaultPlan(2027);
    plan.portfolio = 600_000;
    plan.floorFollowsPortfolio = false;
    plan.january = { ...plan.january, lastYearBase: 31000, lastYearInflation: 0.03, lastYearPlanned: 52000 };
    const r = planThisYear(plan, { january: true }).result;
    expect(r.cutLimit.spendPrev).toBeCloseTo(53560, 6);
    expect(r.cutLimit.bound).toBe(true);
    expect(r.spend).toBeCloseTo(0.75 * 53560, 6);
    expect(r.cutLimit.held).toBeCloseTo(r.spend - r.cutLimit.spendWithoutLimit, 9);
    const none = planThisYear({ ...plan, january: { ...plan.january, lastYearPlanned: null } }, { january: true }).result;
    expect(none.cutLimit.spendPrev).toBeNull();
    expect(none.cutLimit.bound).toBe(false);
    expect(none.spend).toBeCloseTo(none.cutLimit.spendWithoutLimit, 9);
    // Explore mode has no last year: the limit never binds on "this year".
    expect(planThisYear(plan, { january: false }).result.cutLimit.bound).toBe(false);
  });
});
