import { describe, expect, it } from 'vitest';
import pasteA from '../../../tests/fixtures/ss/paste-case-a-chrome.txt?raw';
import pasteB from '../../../tests/fixtures/ss/paste-case-b-edge.txt?raw';
import online from '../../../tests/fixtures/ss/ssa-online-calculator-cases.json';
import maxEarner from '../../../tests/fixtures/ss/ssa-max-earner-examples.json';
import worked from '../../../tests/fixtures/ss/ssa-retirebenefit-2027.json';
import { computeBenefit } from './benefit';
import { benefitAtClaimAge } from './claiming';
import { parseEarnings } from './parse';
import { defaultTables, type SsaTables } from './tables';

const T = defaultTables;
const upTo = <V>(t: Record<string, V>, y: number): Record<string, V> => Object.fromEntries(Object.entries(t).filter(([k]) => Number(k) <= y));

describe('SSA worked examples, workers retiring in 2027 (retirebenefit1/2.html)', () => {
  for (const c of worked.cases) {
    it(`case ${c.id}: indexing, AIME, PIA and monthly benefit match exactly`, () => {
      const r = computeBenefit({ birthYear: c.birthYear, rows: c.rows, currentYear: 2027 });
      expect(r.method).toBe('actual');
      expect(r.eligibilityYear).toBe(c.eligibilityYear);
      for (const row of c.rows) {
        const line = r.years.find((l) => l.year === row.year)!;
        expect(Number(line.indexFactor.toFixed(4))).toBe(row.indexFactor);
        expect(Math.round(line.indexed)).toBe(row.indexed);
      }
      expect(Math.floor(r.top35Total)).toBe(c.top35Total);
      expect(r.aime).toBe(c.aime);
      expect(r.bendPoints).toEqual(c.bendPoints);
      expect(r.piaUnrounded).toBeCloseTo(c.piaUnrounded, 2);
      expect(r.pia).toBe(c.pia);
      expect(benefitAtClaimAge(r.pia, c.birthYear, c.claimAgeYears, c.claimAgeMonths)).toBe(c.monthlyBenefit);
    });
  }

  it('case B applies the 2022-2026 COLAs one at a time, rounding down to the dime', () => {
    const c = worked.cases[1];
    const r = computeBenefit({ birthYear: c.birthYear, rows: c.rows, currentYear: 2027 });
    expect(r.piaAtEligibility).toBe(3419.6);
    expect(r.colas.map((x) => x.percent)).toEqual(c.colas);
    expect(r.colas.map((x) => x.piaAfter)).toEqual([3717.1, 3836.0, 3931.9, 4041.9, 4187.4]);
  });

  it('case A pasted as copied from ssa.gov returns $1,904 at 62', () => {
    const parsed = parseEarnings(pasteA, { currentYear: 2027 });
    const r = computeBenefit({ birthYear: 1965, rows: parsed.rows, currentYear: 2027 });
    expect(r.aime).toBe(6072);
    expect(benefitAtClaimAge(r.pia, 1965, 62)).toBe(1904);
  });

  it('case B pasted one cell per line (Edge) returns $4,187 at 67', () => {
    const parsed = parseEarnings(pasteB, { currentYear: 2027 });
    const r = computeBenefit({ birthYear: 1960, rows: parsed.rows, currentYear: 2027 });
    expect(r.aime).toBe(11843);
    expect(benefitAtClaimAge(r.pia, 1960, 67)).toBe(4187);
  });
});

describe('SSA maximum-taxable-earner examples (COLA/examplemax.html)', () => {
  // Retirement in January of each year, maximum earnings from age 22 to the year before.
  const cells = maxEarner.rows.flatMap((row) =>
    row.columns.map((c) => ({ ...c, Y: row.retirementYear, birthYear: row.retirementYear - c.claimAgeYears })),
  );
  const supported = cells.filter((c) => c.birthYear >= 1930);

  it('covers 160 published cells (birth years 1930 on)', () => {
    expect(supported.length).toBe(160);
  });

  it.each(supported.map((c) => [`${c.Y} at ${c.claimAgeYears}`, c] as const))('%s: AIME, initial benefit and 2027 benefit', (_, c) => {
    const rows = [];
    for (let y = c.birthYear + 22; y < c.Y; y++) rows.push({ year: y, earnings: T.taxMax[String(y)] });
    const now = computeBenefit({ birthYear: c.birthYear, rows, currentYear: c.Y });
    expect(now.aime).toBe(c.aime);
    expect(benefitAtClaimAge(now.pia, c.birthYear, c.claimAgeYears, c.claimAgeMonths)).toBe(c.benefitIn2027);
    const atStart: SsaTables = { ...T, cola: upTo(T.cola, c.Y - 1) };
    const init = computeBenefit({ birthYear: c.birthYear, rows, currentYear: c.Y, tables: atStart });
    expect(benefitAtClaimAge(init.pia, c.birthYear, c.claimAgeYears, c.claimAgeMonths, atStart)).toBe(c.initialBenefit);
  });
});

