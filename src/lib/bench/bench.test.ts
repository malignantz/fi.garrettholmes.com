import { describe, expect, it } from 'vitest';
import type { PathLine } from '../worker/protocol';
import { AGE_STOPS, nearestStop, PORTFOLIO_STOPS } from './steps';
import { axisTop, inOrder, leanest, marketRank, placePair, sceneTop, shortfall } from './stage';

const line = (startYear: number, spend: number[], over: Partial<PathLine> = {}): PathLine => ({
  startYear,
  partial: false,
  spend,
  base: spend.map(() => 0),
  balance: spend.map(() => 0),
  endBalance: 0,
  lowestSpend: Math.min(...spend),
  floorYears: 0,
  levelRate: 0.05,
  failed: [],
  shock: [],
  ...over,
});

describe('slider stops', () => {
  it('rise without repeats and include the defaults', () => {
    for (const s of [PORTFOLIO_STOPS, AGE_STOPS]) s.forEach((v, i) => i && expect(v).toBeGreaterThan(s[i - 1]));
    expect(PORTFOLIO_STOPS).toContain(1_000_000);
    expect(PORTFOLIO_STOPS[PORTFOLIO_STOPS.length - 1]).toBe(10_000_000);
  });
  it('a typed amount off the track sits at the nearest end', () => {
    expect(nearestStop(PORTFOLIO_STOPS, 5e9)).toBe(PORTFOLIO_STOPS.length - 1);
    expect(nearestStop(PORTFOLIO_STOPS, 0)).toBe(0);
  });
});

describe('the picture', () => {
  const lines = [line(1900, [50, 60, 70]), line(1901, [40, 90, 100])];
  it('keeps its axis through small changes and redraws it for large ones', () => {
    const top = axisTop(lines, 0, null);
    expect(top).toBeGreaterThanOrEqual(90);
    expect(axisTop(lines.map((l) => line(l.startYear, l.spend.map((s) => s * 1.1))), 0, top)).toBe(top);
    expect(axisTop(lines.map((l) => line(l.startYear, l.spend.map((s) => s * 3))), 0, top)).toBeGreaterThan(top);
    expect(axisTop(lines.map((l) => line(l.startYear, l.spend.map((s) => s / 5))), 0, top)).toBeLessThan(top);
  });

  it('gives the large picture room for the highest ridge, and keeps its axis too', () => {
    const top = sceneTop(lines, 0, 228_000, null);
    expect(top).toBe(250_000);
    expect(sceneTop(lines, 0, 200_000, top)).toBe(top);
    expect(sceneTop(lines, 0, 0, null)).toBe(axisTop(lines, 0, null));
  });
  it('the leanest year counts ties and is not taken from the start with most failures', () => {
    const all = [...lines, line(1902, [45, 45], { failed: [0, 1] }), line(1903, [40.2, 80]), line(1990, [1], { partial: true })];
    expect(leanest(all)).toEqual({ spend: 40, years: [1901, 1903] });
    expect(leanest([])).toBeNull();
  });
  it('what was paid once the money had run out is kept apart from the leanest year', () => {
    const all = [...lines, line(1902, [45, 12, 14], { failed: [1, 2] }), line(1903, [45, 44, 13], { failed: [2] }), line(1990, [1], { failed: [0], partial: true })];
    expect(shortfall(all)).toEqual({ first: 1, lowest: 12 });
    expect(shortfall(lines)).toBeNull();
  });
  it('steps through the start years as they came, or from the worst market to the best', () => {
    const all = [line(1900, [1], { levelRate: 0.06 }), line(1901, [1], { levelRate: 0.03 }), line(1902, [1], { levelRate: 0.06 }), line(1990, [1], { levelRate: 0.01, partial: true })];
    expect(inOrder(all, 'time').map((l) => l.startYear)).toEqual([1900, 1901, 1902, 1990]);
    expect(inOrder(all, 'market').map((l) => l.startYear)).toEqual([1901, 1900, 1902]);
  });
  it('names a place in the ranking', () => {
    expect([0, 1, 40, 79, 80].map((r) => marketRank(r, 81))).toEqual(['worst market of 81', '2nd worst market of 81', 'middle market of 81', '2nd best market of 81', 'best market of 81']);
    expect(marketRank(0, 1)).toBe('the only full start year');
  });
  it('keeps the two labels apart and inside the chart', () => {
    for (const w of [288, 340, 1100]) {
      for (let a = 0; a <= w; a += 7) {
        for (let b = 0; b <= w; b += 11) {
          const [x, y] = placePair(a, b, 92, w);
          expect(Math.abs(x - y)).toBeGreaterThanOrEqual(92 - 1e-9);
          expect(Math.min(x, y)).toBeGreaterThanOrEqual(46 - 1e-9);
          expect(Math.max(x, y)).toBeLessThanOrEqual(w - 46 + 1e-9);
        }
      }
    }
    expect(placePair(200, 600, 92, 1100)).toEqual([200, 600]);
  });
});
