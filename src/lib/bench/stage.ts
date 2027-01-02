// What the picture at the top needs to know about the start years, as plain functions.
import type { PathLine } from '../worker/protocol';
import { niceStep } from '../charts/scale';
import { ordinal } from '../sections/parts/compareYears';

/**
 * The top of the money axis, shared by every start year so that they can be compared by eye. It sits
 * above 90% of all yearly amounts; the few taller bars are cut off at the top and marked.
 * `previous` is kept while it still suits, so dragging a slider moves the bars and not the axis.
 */
export function axisTop(lines: readonly PathLine[], floor: number, previous: number | null): number {
  const all = lines.flatMap((l) => (l.partial ? [] : l.spend)).sort((a, b) => a - b);
  const need = Math.max(all.length ? all[Math.floor((all.length - 1) * 0.9)] : 0, floor * 1.2, 1);
  if (previous !== null && need <= previous && need >= previous * 0.45) return previous;
  const step = niceStep((need * 1.1) / 4);
  return Math.ceil((need * 1.1) / step) * step;
}

/** The same for the large picture, which also holds the highest ridge behind the bars. */
export function sceneTop(lines: readonly PathLine[], floor: number, ridge: number, previous: number | null): number {
  const bars = axisTop(lines, floor, null);
  if (ridge <= bars && (previous === null || previous < bars)) return bars;
  const need = Math.max(ridge * 1.03, bars * 0.9);
  if (previous !== null && need <= previous && need >= previous * 0.5) return previous;
  const step = niceStep(need / 5);
  return Math.ceil(need / step) * step;
}

/** How a start year went, for the history bars: failed, touched the floor, or stayed above it. */
export const outcome = (l: PathLine, floor: number): 'fail' | 'floor' | 'above' =>
  l.failed.length > 0 ? 'fail' : floor > 0 && l.floorYears > 0 ? 'floor' : 'above';

/** The lowest year of a path and where it falls. */
export function lowestAt(l: PathLine): number {
  return l.spend.reduce((best, v, i) => (v < l.spend[best] ? i : best), 0);
}

/** The lowest single year over all full start years, and the start years that had it. */
export function leanest(lines: readonly PathLine[]): { spend: number; years: number[] } | null {
  const full = lines.filter((l) => !l.partial);
  if (!full.length) return null;
  const spend = Math.min(...full.map((l) => l.lowestSpend));
  return { spend, years: full.filter((l) => l.lowestSpend - spend <= 0.5).map((l) => l.startYear) };
}

/**
 * The start years that could not pay in full, over all full start years: the earliest position at
 * which one fell short, and the least any of them paid from then on. That least amount is what was
 * left after the money ran out, not a cut the strategy chose.
 */
export function shortfall(lines: readonly PathLine[]): { first: number; lowest: number } | null {
  const short = lines.filter((l) => !l.partial && l.failed.length > 0);
  if (!short.length) return null;
  return { first: Math.min(...short.map((l) => l.failed[0])), lowest: Math.min(...short.flatMap((l) => l.failed.map((i) => l.spend[i]))) };
}

export type StartOrder = 'time' | 'market';

/**
 * The start years in the order they are stepped through: as they came, or from the worst market to
 * the best (ties: the earlier year first). Partial start years have no place in the ranking.
 */
export function inOrder(lines: readonly PathLine[], order: StartOrder): PathLine[] {
  if (order === 'time') return [...lines];
  return lines.filter((l) => !l.partial).sort((a, b) => a.levelRate - b.levelRate || a.startYear - b.startYear);
}

/** "worst market of 81", "12th worst market of 81", "middle market of 81", "3rd best market of 81". */
export function marketRank(rank: number, n: number): string {
  if (n <= 1) return 'the only full start year';
  const end = (k: number, word: string) => `${k === 0 ? '' : `${ordinal(k + 1)} `}${word} market of ${n}`;
  if (rank * 2 === n - 1) return `middle market of ${n}`;
  return rank * 2 < n - 1 ? end(rank, 'worst') : end(n - 1 - rank, 'best');
}

/** Centres for two labels of the given width, each as near its bar as it can be without overlapping or leaving the chart. */
export function placePair(a: number, b: number, width: number, chart: number): [number, number] {
  const clamp = (x: number, lo: number, hi: number) => Math.min(Math.max(x, lo), Math.max(lo, hi));
  const half = width / 2;
  if (a > b) {
    const [y, x] = placePair(b, a, width, chart);
    return [x, y];
  }
  const mid = clamp((a + b) / 2, width, chart - width);
  if (b - a < width) return [mid - half, mid + half];
  const left = clamp(a, half, chart - width - half);
  return [left, clamp(b, left + width, chart - half)];
}
