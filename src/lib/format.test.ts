import { describe, expect, it } from 'vitest';
import {
  age,
  clampWithMessage,
  money,
  moneyCompact,
  moneyHero,
  parseMoney,
  parseNumber,
  parsePercent,
  percent,
  percentShort,
  years,
} from './format';

const bad = /NaN|Infinity|undefined/;

describe('money', () => {
  it('formats whole dollars', () => {
    expect(money(46412.4)).toBe('$46,412');
    expect(money(0)).toBe('$0');
    expect(money(-1200)).toBe('−$1,200');
    expect(money(-0.2)).toBe('$0');
  });
  it('rounds the hero to the nearest $100', () => {
    expect(moneyHero(46449)).toBe('$46,400');
    expect(moneyHero(46450)).toBe('$46,500');
  });
  it('never shows NaN, Infinity or undefined', () => {
    for (const x of [NaN, Infinity, -Infinity, undefined, null]) {
      expect(money(x as number)).not.toMatch(bad);
      expect(moneyHero(x as number)).not.toMatch(bad);
      expect(moneyCompact(x as number)).not.toMatch(bad);
      expect(percent(x as number)).not.toMatch(bad);
      expect(percentShort(x as number)).not.toMatch(bad);
      expect(years(x as number)).not.toMatch(bad);
      expect(age(x as number)).not.toMatch(bad);
    }
  });
});

describe('moneyCompact', () => {
  it('shortens for chart axes', () => {
    expect(moneyCompact(0)).toBe('$0');
    expect(moneyCompact(850)).toBe('$850');
    expect(moneyCompact(2500)).toBe('$2.5k');
    expect(moneyCompact(12_000)).toBe('$12k');
    expect(moneyCompact(850_000)).toBe('$850k');
    expect(moneyCompact(999_999)).toBe('$1m');
    expect(moneyCompact(1_200_000)).toBe('$1.2m');
    expect(moneyCompact(1_000_000)).toBe('$1m');
    expect(moneyCompact(3_000_000_000)).toBe('$3bn');
    expect(moneyCompact(-40_000)).toBe('−$40k');
  });
});

describe('percent', () => {
  it('formats decimals as percentages', () => {
    expect(percent(0.0464)).toBe('4.6%');
    expect(percent(0.04, 2)).toBe('4.00%');
    expect(percentShort(0.8)).toBe('80%');
    expect(percentShort(0.045)).toBe('4.5%');
    expect(percentShort(0.2, 0)).toBe('20%');
    expect(percentShort(1, 0)).toBe('100%');
    expect(percentShort(0.1, 1)).toBe('10%');
    expect(moneyCompact(20_000_000)).toBe('$20m');
  });
  it('formats years', () => {
    expect(years(1)).toBe('1 year');
    expect(years(60)).toBe('60 years');
  });
});

describe('parseMoney', () => {
  it.each([
    ['1000000', 1_000_000],
    ['1,000,000', 1_000_000],
    ['$1m', 1_000_000],
    ['1.2m', 1_200_000],
    ['850k', 850_000],
    ['850K', 850_000],
    ['$ 46,400.50', 46_400.5],
    ['1.2 m', 1_200_000],
    ['2bn', 2e9],
    ['  30000 ', 30_000],
    ['0', 0],
    ['.5k', 500],
  ])('reads %s', (s, v) => {
    expect(parseMoney(s)).toBe(v);
  });
  it.each(['', 'abc', '1.2.3', '1,,000', ',100', '100,', '$', 'k', '1e6', '1x', 'NaN', 'Infinity', '12 345 6m7'])(
    'rejects %s',
    (s) => {
      expect(parseMoney(s)).toBeNull();
    },
  );
  it('rejects negatives unless allowed', () => {
    expect(parseMoney('-5000')).toBeNull();
    expect(parseMoney('-5000', { allowNegative: true })).toBe(-5000);
    expect(parseMoney('−$20k', { allowNegative: true })).toBe(-20_000);
  });
  it('handles non-strings', () => {
    expect(parseMoney(undefined)).toBeNull();
    expect(parseMoney(null)).toBeNull();
  });
});

describe('parsePercent', () => {
  it.each([
    ['4', 0.04],
    ['4%', 0.04],
    ['4.1', 0.041],
    ['4.5 %', 0.045],
    ['80', 0.8],
    ['0', 0],
  ])('reads %s', (s, v) => {
    expect(parsePercent(s)).toBe(v);
  });
  it.each(['', 'four', '4%%', '%', '4.4.4'])('rejects %s', (s) => {
    expect(parsePercent(s)).toBeNull();
  });
  it('reads negatives when allowed', () => {
    expect(parsePercent('-12')).toBeNull();
    expect(parsePercent('-12', { allowNegative: true })).toBe(-0.12);
  });
});

describe('parseNumber', () => {
  it('reads plain numbers', () => {
    expect(parseNumber('40')).toBe(40);
    expect(parseNumber('39.8')).toBe(39.8);
    expect(parseNumber('2,026')).toBe(2026);
    expect(parseNumber('forty')).toBeNull();
    expect(parseNumber('')).toBeNull();
  });
});

describe('clampWithMessage', () => {
  it('says what it did', () => {
    expect(clampWithMessage(150, 18, 120, String)).toEqual({ value: 120, message: 'Set to the highest allowed, 120.' });
    expect(clampWithMessage(3, 18, 120, String)).toEqual({ value: 18, message: 'Set to the lowest allowed, 18.' });
    expect(clampWithMessage(40, 18, 120, String)).toEqual({ value: 40, message: null });
  });
});