describe("SSA's Online Calculator on 48 generated records", () => {
  // The calculator (updated August 2026) has wage indexes through 2024 and COLAs
  // through December 2025, so the tables are cut back to match before comparing.
  const tablesFor = (benefitYear: number, benefitMonth: number): SsaTables => ({
    ...T,
    awi: upTo(T.awi, 2024),
    latestAwiYear: 2024,
    bendPoints: upTo(T.bendPoints, 2026),
    latestEligibilityYear: 2026,
    cola: upTo(T.cola, Math.min(2025, benefitMonth === 12 ? benefitYear : benefitYear - 1)),
  });
  const results = online.cases.map((c) => {
    const tables = tablesFor(c.ssa.benefitYear, c.ssa.benefitMonth);
    const rows = Object.entries(c.earnings).map(([y, e]) => ({ year: Number(y), earnings: e as number }));
    const r = computeBenefit({ birthYear: c.birthYear, rows, currentYear: c.ssa.benefitYear, tables });
    const benefit = benefitAtClaimAge(r.pia, c.birthYear, c.claimAgeYears, c.claimAgeMonths, tables);
    return { c, r, benefit };
  });

  it.each(results.map((x) => [x.c.id, x] as const))('%s: within $1 a month, same AIME and insured status', (_, { c, r, benefit }) => {
    expect(r.eligibilityYear).toBe(c.ssa.eligYear);
    expect(r.insured === 'no').toBe(c.ssa.fullyInsured === 0);
    if (c.ssa.aime !== null) expect(r.aime).toBe(c.ssa.aime);
    expect(Math.abs(benefit - c.ssa.monthlyBenefit)).toBeLessThanOrEqual(1);
  });

  it('matches to the dollar in every case, and to the dime in all but one PIA', () => {
    expect(results.filter((x) => x.benefit !== x.c.ssa.monthlyBenefit).map((x) => x.c.id)).toEqual([]);
    const piaDiffs = results.filter((x) => x.c.ssa.pia !== null && x.r.pia !== x.c.ssa.pia).map((x) => x.c.id);
    // c25: formula PIA is exactly $1,374.20; the calculator's floating point gives
    // $1,374.10. SSA's Detailed Calculator (AnyPIA) rounds with a tolerance and agrees with us.
    expect(piaDiffs).toEqual(['c25-early-retiree']);
    const c25 = results.find((x) => x.c.id === 'c25-early-retiree')!;
    expect(c25.r.piaAtEligibility).toBe(1374.2);
    expect(c25.c.ssa.piaAtEligibility).toBe(1374.1);
  });
});

describe('PIA formula spot checks at the bend points (2027: $1,340 and $8,077)', () => {
  // A record whose AIME is exactly `aime`: one year at face value (2026) of aime * 420.
  const at = (aime: number) => computeBenefit({ birthYear: 1990, rows: [{ year: 2026, earnings: aime * 420 }], currentYear: 2027, tables: { ...T, taxMax: { ...T.taxMax, '2026': 1e9 } } });
  it.each([
    [0, 0],
    [1, 0.9],
    [1340, 1206.0],
    [1341, 1206.3],
    [8077, 3361.8],
    [8078, 3361.9],
    [10000, 3650.2], // 1206 + 2155.84 + 288.45 = 3650.29
  ])('AIME %d gives PIA %d', (aime, pia) => {
    const r = at(aime);
    expect(r.aime).toBe(aime);
    expect(r.formulaPia).toBeCloseTo(pia, 2);
  });
  it('slices add up and the PIA rounds down to the dime', () => {
    const r = at(5000);
    expect(r.slices.map((s) => s.amount)).toEqual([1340, 3660, 0]);
    expect(r.piaUnrounded).toBeCloseTo(1206 + 1171.2, 6);
    expect(r.formulaPia).toBe(2377.2);
    const r2 = at(5001); // 2377.52 -> 2377.50
    expect(r2.piaUnrounded).toBeCloseTo(2377.52, 6);
    expect(r2.formulaPia).toBe(2377.5);
  });
});

