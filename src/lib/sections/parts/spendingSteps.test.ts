import { describe, expect, it } from 'vitest';
import { defaultPlan } from '../../../engine/plan';
import { fixedLineNote, incomeMarks, incomeStarts, incomeWords, withdrawalDrop } from './spendingSteps';

const ss = { label: 'Social Security (person 1)', values: [0, 0, 17_000, 17_000, 17_000] };
const income = ss.values;
const ages = [65, 66, 67, 68, 69];

describe('steps in the fixed rule’s line', () => {
  it('finds income that begins later, within the plan only', () => {
    expect(incomeStarts([ss], 5)).toEqual([{ at: 2, label: 'Social Security', amount: 17_000 }]);
    expect(incomeStarts([ss], 2)).toEqual([]);
    expect(incomeStarts([{ label: 'Pension', values: [5, 5, 5] }], 3)).toEqual([]);
  });
  it('puts one mark on a year, however many incomes start in it', () => {
    const two = incomeStarts([ss, { label: 'Pension', values: [0, 0, 5_000, 5_000, 5_000] }], 5);
    expect(incomeMarks(two)).toEqual([{ at: 2, label: 'Outside income starts' }]);
    expect(incomeMarks(incomeStarts([ss, ss], 5))).toEqual([{ at: 2, label: 'Social Security starts' }]);
  });
  it('names the income inside the spending figures', () => {
    const p = defaultPlan(2027);
    p.socialSecurity.person1 = { mode: 'known', monthlyBenefitAtClaim: 1_000, claimAge: 67, countedShare: 0.8, savingsRate: 0.4 };
    expect(incomeWords(p)).toBe('Social Security of $9,600 a year from age 67 (80% of the full benefit)');
    p.otherIncome = [{ label: 'Pension', amount: 5_000, person: 1, startAge: p.person1.age, endAge: null, countedShare: 1, risesWithInflation: true }];
    expect(incomeWords(p)).toContain(' and Pension of $5,000 a year');
    p.otherIncome[0].risesWithInflation = false;
    p.otherIncome[0].startAge += 10;
    expect(incomeWords(p)).toContain(`Pension of $5,000 a year from age ${p.person1.age + 10}, not rising with inflation`);
    p.otherIncome = [];
    p.socialSecurity.person1.mode = 'none';
    expect(incomeWords(p)).toBe('');
  });
  it('tells a smaller withdrawal from a change in income', () => {
    expect(withdrawalDrop([40_000, 40_000, 57_000, 57_000, 57_001], income)).toBeNull();
    expect(withdrawalDrop([40_000, 40_000, 57_000, 30_000, 17_000], income)).toBe(3);
  });
  it('does not read shrinking income as money running out', () => {
    const note = fixedLineNote({ name: 'fixed 4%', income: [5_000, 4_900, 4_800], shrinking: true, starts: [], ages, spend: [45_000, 44_700, 44_400] });
    expect(note).toContain('pulls the line down');
    expect(note).not.toContain('run out');
  });
  it('explains the steps, and says nothing about a level line', () => {
    const o = { name: 'fixed 4%', income, starts: incomeStarts([ss], 5), ages };
    const ranOut = fixedLineNote({ ...o, spend: [40_000, 40_000, 57_000, 30_000, 17_000] });
    expect(ranOut).toContain('$40,000 a year after inflation while the money lasts');
    expect(ranOut).toContain('Social Security starts at age 67 ($17,000 a year)');
    expect(ranOut).toContain('from age 68 because the portfolio has run out, which leaves only the outside income');
    expect(fixedLineNote({ ...o, spend: [40_000, 40_000, 57_000, 57_000, 57_000] })).not.toContain('falls');
    expect(fixedLineNote({ ...o, income: [], starts: [], spend: [40_000, 40_000] })).toBeNull();
  });
});
