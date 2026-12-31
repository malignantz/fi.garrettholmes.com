import { describe, expect, it } from 'vitest';
import { byDecade, gridMove, stripClass } from './strip';

describe('start-year strip', () => {
  const s = (lowestSpend: number, floorYears = 0, failedYears = 0) => ({ lowestSpend, floorYears, failedYears });

  it('classes start years by their lowest spending', () => {
    expect(stripClass(s(10_000, 3, 2), 30_000, 46_000)).toBe('fail');
    expect(stripClass(s(30_000, 5), 30_000, 46_000)).toBe('floor');
    expect(stripClass(s(31_000), 30_000, 46_000)).toBe('low');
    expect(stripClass(s(35_000), 30_000, 46_000)).toBe('mid');
    expect(stripClass(s(42_000), 30_000, 46_000)).toBe('high');
    expect(stripClass(s(46_000), 30_000, 46_000)).toBe('top');
    // No floor: floor years are ignored.
    expect(stripClass(s(20_000, 4), 0, 46_000)).toBe('low');
    expect(stripClass(s(20_000), 0, 0)).toBe('top');
  });

  it('lays years out by decade', () => {
    const g = byDecade([1881, 1882, 1890]);
    expect(g.map((r) => r.decade)).toEqual([1880, 1890]);
    expect(g[0].cells[0]).toBeNull();
    expect(g[0].cells[1]).toBe(1881);
    expect(g[1].cells[0]).toBe(1890);
    expect(byDecade([])).toEqual([]);
  });

  it('moves around the grid within the years', () => {
    const ys = Array.from({ length: 81 }, (_, i) => 1881 + i);
    expect(gridMove('ArrowRight', 1900, ys)).toBe(1901);
    expect(gridMove('ArrowDown', 1955, ys)).toBe(1955);
    expect(gridMove('ArrowDown', 1950, ys)).toBe(1960);
    expect(gridMove('ArrowUp', 1885, ys)).toBe(1885);
    expect(gridMove('ArrowLeft', 1881, ys)).toBe(1881);
    expect(gridMove('Home', 1950, ys)).toBe(1881);
    expect(gridMove('End', 1950, ys)).toBe(1961);
    expect(gridMove('x', 1950, ys)).toBeNull();
  });
});
