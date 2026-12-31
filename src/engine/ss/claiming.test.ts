import { describe, expect, it } from 'vitest';
import { benefitAtClaimAge, benefitFromKnownAmount, claimingAdjustment, fullRetirementAge } from './claiming';

describe('fullRetirementAge (ssa.gov/oact/progdata/nra.html)', () => {
  it.each([
    [1937, 65, 0],
    [1938, 65, 2],
    [1942, 65, 10],
    [1943, 66, 0],
    [1954, 66, 0],
    [1955, 66, 2],
    [1956, 66, 4],
    [1957, 66, 6],
    [1958, 66, 8],
    [1959, 66, 10],
    [1960, 67, 0],
    [1990, 67, 0],
  ])('born %d: %d years %d months', (by, y, m) => {
    expect(fullRetirementAge(by)).toMatchObject({ years: y, months: m });
  });
});

describe('claiming adjustment, born 1960 or later (FRA 67)', () => {
  // SSA: 62 -> 70%, 63 -> 75%, 64 -> 80%, 65 -> 86.67%, 66 -> 93.33%, 67 -> 100%, 70 -> 124%.
  it.each([
    [62, 70],
    [63, 75],
    [64, 80],
    [65, 86.6667],
    [66, 93.3333],
    [67, 100],
    [68, 108],
    [69, 116],
    [70, 124],
  ])('age %d: %d%% of the PIA', (age, pct) => {
    expect(claimingAdjustment(1960, age).factor * 100).toBeCloseTo(pct, 3);
  });
  it('$1,000 PIA at each age', () => {
    expect([62, 63, 64, 65, 66, 67, 70].map((a) => benefitAtClaimAge(1000, 1965, a))).toEqual([700, 750, 800, 866, 933, 1000, 1240]);
  });
});

describe('age-62 reduction by birth year (planner/agereduction.html, $1,000 at FRA)', () => {
  it.each([
    [1950, 750, 25.0],
    [1955, 741, 25.83],
    [1956, 733, 26.67],
    [1957, 725, 27.5],
    [1958, 716, 28.33],
    [1959, 708, 29.17],
    [1960, 700, 30.0],
  ])('born %d: $%d, reduced %d%%', (by, amount, pct) => {
    expect(benefitAtClaimAge(1000, by, 62)).toBe(amount);
    expect(-claimingAdjustment(by, 62).percentChange).toBeCloseTo(pct, 2);
  });
});

describe('delayed retirement credits by birth year (quickcalc/early_late.html)', () => {
  it('born 1943 or later: 8% a year to 70', () => {
    expect(claimingAdjustment(1950, 70).percentChange).toBeCloseTo(32, 6);
    expect(claimingAdjustment(1957, 70).percentChange).toBeCloseTo(28, 6); // FRA 66y6m: 42 months
    expect(claimingAdjustment(1960, 67, 1).factor).toBeCloseTo(1 + 2 / 300, 12);
  });
  it('earlier birth years use the published rates', () => {
    expect(claimingAdjustment(1935, 70).percentChange).toBeCloseTo(30, 6); // FRA 65, 6.0% x 5
    expect(claimingAdjustment(1941, 70).percentChange).toBeCloseTo(7.5 * (52 / 12), 6); // FRA 65y8m
  });
  it('months between FRA steps', () => {
    const a = claimingAdjustment(1960, 64, 6); // 30 months early: 30 x 5/9 %
    expect(a.monthsEarly).toBe(30);
    expect(a.percentChange).toBeCloseTo(-16.6667, 3);
    const b = claimingAdjustment(1960, 62, 1); // 59 months: 20% + 23 x 5/12 %
    expect(b.percentChange).toBeCloseTo(-29.5833, 3);
  });
});

describe('benefitAtClaimAge rounding and limits', () => {
  it('rounds down to the dollar using exact arithmetic', () => {
    expect(benefitAtClaimAge(2720.2, 1965, 62)).toBe(1904); // SSA case A: $1,904.14 -> $1,904
    expect(benefitAtClaimAge(4187.4, 1960, 67)).toBe(4187);
    expect(benefitAtClaimAge(1000, 1960, 62)).toBe(700); // exactly 700.00, not 699
    expect(benefitAtClaimAge(0, 1960, 62)).toBe(0);
  });
  it('rejects ages outside 62-70', () => {
    expect(() => benefitAtClaimAge(1000, 1960, 61, 11)).toThrow(RangeError);
    expect(() => benefitAtClaimAge(1000, 1960, 70, 1)).toThrow(RangeError);
    expect(() => benefitAtClaimAge(1000, 1960, 65, 12)).toThrow(RangeError);
  });
});

describe('benefitFromKnownAmount (the typed-benefit path)', () => {
  it('an amount at FRA converts to other ages', () => {
    expect(benefitFromKnownAmount({ amount: 2000, birthYear: 1985, claimAgeYears: 62 }).benefit).toBe(1400);
    expect(benefitFromKnownAmount({ amount: 2000, birthYear: 1985, claimAgeYears: 67 }).benefit).toBe(2000);
    expect(benefitFromKnownAmount({ amount: 2000, birthYear: 1985, claimAgeYears: 70 }).benefit).toBe(2480);
  });
  it('an amount stated at another age is converted back first', () => {
    const r = benefitFromKnownAmount({ amount: 1400, birthYear: 1985, statedAgeYears: 62, claimAgeYears: 70 });
    expect(r.impliedPia).toBe(2000);
    expect(r.benefit).toBe(2480);
    const s = benefitFromKnownAmount({ amount: 2480, birthYear: 1985, statedAgeYears: 70, claimAgeYears: 67 });
    expect(s.benefit).toBe(2000);
  });
  it('FRA with months (born 1957, 66y6m)', () => {
    expect(benefitFromKnownAmount({ amount: 1000, birthYear: 1957, claimAgeYears: 62 }).benefit).toBe(725);
  });
  it('zero or missing amount', () => {
    expect(benefitFromKnownAmount({ amount: 0, birthYear: 1985, claimAgeYears: 67 }).benefit).toBe(0);
  });
});
