import { describe, expect, it } from 'vitest';
import { benefitFromPortfolio } from './fromPortfolio';
import { computeBenefit } from './benefit';
import { defaultTables } from './tables';

const at = (age: number, portfolio: number, savingsRate = 0.4, claimAge = 67) =>
  benefitFromPortfolio({ portfolio, age, currentYear: 2027, claimAge, savingsRate });

describe('benefitFromPortfolio', () => {
  // The table in docs/research/ss-from-portfolio.md.
  it.each([
    [35, 500_000, 1258],
    [40, 1_000_000, 1486],
    [50, 1_000_000, 1344],
    [60, 2_000_000, 1492],
  ])('age %d with $%d', (age, portfolio, monthly) => {
    expect(Math.abs(at(age, portfolio).monthly - monthly)).toBeLessThanOrEqual(10);
  });

  it('is nothing under ten years of work, with no portfolio, or before the tables reach', () => {
    expect(at(30, 1_000_000)).toMatchObject({ monthly: 0, insured: false });
    expect(at(32, 1_000_000).insured).toBe(true);
    expect(at(40, 0).monthly).toBe(0);
    expect(at(20, 1_000_000).monthly).toBe(0);
    expect(at(110, 1_000_000).monthly).toBe(0);
  });

  it('a lower savings rate means more pay, so a larger benefit', () => {
    expect(at(40, 1_000_000, 0.2).monthly).toBeGreaterThan(at(40, 1_000_000).monthly);
    expect(at(40, 1_000_000, 0.2).pay).toBeCloseTo(2 * at(40, 1_000_000).pay, 4);
  });

  it('follows the claiming age', () => {
    expect(at(40, 1_000_000, 0.4, 62).monthly).toBeLessThan(at(40, 1_000_000).monthly);
    expect(at(40, 1_000_000, 0.4, 70).monthly).toBeGreaterThan(at(40, 1_000_000).monthly);
  });

  it('never passes what always earning the taxable maximum gives', () => {
    const rows = Object.entries(defaultTables.taxMax).map(([y, earnings]) => ({ year: Number(y), earnings })).filter((r) => r.year >= 2009 && r.year < 2027);
    const max = computeBenefit({ birthYear: 1987, currentYear: 2027, rows });
    expect(at(40, 1e10).monthly).toBe(max.benefitAtFra);
  });
});
