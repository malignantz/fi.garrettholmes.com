// What the picture at the top needs to know about the start years, as plain functions.
import type { PathLine } from '../worker/protocol';
import { niceStep } from '../charts/scale';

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

/** The full start year with the lowest single year (the first of them, when several tie), failures first. */
export function worstStart(lines: readonly PathLine[]): PathLine | null {
  let best: PathLine | null = null;
  const key = (l: PathLine) => [-l.failed.length, l.lowestSpend, -l.floorYears];
  for (const l of lines) {
    if (l.partial) continue;
    if (!best) {
      best = l;
      continue;
    }
    const [a, b] = [key(l), key(best)];
    const i = a.findIndex((x, k) => Math.abs(x - b[k]) > 0.5);
    if (i >= 0 && a[i] < b[i]) best = l;
  }
  return best;
}
