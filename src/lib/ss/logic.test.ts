import { describe, expect, it } from 'vitest';
import pasteA from '../../../tests/fixtures/ss/paste-case-a-chrome.txt?raw';
import pasteB from '../../../tests/fixtures/ss/paste-case-b-edge.txt?raw';
import {
  atAge,
  birthYearFromAge,
  birthYearProblem,
  CLAIM_AGES,
  fraLabel,
  futureWorkFor,
  knownOutcome,
  quickOutcome,
  readRecord,
  recordOutcome,
  rowsToText,
  stripFromPia,
  trusteesWords,
} from './logic';

describe('birth year', () => {
  it('derives from the age this year', () => {
    expect(birthYearFromAge(2026, 40)).toBe(1986);
  });
  it('explains unusable years instead of throwing', () => {
    expect(birthYearProblem(null, 2026)).toMatch(/Enter a birth year/);
    expect(birthYearProblem(1920, 2026)).toMatch(/1930 or later/);
    expect(birthYearProblem(2020, 2026)).toMatch(/no working years/);
    expect(birthYearProblem(1986.5, 2026)).toMatch(/whole year/);
    expect(birthYearProblem(1986, 2026)).toBeNull();
  });
  it('labels full retirement age', () => {
    expect(fraLabel(1986)).toBe('67');
    expect(fraLabel(1958)).toBe('66 and 8 months');
  });
});

describe('known amount (entry a)', () => {
  it('converts a full-retirement-age figure to every claiming age', () => {
    const k = knownOutcome(2000, 'fra', 1985, 2026);
    expect(k.ok).toBe(true);
    expect(k.strip.map((r) => r.age)).toEqual([...CLAIM_AGES]);
    expect(atAge(k.strip, 62)).toBe(1400);
    expect(atAge(k.strip, 67)).toBe(2000);
    expect(atAge(k.strip, 70)).toBe(2480);
  });
  it('converts a figure stated at 62', () => {
    expect(atAge(knownOutcome(1400, 62, 1985, 2026).strip, 70)).toBe(2480);
  });
  it('asks for an amount when there is none', () => {
    const k = knownOutcome(null, 'fra', 1985, 2026);
    expect(k.ok).toBe(false);
    expect(k.message).toMatch(/monthly amount/);
    expect(knownOutcome(0, 'fra', 1985, 2026).ok).toBe(false);
    expect(knownOutcome(2000, 'fra', 1900, 2026).ok).toBe(false);
  });
});

describe('earnings record (entry b)', () => {
  it('reads case A as pasted from ssa.gov and gives SSA’s $1,904 at 62', () => {
    const rec = readRecord(pasteA, 2026);
    expect(rec.summary.count).toBe(40);
    expect(rec.summary.lastYear).toBe(2026);
    expect(rec.summary.firstYear).toBe(1987);
    expect(rec.summary.notRecorded).toEqual([2027]);
    expect(rec.summary.highest).toEqual({ year: 2026, earnings: 79009 });
    const o = recordOutcome({ rows: rec.rows, birthYear: 1965, stopYear: null, futureSalary: null, currentYear: 2026 });
    expect(o.ok).toBe(true);
    expect(o.result!.aime).toBe(6072);
    expect(atAge(o.strip, 62)).toBe(1904);
    expect(o.zeroYears).toBe(0);
  });
  it('gives case B’s $4,187 at 67 (pasted one cell per line)', () => {
    const rec = readRecord(pasteB, 2026);
    const o = recordOutcome({ rows: rec.rows, birthYear: 1960, stopYear: null, futureSalary: null, currentYear: 2026 });
    expect(o.result!.aime).toBe(11843);
    expect(atAge(o.strip, 67)).toBe(4187);
  });
  it('counts zero years in the 35 and adds planned work', () => {
    const rows = [2015, 2016, 2017, 2018, 2019, 2020, 2021, 2022, 2023, 2024].map((year) => ({ year, earnings: 60000 }));
    const stop = recordOutcome({ rows, birthYear: 1990, stopYear: null, futureSalary: null, currentYear: 2026 });
    expect(stop.zeroYears).toBe(25);
    const more = recordOutcome({ rows, birthYear: 1990, stopYear: 2036, futureSalary: 60000, currentYear: 2026 });
    expect(more.zeroYears).toBe(15);
    expect(atAge(more.strip, 67)).toBeGreaterThan(atAge(stop.strip, 67));
  });
  it('round-trips edited rows through text', () => {
    const rec = readRecord(pasteA, 2026);
    const again = readRecord(rowsToText(rec.rows), 2026);
    expect(again.rows).toEqual(rec.rows.map(({ year, earnings, notRecorded }) => (notRecorded ? { year, earnings, notRecorded } : { year, earnings })));
  });
  it('never throws on rubbish', () => {
    for (const junk of ['', '   ', 'hello world', '🙂🙂🙂', '9999 9999 9999', '<script>alert(1)</script>', 'NaN\tInfinity', '1987 -5000', 'x'.repeat(300000)]) {
      const rec = readRecord(junk, 2026);
      expect(Array.isArray(rec.rows)).toBe(true);
      const o = recordOutcome({ rows: rec.rows, birthYear: 1986, stopYear: 2030, futureSalary: null, currentYear: 2026 });
      expect(typeof o.ok).toBe('boolean');
      if (!o.ok) expect(o.message).toBeTruthy();
    }
  });
  it('says what to do with no rows and no planned work', () => {
    expect(recordOutcome({ rows: [], birthYear: 1986, stopYear: null, futureSalary: null, currentYear: 2026 }).message).toMatch(/Paste/);
  });
});

describe('planned work', () => {
  it('runs from this year to the year before the stop year', () => {
    expect(futureWorkFor(2030, 50000, 2026)).toEqual([{ fromYear: 2026, toYear: 2029, salary: 50000 }]);
    expect(futureWorkFor(2026, 50000, 2026)).toBeUndefined();
    expect(futureWorkFor(2030, null, 2026)).toBeUndefined();
    expect(futureWorkFor(2030, 0, 2026)).toBeUndefined();
  });
});

describe('quick estimate (entry c)', () => {
  it('matches the engine’s documented 18 years at $80,000', () => {
    const o = quickOutcome({ yearsWorked: 18, salary: 80000, birthYear: 1987, currentYear: 2027 });
    expect(o.result!.aime).toBe(3428);
    expect(atAge(o.strip, 67)).toBe(1874);
    expect(o.zeroYears).toBe(17);
  });
  it('asks for missing inputs', () => {
    expect(quickOutcome({ yearsWorked: null, salary: 80000, birthYear: 1987, currentYear: 2027 }).ok).toBe(false);
    expect(quickOutcome({ yearsWorked: 10, salary: 0, birthYear: 1987, currentYear: 2027 }).ok).toBe(false);
  });
});

describe('strip and trustees', () => {
  it('is zero for a zero PIA', () => {
    expect(stripFromPia(0, 1986).every((r) => r.monthly === 0)).toBe(true);
  });
  it('words the Trustees figures from the tables', () => {
    const t = trusteesWords();
    expect(t.report).toBe(2026);
    expect(t.combined).toContain('third quarter of 2034');
    expect(t.combined).toContain('83%');
    expect(t.retirement).toContain('fourth quarter of 2032');
    expect(t.retirement).toContain('78%');
  });
});
