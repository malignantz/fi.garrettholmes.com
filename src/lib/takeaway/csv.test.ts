import { describe, expect, it } from 'vitest';
import { defaultPlan, planThisYear } from '../../engine/plan';
import { csvCell, logCsv, percentilesCsv, startYearsCsv, toCsv, workingCsv } from './csv';

describe('csv', () => {
  it('quotes and guards cells', () => {
    expect(csvCell('plain')).toBe('plain');
    expect(csvCell('a,b')).toBe('"a,b"');
    expect(csvCell('say "hi"')).toBe('"say ""hi"""');
    expect(csvCell('=SUM(A1)')).toBe("'=SUM(A1)");
    expect(csvCell(-5)).toBe('-5');
    expect(csvCell(Number.NaN)).toBe('');
    expect(csvCell(null)).toBe('');
    expect(toCsv([['a', 1], ['b', 2]])).toBe('a,1\r\nb,2\r\n');
  });
  it('writes this year’s working with the hero figures', () => {
    const plan = defaultPlan(2026);
    const t = planThisYear(plan);
    const text = workingCsv(plan, t.result, t.floor);
    expect(text.startsWith('step,value,unit,note\r\n')).toBe(true);
    const spend = text.split('\r\n').find((l) => l.startsWith('Planned spending,'))!;
    expect(Number(spend.split(',')[1])).toBeCloseTo(t.result.spend, 1);
  });
  it('writes percentiles, start years and the log', () => {
    const p = { ages: [40, 41], k: [0, 1], spend: { p10: [1, 2], p50: [3, 4], p90: [5, 6] }, balance: { p10: [7, 8], p50: [9, 10], p90: [11, 12] }, windows: 2 };
    expect(percentilesCsv(p, 2026).split('\r\n')[2]).toBe('41,2027,2,4,6,8,10,12');
    const s = startYearsCsv([{ startYear: 1929, lowestSpend: 30000, lifetimeAverage: 40000, firstDecadeAverage: 35000, floorYears: 3, failedYears: 0, shockYears: 2, recoveryYears: 1, endBalance: 0 }]);
    expect(s.split('\r\n')[1]).toBe('1929,30000,40000,35000,3,0,2,1,0');
    const l = logCsv([{ year: 2026, recordedAt: '2026-01-04T00:00:00.000Z', portfolio: 1e6, base: 30000, bonus: 16000, spend: 46000, status: 'normal', lastYearReturn: 0.1, inflation: 0.027, note: 'new roof, maybe' }]);
    expect(l.split('\r\n')[1]).toBe('2026,1000000,30000,16000,46000,normal,0.1,0.027,,"new roof, maybe",2026-01-04T00:00:00.000Z');
  });
});
