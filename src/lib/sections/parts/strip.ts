// Classes of the start-year strip: how low each start year's spending went.
import type { StartYearSummary } from '../../worker/protocol';

export type StripClass = 'fail' | 'floor' | 'low' | 'mid' | 'high' | 'top';

export interface StripBin {
  cls: StripClass;
  /** Legend text. */
  label: string;
  /** Symbol drawn in the cell, so the class is never told by colour alone. */
  mark: string;
}

/** Ratio limits of the lowest year to this year's figure: below 0.7, 0.7–0.85, 0.85–1, 1 and over. */
export const STRIP_LIMITS = [0.7, 0.85, 1] as const;

export const STRIP_BINS: Record<StripClass, StripBin> = {
  fail: { cls: 'fail', label: 'Could not pay the floor', mark: '×' },
  floor: { cls: 'floor', label: 'Fell to the floor, always paid', mark: '•' },
  low: { cls: 'low', label: 'Lowest year under 70% of this year’s figure', mark: '' },
  mid: { cls: 'mid', label: '70% to 85%', mark: '' },
  high: { cls: 'high', label: '85% to 100%', mark: '' },
  top: { cls: 'top', label: 'Never below this year’s figure', mark: '' },
};

/** Which class a start year falls in. `reference` is this year's planned spending. */
export function stripClass(s: Pick<StartYearSummary, 'failedYears' | 'floorYears' | 'lowestSpend'>, floor: number, reference: number): StripClass {
  if (s.failedYears > 0) return 'fail';
  if (floor > 0 && s.floorYears > 0) return 'floor';
  const ratio = reference > 0 ? s.lowestSpend / reference : 1;
  if (!Number.isFinite(ratio)) return 'top';
  if (ratio < STRIP_LIMITS[0]) return 'low';
  if (ratio < STRIP_LIMITS[1]) return 'mid';
  if (ratio < STRIP_LIMITS[2] - 0.005) return 'high';
  return 'top';
}

/** Start years grouped by decade for the grid: [{ decade: 1880, cells: [year | null x 10] }]. */
export function byDecade(years: readonly number[]): { decade: number; cells: (number | null)[] }[] {
  if (years.length === 0) return [];
  const set = new Set(years);
  const first = Math.floor(Math.min(...years) / 10) * 10;
  const last = Math.floor(Math.max(...years) / 10) * 10;
  const out: { decade: number; cells: (number | null)[] }[] = [];
  for (let d = first; d <= last; d += 10) {
    out.push({ decade: d, cells: Array.from({ length: 10 }, (_, i) => (set.has(d + i) ? d + i : null)) });
  }
  return out;
}

/** Keyboard move in the decade grid: left/right one year, up/down one decade, Home/End the ends. */
export function gridMove(key: string, current: number, years: readonly number[]): number | null {
  if (years.length === 0) return null;
  const set = new Set(years);
  const lo = Math.min(...years);
  const hi = Math.max(...years);
  const tryTo = (y: number) => (set.has(y) ? y : null);
  switch (key) {
    case 'ArrowRight':
      return tryTo(Math.min(hi, current + 1)) ?? current;
    case 'ArrowLeft':
      return tryTo(Math.max(lo, current - 1)) ?? current;
    case 'ArrowDown':
      return tryTo(current + 10) ?? current;
    case 'ArrowUp':
      return tryTo(current - 10) ?? current;
    case 'Home':
      return lo;
    case 'End':
      return hi;
    default:
      return null;
  }
}
