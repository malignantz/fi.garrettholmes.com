// This year's decision for a real user (first year, or a returning "January" user).
import { at, collarFloor, horizonAt, moneyAvailable, presentValueOf, realIncome, settleSpending, stockShareAt } from './components';
import { combinedDecide, combinedInitialState, returnFor } from './rules';
import type { CutLimitInfo, EngineInputs, StreamInput, StreamPv, ThisYearResult } from './types';

/**
 * The combined rule's decision for year 0 using today's CAPE readings. January values
 * (basePrev, retPrev, retPrev2, spendPrev, peak) are read from the inputs when present.
 * Pass `streams` to get the PV of each income stream as well.
 */
export function thisYear(inputs: EngineInputs, streams?: readonly StreamInput[]): ThisYearResult {
  const k = 0;
  const H = horizonAt(inputs.horizon, k);
  const s = stockShareAt(inputs.stockShare, k);
  const ret = returnFor(inputs, s, inputs.capeUS, inputs.capeEx, 'us');
  const P = inputs.portfolio;
  const state = combinedInitialState(inputs);
  const d = combinedDecide(inputs, k, H, P, ret.r, state);
  const income = realIncome(inputs, k, 1);
  const oneOff = at(inputs.oneOff, k);
  // What the limit on cuts did (spec section 6): the same year with the collar off, for the page.
  const off = inputs.collar.enabled ? combinedDecide({ ...inputs, collar: { ...inputs.collar, enabled: false } }, k, H, P, ret.r, state) : d;
  const available = moneyAvailable(P, income, oneOff);
  const limitOn = inputs.collar.enabled && inputs.collar.maxCut !== null && inputs.collar.maxCut !== undefined;
  const lowest = collarFloor(state.spendPrev, inputs.collar);
  const cutLimit: CutLimitInfo = {
    on: limitOn,
    maxCut: limitOn ? (inputs.collar.maxCut as number) : null,
    spendPrev: state.spendPrev,
    lowest,
    available,
    bound: limitOn && lowest !== null && d.total > d.target + 0.005,
    stoppedAtMoney: lowest !== null && available < lowest && d.total > d.target + 0.005,
    spendWithoutLimit: off.spend,
    held: Math.max(d.spend - off.spend, 0),
  };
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
    arrival: d.arrival,
    target: d.target,
    total: d.total,
    cutLimit,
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
