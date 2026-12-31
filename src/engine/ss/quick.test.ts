import { describe, expect, it } from 'vitest';
import { benefitAtClaimAge } from './claiming';
import { quickEstimate } from './quick';
import { defaultTables, type SsaTables } from './tables';

const T = defaultTables;

describe('quickEstimate', () => {
  it('18 years at $80,000 for a 40-year-old: AIME $3,428, $1,874 a month at 67 (2027 tables)', () => {
    const q = quickEstimate({ yearsWorked: 18, salary: 80000, birthYear: 1987, currentYear: 2027 });
    expect(q.record.map((r) => r.year)).toEqual(Array.from({ length: 18 }, (_, i) => 2009 + i));
    expect(q.years.every((l) => Math.abs(l.indexed - 80000) < 0.02)).toBe(true);
    expect(q.aime).toBe(3428); // 18 x 80,000 / 420 = 3,428.57
    expect(q.bendPoints).toEqual([1340, 8077]);
    expect(q.pia).toBe(1874.1); // 1,206 + 0.32 x 2,088
    expect(benefitAtClaimAge(q.pia, 1987, 67)).toBe(1874);
    expect(benefitAtClaimAge(q.pia, 1987, 62)).toBe(1311);
    expect(benefitAtClaimAge(q.pia, 1987, 70)).toBe(2323);
  });

  it('the same record under the 2026 formula gives $1,842 (the plan said "roughly $1,800")', () => {
    const t2026: SsaTables = { ...T, latestEligibilityYear: 2026 };
    const q = quickEstimate({ yearsWorked: 18, salary: 80000, birthYear: 1987, currentYear: 2026, tables: t2026 });
    expect(q.eligibilityYear).toBe(2026);
    expect(q.indexingYear).toBe(2024);
    expect(q.aime).toBe(3428);
    expect(q.pia).toBe(1842.8); // 0.9 x 1,286 + 0.32 x 2,142
  });

  it('a high salary is capped at the taxable maximum each year', () => {
    const q = quickEstimate({ yearsWorked: 35, salary: 1_000_000, birthYear: 1970, currentYear: 2027 });
    expect(q.years.every((l) => l.capped === l.taxMax)).toBe(true);
    expect(q.aime).toBeGreaterThan(14000);
  });

  it('limits years worked to adulthood and 1951 on', () => {
    const q = quickEstimate({ yearsWorked: 40, salary: 50000, birthYear: 2000, currentYear: 2027 });
    expect(q.record[0].year).toBe(2016);
    expect(q.notes[0]).toContain('limited');
  });

  it('an older person uses their own eligibility year and COLAs', () => {
    const q = quickEstimate({ yearsWorked: 35, salary: 60000, birthYear: 1960, currentYear: 2027 });
    expect(q.method).toBe('actual');
    expect(q.eligibilityYear).toBe(2022);
    expect(q.colas.length).toBe(5);
  });
});
