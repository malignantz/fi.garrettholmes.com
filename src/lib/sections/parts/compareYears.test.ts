import { describe, expect, it } from 'vitest';
import { levelWithdrawalRate } from '../../../engine/aggregates';
import { defaultPlan } from '../../../engine/plan';
import type { ReturnsData } from '../../../engine/types';
import { createHandler } from '../../worker/handler';
import { ACTIVE_UNTIL, leaders, ordinal, outcomesFor, pickRank, rankOrder, rankWords, scores, stopRank, STOPS } from './compareYears';

import real from '../../../data/returns.json';

describe('ranking start years', () => {
  it('orders from hardest to kindest, earlier year first on ties', () => {
    expect(rankOrder([0.05, 0.03, 0.05, 0.04])).toEqual([1, 3, 0, 2]);
  });
  it('stops land on actual start years, worst first and best last', () => {
    expect(STOPS.map((s) => stopRank(s.q, 81))).toEqual([0, 8, 20, 40, 60, 72, 80]);
    expect(stopRank(50, 1)).toBe(0);
  });
  it('a pick by year finds its place, and a missing year falls back to the worst', () => {
    const order = rankOrder([0.05, 0.03, 0.04]);
    expect(pickRank({ by: 'year', year: 1902 }, [1900, 1901, 1902], order)).toBe(1);
    expect(pickRank({ by: 'year', year: 1990 }, [1900, 1901, 1902], order)).toBe(0);
  });
  it('says the place in words', () => {
    expect([0, 1, 40, 78, 80].map((r) => rankWords(r, 81))).toEqual([
      'the hardest of 81',
      '2nd hardest of 81',
      'the middle one of 81',
      '3rd kindest of 81',
      'the kindest of 81',
    ]);
    expect([1, 2, 3, 4, 11, 12, 13, 21, 111].map(ordinal)).toEqual(['1st', '2nd', '3rd', '4th', '11th', '12th', '13th', '21st', '111th']);
  });
});

describe('level withdrawal rate', () => {
  it('uses the balance up exactly', () => {
    const returns = [0.1, -0.3, 0.05, 0.2, -0.1];
    let b = 1;
    const w = levelWithdrawalRate(returns);
    for (const r of returns) b = (b - w) * (1 + r);
    expect(b).toBeCloseTo(0, 12);
    expect(levelWithdrawalRate([0, 0, 0, 0])).toBeCloseTo(0.25, 12);
    expect(levelWithdrawalRate([])).toBe(0);
  });
});

describe('outcomes from the real record', () => {
  const c = createHandler(real as unknown as ReturnsData)('compare', { plan: defaultPlan(2027), january: false, options: { rate: 0.04 } });
  it('agree with the summaries the engine reports', () => {
    expect(c.startYears.length).toBe(c.entries[0].summary.windows);
    for (const e of c.entries) {
      const os = c.startYears.map((_, i) => outcomesFor(c, i).find((o) => o.rule === e.rule)!);
      expect(Math.min(...os.map((o) => o.lowest))).toBeCloseTo(e.summary.lowestYear.worst, -1);
      expect(os.filter((o) => o.shortAge !== null).length).toBe(e.summary.failedCount);
      expect(Math.max(...os.map((o) => o.cut))).toBeCloseTo(e.summary.largestCut?.share ?? 0, 3);
    }
  });
  it('the fixed rule falls short exactly where its rate is above the level rate (no income before the claim age)', () => {
    const fixed = c.entries.find((e) => e.rule === 'fixed')!;
    c.levelRates.forEach((r, i) => {
      if (Math.abs(r - 0.04) > 0.0005 && r > 0.04) expect(fixed.shortAt![i]).toBe(-1);
    });
  });
  it('leaders include near ties', () => {
    const os = outcomesFor(c, 0);
    expect(leaders([{ ...os[0], average: 100 }, { ...os[1], average: 99.7 }, { ...os[2], average: 90 }], (o) => o.average).length).toBe(2);
  });
  it('score every strategy over all start years, and poorer views are never better', () => {
    const [mid, poor, worst] = (['median', 'poor', 'worst'] as const).map((v) => scores(c, v));
    expect(mid.map((s) => s.rule)).toEqual(c.entries.map((e) => e.rule));
    c.entries.forEach((e, i) => {
      expect(mid[i].windows).toBe(e.summary.windows);
      expect(mid[i].failed).toBe(e.summary.failedCount);
      expect(mid[i].averageYear).toBeCloseTo(e.summary.lifetime.median, -1);
      expect(mid[i].end).toBeCloseTo(e.summary.endBalance.median, -1);
      expect(mid[i].total).toBeCloseTo(mid[i].averageYear * c.ages.length, -1);
      const byHand = e.spend!.map((s) => s.slice(0, ACTIVE_UNTIL - c.ages[0]).reduce((a, b) => a + b, 0)).sort((a, b) => a - b);
      expect(mid[i].early).toBe(byHand[(byHand.length - 1) / 2]);
      expect(worst[i].early).toBe(byHand[0]);
      expect(worst[i].lowest).toBeCloseTo(e.summary.lowestYear.worst, -1);
      expect(worst[i].cut).toBeCloseTo(e.summary.largestCut?.share ?? 0, 3);
      for (const k of ['medianYear', 'averageYear', 'total', 'early', 'end', 'lowest'] as const) {
        expect(mid[i][k]).toBeGreaterThanOrEqual(poor[i][k]);
        expect(poor[i][k]).toBeGreaterThanOrEqual(worst[i][k]);
      }
      expect(mid[i].cut).toBeLessThanOrEqual(poor[i].cut);
      expect(poor[i].cut).toBeLessThanOrEqual(worst[i].cut);
    });
  });
});
