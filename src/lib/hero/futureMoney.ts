// How much of this year's figure rests on outside money that has not arrived yet. Total wealth
// counts the present value of Social Security, pensions and one-off amounts from the first year,
// so the rule spends that money before it is paid. Shown as a warning when it is a large part.
import type { ThisYearResult } from '../../engine/types';

/** Warn when future outside money is more than this share of total wealth. */
export const FUTURE_SHARE_WARN = 1 / 3;

export interface FutureMoney {
  /** Present value of outside money still to come (after this year), real $. Negative when costs outweigh income. */
  future: number;
  /** future ÷ total wealth (0 when wealth is 0). */
  share: number;
  warn: boolean;
}

export function futureMoney(r: Pick<ThisYearResult, 'pv' | 'income' | 'oneOff' | 'wealth'>): FutureMoney {
  const future = r.pv - r.income - r.oneOff;
  const share = r.wealth > 0 ? future / r.wealth : 0;
  return { future, share, warn: Number.isFinite(share) && share > FUTURE_SHARE_WARN };
}
