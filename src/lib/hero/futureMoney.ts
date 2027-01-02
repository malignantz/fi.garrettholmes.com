// How much of this year's figure rests on outside money that has not arrived yet. Total wealth
// counts the present value of Social Security, pensions and one-off amounts from the first year,
// so the rule spends ahead of it as far as the portfolio can carry. Shown as a warning when it is a
// large part, or when the plan would use the portfolio up by the time the money is due (rule 1.3.0).
import type { ThisYearResult } from '../../engine/types';

/** Warn when future outside money is more than this share of total wealth. */
export const FUTURE_SHARE_WARN = 1 / 3;

export interface FutureMoney {
  /** Present value of outside money still to come (after this year), real $. Negative when costs outweigh income. */
  future: number;
  /** future ÷ total wealth (0 when wealth is 0). */
  share: number;
  /** Years until the next money arrives, when the plan spends all there is by then; otherwise null. */
  usedUpIn: number | null;
  warn: boolean;
}

export function futureMoney(r: Pick<ThisYearResult, 'pv' | 'income' | 'oneOff' | 'wealth' | 'arrival'>): FutureMoney {
  const future = r.pv - r.income - r.oneOff;
  const share = r.wealth > 0 ? future / r.wealth : 0;
  const usedUpIn = r.arrival?.years ?? null;
  return { future, share, usedUpIn, warn: usedUpIn !== null || (Number.isFinite(share) && share > FUTURE_SHARE_WARN) };
}
