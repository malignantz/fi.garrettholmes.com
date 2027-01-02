// What each strategy's spending is like, drawn small on the picker: the first 30 years from a 1929
// start, in thousandths of the starting portfolio. The plan is the default one without Social
// Security, so the strategy is all that shows. shapes.test.ts works these out again from the engine.
import type { RuleName } from '../../engine/types';

export const SHAPE_START = 1929;
/** The first year's share of the portfolio, for the strategies that are given one. */
export const SHAPE_RATE = 0.04;

export interface Shape {
  spend: number[];
  /** The level part of it (VISTA only). */
  base?: number[];
}

export const SHAPES: Record<RuleName, Shape> = {
  combined: {
    spend: [42, 37, 32, 28, 28, 34, 35, 40, 46, 37, 37, 37, 37, 35, 36, 38, 39, 41, 30, 28, 28, 28, 28, 31, 34, 36, 50, 56, 56, 52],
    base: Array.from({ length: 30 }, () => 28),
  },
  fixed: { spend: Array.from({ length: 30 }, () => 40) },
  vanguard: { spend: [40, 39, 38, 37, 36, 35, 34, 34, 35, 34, 33, 33, 32, 31, 30, 29, 29, 30, 29, 29, 28, 27, 27, 26, 25, 27, 28, 29, 31, 32] },
  gk: { spend: [40, 40, 36, 32, 29, 29, 29, 29, 32, 32, 32, 32, 32, 29, 29, 29, 29, 29, 24, 22, 22, 22, 22, 24, 26, 29, 32, 35, 39, 42] },
  vpw: { spend: [50, 43, 34, 23, 23, 34, 34, 43, 52, 38, 39, 39, 37, 33, 33, 36, 38, 42, 28, 24, 22, 25, 27, 32, 35, 37, 54, 62, 61, 55] },
};
