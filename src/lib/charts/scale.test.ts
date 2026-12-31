import { describe, expect, it } from 'vitest';
import { bandPath, fin, linear, linePath, listWords, maxOf, median, nearestIndex, niceStep, stepIndex, ticksFor, wholeTicks, yearRuns, zeroTicks } from './scale';

describe('scales', () => {
  it('maps and inverts linearly', () => {
    const s = linear(0, 100, 10, 210);
    expect(s(50)).toBe(110);
    expect(s.invert(110)).toBe(50);
    expect(linear(5, 5, 0, 100)(5)).toBe(50);
    expect(s(Number.NaN)).toBe(10);
  });

  it('picks nice steps and zero-based ticks', () => {
    expect(niceStep(17)).toBe(20);
    expect(niceStep(2.3)).toBe(2.5);
    expect(niceStep(0)).toBe(1);
    expect(zeroTicks(87_000, 4)).toEqual([0, 25_000, 50_000, 75_000, 100_000]);
    expect(zeroTicks(0)).toEqual([0, 1]);
    expect(zeroTicks(Number.NaN)).toEqual([0, 1]);
    expect(zeroTicks(3e-9)).toEqual([0, 1]);
    expect(zeroTicks(205_000, 4)[0]).toBe(0);
    expect(zeroTicks(205_000, 4).at(-1)!).toBeGreaterThanOrEqual(205_000);
  });

  it('picks whole-number ticks for ages', () => {
    expect(wholeTicks(40, 99, 6)).toEqual([40, 50, 60, 70, 80, 90]);
    expect(wholeTicks(85, 94, 6)).toEqual([86, 88, 90, 92, 94]);
    expect(wholeTicks(85, 94, 3)).toEqual([85, 90]);
    expect(wholeTicks(85, 94, 12)).toEqual([85, 86, 87, 88, 89, 90, 91, 92, 93, 94]);
    expect(wholeTicks(70, 70)).toEqual([70]);
    expect(ticksFor(340)).toBe(6);
    expect(ticksFor(0)).toBe(2);
  });
});

describe('paths', () => {
  it('breaks lines at missing values', () => {
    expect(linePath([0, 10, 20, 30], [5, null, 7, 8])).toBe('M0,5M20,7L30,8');
    expect(linePath([], [])).toBe('');
  });
  it('closes bands', () => {
    expect(bandPath([0, 10], [1, 2], [5, 6])).toBe('M0,5L10,6L10,2L0,1Z');
    expect(bandPath([0], [Number.NaN], [1])).toBe('');
  });
});

describe('scrubbing', () => {
  it('finds the nearest index', () => {
    expect(nearestIndex([0, 10, 20], 14)).toBe(1);
    expect(nearestIndex([0, 10, 20], 16)).toBe(2);
    expect(nearestIndex([], 3)).toBe(-1);
  });
  it('steps with keys and stays in range', () => {
    expect(stepIndex('ArrowRight', 3, 10)).toBe(4);
    expect(stepIndex('ArrowRight', 9, 10)).toBe(9);
    expect(stepIndex('ArrowLeft', 0, 10)).toBe(0);
    expect(stepIndex('PageUp', 7, 10)).toBe(9);
    expect(stepIndex('Home', 5, 10)).toBe(0);
    expect(stepIndex('End', 5, 10)).toBe(9);
    expect(stepIndex('ArrowRight', null, 10)).toBe(0);
    expect(stepIndex('End', null, 10)).toBe(9);
    expect(stepIndex('a', 2, 10)).toBeNull();
    expect(stepIndex('ArrowRight', 0, 0)).toBeNull();
  });
});

describe('small helpers', () => {
  it('handles numbers and words', () => {
    expect(fin(Infinity, 3)).toBe(3);
    expect(maxOf([1, 5, Number.NaN], 3, null)).toBe(5);
    expect(median([3, 1, 2])).toBe(2);
    expect(median([])).toBe(0);
    expect(listWords([1906])).toBe('1906');
    expect(listWords([1906, 1907])).toBe('1906 and 1907');
    expect(listWords([1899, 1906, 1907])).toBe('1899, 1906 and 1907');
    expect(yearRuns([1906, 1907, 1908, 1912, 1914, 1915])).toBe('1906–1908, 1912 and 1914, 1915');
  });
});
