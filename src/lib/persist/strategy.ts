// Reading a strategy and its starting rate from outside the page (a link, the working copy).
import { RULE_NAMES } from '../../engine/rules';
import type { RuleName } from '../../engine/types';

/** Starting rates the page accepts, as decimals. */
export const RATE_LIMITS = [0.02, 0.1] as const;
export const DEFAULT_RATE = 0.04;

export const cleanStrategy = (x: unknown): RuleName | null => RULE_NAMES.find((n) => n === x) ?? null;

export function cleanRate(x: unknown): number | null {
  return typeof x === 'number' && Number.isFinite(x) ? Math.min(Math.max(x, RATE_LIMITS[0]), RATE_LIMITS[1]) : null;
}
