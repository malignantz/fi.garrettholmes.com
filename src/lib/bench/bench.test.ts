import { describe, expect, it } from 'vitest';
import type { PathLine } from '../worker/protocol';
import { AGE_STOPS, floorStops, nearestStop, PORTFOLIO_STOPS } from './steps';
import { axisTop, leanest, worstStart } from './stage';

const line = (startYear: number, spend: number[], over: Partial<PathLine> = {}): PathLine => ({
  startYear,
  partial: false,
  spend,
  base: spend.map(() => 0),
  balance: spend.map(() => 0),
  endBalance: 0,
  lowestSpend: Math.min(...spend),
  floorYears: 0,
  failed: [],
  shock: [],
  ...over,
});

describe('slider stops', () => {
  it('rise without repeats and include the defaults', () => {
    for (const s of [PORTFOLIO_STOPS, AGE_STOPS, floorStops(1_000_000)]) s.forEach((v, i) => i && expect(v).toBeGreaterThan(s[i - 1]));
    expect(PORTFOLIO_STOPS).toContain(1_000_000);
    expect(PORTFOLIO_STOPS[PORTFOLIO_STOPS.length - 1]).toBe(10_000_000);
    expect(floorStops(1_000_000)[30]).toBe(30_000);
  });
  it('a typed amount off the track sits at the nearest end', () => {
    expect(nearestStop(PORTFOLIO_STOPS, 5e9)).toBe(PORTFOLIO_STOPS.length - 1);
    expect(nearestStop(PORTFOLIO_STOPS, 0)).toBe(0);
    expect(floorStops(NaN).every((v) => v === 0)).toBe(true);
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
  it('the leanest year counts ties and is not taken from the start with most failures', () => {
    const all = [...lines, line(1902, [45, 45], { failed: [0, 1] }), line(1903, [40.2, 80]), line(1990, [1], { partial: true })];
    expect(leanest(all)).toEqual({ spend: 40, years: [1901, 1903] });
    expect(leanest([])).toBeNull();
  });
  it('the worst start puts failures first and leaves out partial ones', () => {
    expect(worstStart(lines)?.startYear).toBe(1901);
    expect(worstStart([...lines, line(1902, [45, 45, 45], { failed: [2] })])?.startYear).toBe(1902);
    expect(worstStart([line(1990, [1], { partial: true })])).toBeNull();
  });
});
