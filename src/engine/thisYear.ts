// This year's decision for a real user (first year, or a returning "January" user).
import { at, horizonAt, presentValueOf, settleSpending, stockShareAt } from './components';
import { combinedDecide, combinedInitialState, returnFor } from './rules';
import type { EngineInputs, StreamInput, StreamPv, ThisYearResult } from './types';

/**
 * The combined rule's decision for year 0 using today's CAPE readings. January values
 * (basePrev, retPrev, retPrev2, spendPrev, peakBalance) are read from the inputs when present.
 * Pass `streams` to get the PV of each income stream as well.
 */
export function thisYear(inputs: EngineInputs, streams?: readonly StreamInput[]): ThisYearResult {
  const k = 0;
  const H = horizonAt(inputs.horizon, k);
  const s = stockShareAt(inputs.stockShare, k);
  const ret = returnFor(inputs, s, inputs.capeUS, inputs.capeEx, 'us');
  const P = inputs.portfolio;
  const d = combinedDecide(inputs, k, H, P, ret.r, combinedInitialState(inputs));
  const income = at(inputs.income, k);
  const oneOff = at(inputs.oneOff, k);
  const st = settleSpending(d.spend, income, oneOff, P, inputs.floor);
  const pvByStream: StreamPv[] | null = streams
    ? streams.map((x) => ({ label: x.label, pv: presentValueOf(x.values, k, H, ret.r) }))
    : null;
  return {
    ret,
    r: ret.r,
    H,
    pv: d.pv,
    pvByStream,
    wealth: d.wealth,
    factor: d.factor,
    target: d.target,
    total: d.total,
    base: d.base,
    bonus: d.bonus,
    bonusShare: d.bonusShare,
    spend: d.spend,
    status: d.status,
    income,
    oneOff,
    need: st.need,
    withdrawal: st.withdrawal,
    withdrawalShare: P > 0 ? st.withdrawal / P : null,
    shortfall: st.shortfall,
    spendActual: st.spendActual,
    failed: st.failed,
    monthly: {
      spend: d.spend / 12,
      base: d.base / 12,
      bonus: d.bonus / 12,
      withdrawal: st.withdrawal / 12,
    },
  };
}