describe('computeBenefit: the shortcut for people under 62', () => {
  const rows = [
    { year: 2005, earnings: 30000 },
    { year: 2015, earnings: 60000 },
    { year: 2025, earnings: 90000 },
    { year: 2026, earnings: 200000 },
  ];
  const r = computeBenefit({ birthYear: 1987, rows, currentYear: 2027 });

  it('treats a 40-year-old as turning 62 in 2027, indexed to the 2025 wage index', () => {
    expect(r.method).toBe('shortcut');
    expect(r.eligibilityYear).toBe(2027);
    expect(r.indexingYear).toBe(2025);
    expect(r.indexingAwi).toBe(72800.33);
    expect(r.bendPoints).toEqual([1340, 8077]);
    expect(r.colas).toEqual([]);
    expect(r.notes.join(' ')).toContain("today's wage-adjusted dollars");
  });

  it('indexes earlier years, takes 2025 on at face value, caps at the taxable maximum', () => {
    const y = (yr: number) => r.years.find((l) => l.year === yr)!;
    expect(y(2005).indexFactor).toBeCloseTo(72800.33 / 36952.94, 12);
    expect(y(2005).indexed).toBe(Math.round(((30000 * 72800.33) / 36952.94) * 100) / 100);
    expect(y(2025).indexFactor).toBe(1);
    expect(y(2026).capped).toBe(184500);
    expect(y(2026).indexed).toBe(184500);
  });

  it('adds future work at face value, capped at the latest taxable maximum', () => {
    const f = computeBenefit({ birthYear: 1987, rows, currentYear: 2027, futureWork: { years: 3, salary: 250000 } });
    const fut = f.years.filter((l) => l.source === 'future');
    expect(fut.map((l) => l.year)).toEqual([2027, 2028, 2029]);
    expect(fut.map((l) => l.capped)).toEqual([192300, 192300, 192300]);
    expect(f.aime).toBeGreaterThan(r.aime);
    const spans = computeBenefit({ birthYear: 1987, rows, currentYear: 2027, futureWork: [{ fromYear: 2027, toYear: 2029, salary: 250000 }] });
    expect(spans.aime).toBe(f.aime);
  });

  it('planned work replaces a recorded year and says so', () => {
    const f = computeBenefit({ birthYear: 1987, rows, currentYear: 2027, futureWork: [{ fromYear: 2026, toYear: 2026, salary: 50000 }] });
    expect(f.years.find((l) => l.year === 2026)!.earnings).toBe(50000);
    expect(f.notes.join(' ')).toContain('replaced the recorded amount for 2026');
  });

  it('only the highest 35 years count', () => {
    const many = Array.from({ length: 40 }, (_, i) => ({ year: 1985 + i, earnings: 1000 * (i + 1) }));
    const m = computeBenefit({ birthYear: 1963, rows: many, currentYear: 2027 });
    expect(m.years.filter((l) => l.top35).length).toBe(35);
    const dropped = m.years.filter((l) => !l.top35).map((l) => l.year);
    expect(dropped.length).toBe(5);
  });
});

describe('computeBenefit: insured status and edge cases', () => {
  it('fewer than 40 credits means no benefit', () => {
    const rows = Array.from({ length: 9 }, (_, i) => ({ year: 2010 + i, earnings: 50000 }));
    const r = computeBenefit({ birthYear: 1985, rows, currentYear: 2027 });
    expect(r.credits).toBe(36);
    expect(r.insured).toBe('no');
    expect(r.pia).toBe(0);
    expect(r.benefitAtFra).toBe(0);
    expect(r.formulaPia).toBeGreaterThan(0);
  });
  it('ten years of covered work is enough', () => {
    const rows = Array.from({ length: 10 }, (_, i) => ({ year: 2010 + i, earnings: 50000 }));
    expect(computeBenefit({ birthYear: 1985, rows, currentYear: 2027 }).insured).toBe('yes');
  });
  it('an empty record gives zero', () => {
    const r = computeBenefit({ birthYear: 1990, rows: [], currentYear: 2027 });
    expect(r.aime).toBe(0);
    expect(r.pia).toBe(0);
  });
  it('rejects unsupported birth years', () => {
    expect(() => computeBenefit({ birthYear: 1925, rows: [], currentYear: 2027 })).toThrow(RangeError);
    expect(() => computeBenefit({ birthYear: 2030, rows: [], currentYear: 2027 })).toThrow(RangeError);
  });
  it('someone turning 62 in a year past the tables falls back to the latest bend points', () => {
    const r = computeBenefit({ birthYear: 1966, rows: [{ year: 2020, earnings: 50000 }], currentYear: 2028 });
    expect(r.method).toBe('shortcut');
    expect(r.eligibilityYear).toBe(2027);
    expect(r.notes[0]).toContain('not in the tables yet');
  });
  it('is pure: the input rows are not changed', () => {
    const rows = Object.freeze([Object.freeze({ year: 2020, earnings: 500000 })]);
    expect(() => computeBenefit({ birthYear: 1980, rows, currentYear: 2027 })).not.toThrow();
  });
});
