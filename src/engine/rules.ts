// Rule interface (spec section 14), the combined rule, and the four comparison rules
// (docs/research/comparison-rules.md). A rule is plain data plus two pure functions:
//   init(ctx) -> state            ctx is the context of year 0
//   step(ctx, state) -> { decision, state }
// State is JSON-serialisable; step never mutates its argument.
import {
  applyCollar,
  arrivalLimit,
  at,
  moneyAvailable,
  applyGuardrails,
  guardrailInput,
  bonusOf,
  estimateReturn,
  nominalPresentValue,
  onBasis,
  paymentFactor,
  presentValue,
  realIncome,
  shockSpend,
  shockStatus,
  targetSpending,
  totalWealth,
  updateBase,
  type ArrivalLimit,
} from './components';
import { DEFAULT_ASSUMED_INFLATION, DEFAULT_FIXED, DEFAULT_GK, DEFAULT_VANGUARD, DEFAULT_VPW } from './defaults';
import type {
  EngineInputs,
  FixedParams,
  GkParams,
  ReturnParts,
  RuleName,
  RuleParams,
  ValuationSignal,
  VanguardParams,
  VpwParams,
  YearStatus,
} from './types';

/** What the harness knows about a finished year. */
export interface RealizedYear {
  /** Portfolio real return after fee and haircut (decimal). */
  real: number;
  /** Nominal return (decimal). */
  nominal: number;
  /** Inflation (decimal). */
  inflation: number;
}

/** Everything a rule may read in year k. */
export interface RuleContext {
  /** The engine inputs (with defaults filled). */
  inputs: EngineInputs;
  /** Year index. */
  k: number;
  /** Calendar year, or null. */
  year: number | null;
  /** Person 1's age. */
  age: number;
  /** Plan horizon H0. */
  H0: number;
  /** Years left H = max(H0 - k, 10). */
  H: number;
  /** Start-of-year balance before the withdrawal, real $. */
  balance: number;
  /** Price level at the start of the year, 1 in year 0. Only income that does not rise with inflation reads it. */
  priceLevel: number;
  /** Stock share this year. */
  stockShare: number;
  /** Valuation readings for r this year. */
  capeUS: number;
  capeEx: number;
  /** Valuation signal. */
  signal: ValuationSignal;
  /** The assumed return this year (computed by the harness from the readings above). */
  ret: ReturnParts;
  /** Last year and the year before, as realised on this path; null in years 0 (and 1 for last2). */
  last: RealizedYear | null;
  last2: RealizedYear | null;
}

/** Decision of a spending rule: the planned spending; the harness applies spec section 9. */
export interface SpendDecision {
  mode: 'spend';
  /** Planned spending, real $. */
  spend: number;
  /** PV of outside money, real $. */
  pv: number;
  /** Wealth W, real $. */
  wealth: number;
  /** Payment factor. */
  factor: number;
  /** The span until money arrives, when it limits the target (section 6). */
  arrival: ArrivalLimit | null;
  /** The target after that limit, never above the money available, real $. */
  target: number;
  /** T after collar/guardrails, real $. */
  total: number;
  /** Base and bonus, real $. */
  base: number;
  bonus: number;
  /** Status and the bonus share paid. */
  status: YearStatus;
  bonusShare: number;
}

/** Decision of a withdrawal rule: the scheduled portfolio withdrawal; the harness applies section 11. */
export interface WithdrawDecision {
  mode: 'withdraw';
  /** Scheduled portfolio withdrawal, real $. */
  withdrawal: number;
}

export type Decision = SpendDecision | WithdrawDecision;

export interface Rule<S = unknown> {
  /** Rule name for reports. */
  name: string;
  /** Whether the rule decides spending ('spend') or the portfolio withdrawal ('withdraw'). */
  mode: 'spend' | 'withdraw';
  init(ctx: RuleContext): S;
  step(ctx: RuleContext, state: S): { decision: Decision; state: S };
}

// ---------------------------------------------------------------------------------------------
// Combined rule
// ---------------------------------------------------------------------------------------------

export interface CombinedState {
  /** Last year's base (real $); null in a first year. */
  basePrev: number | null;
  /** Last year's planned spending (real $); null in a first year. */
  spendPrev: number | null;
  /** Return of last year and the year before on the shock basis; null when unknown. */
  ret1: number | null;
  ret2: number | null;
  /** Highest earlier start-of-year balance (real $); null when none. */
  peak: number | null;
}

const num = (x: number | null | undefined): number | null =>
  typeof x === 'number' && Number.isFinite(x) ? x : null;

/** Initial combined-rule state: January values from the inputs when given, else a first year. */
export function combinedInitialState(inputs: EngineInputs): CombinedState {
  return {
    basePrev: num(inputs.basePrev),
    spendPrev: num(inputs.spendPrev),
    ret1: num(inputs.retPrev),
    ret2: num(inputs.retPrev2),
    peak: num(inputs.peak),
  };
}

/**
 * One year of the combined rule (spec sections 5-8) given this year's r, H and balance and the
 * state carried from last year. Used by both thisYear() and the simulation, so the two agree.
 */
export function combinedDecide(
  inputs: EngineInputs,
  k: number,
  H: number,
  P: number,
  r: number,
  st: CombinedState,
  priceLevel = 1,
): SpendDecision {
  const g = inputs.assumedInflation ?? DEFAULT_ASSUMED_INFLATION;
  const pv =
    presentValue(inputs.income, inputs.oneOff, k, H, r) + nominalPresentValue(inputs.incomeNominal, k, H, r, g, priceLevel);
  const wealth = totalWealth(P, pv);
  const factor = paymentFactor(r, H);
  const available = moneyAvailable(P, realIncome(inputs, k, priceLevel), at(inputs.oneOff, k));
  // Money that has not arrived yet cannot be spent (rule 1.3.0).
  const arrival = arrivalLimit(inputs, k, H, P, r, g, priceLevel, wealth * factor);
  const asked = arrival ? targetSpending(arrival.wealth, arrival.factor, inputs.tilt) : targetSpending(wealth, factor, inputs.tilt);
  const target = Math.min(asked, available);
  const c = applyCollar(target, st.spendPrev, inputs.collar, available);
  // Guardrails test the collar's value, or last year's spending when the collar is off (rule 1.0.0).
  const total = inputs.guardrails.enabled
    ? applyGuardrails(target, guardrailInput(c, st.spendPrev, inputs.collar), st.spendPrev, inputs.guardrails)
    : c;
  const F = inputs.floor;
  const base = updateBase(total, st.basePrev, F, inputs.baseGrowth, inputs.baseCapShare);
  const bonus = bonusOf(total, base);
  const sh = shockStatus({
    params: inputs.shock,
    floor: F,
    retPrev: st.ret1,
    retPrev2: st.ret2,
    balance: P,
    peakEarlier: st.peak,
  });
  const spend = shockSpend(base, bonus, sh.bonusShare);
  return {
    mode: 'spend',
    spend,
    pv,
    wealth,
    factor,
    arrival,
    target,
    total,
    base,
    bonus,
    status: sh.status,
    bonusShare: sh.bonusShare,
  };
}

export const combinedRule: Rule<CombinedState> = {
  name: 'combined',
  mode: 'spend',
  init(ctx) {
    return combinedInitialState(ctx.inputs);
  },
  step(ctx, state) {
    const basis = ctx.inputs.shock.basis;
    // Roll the return history forward with last year's realised return (k >= 1).
    let ret1 = state.ret1;
    let ret2 = state.ret2;
    if (ctx.last) {
      ret2 = ret1;
      ret1 = onBasis(basis, ctx.last.real, ctx.last.nominal);
    }
    const st: CombinedState = { ...state, ret1, ret2 };
    const d = combinedDecide(ctx.inputs, ctx.k, ctx.H, ctx.balance, ctx.ret.r, st, ctx.priceLevel);
    const peak = st.peak === null ? ctx.balance : Math.max(st.peak, ctx.balance);
    return {
      decision: d,
      state: { basePrev: d.base, spendPrev: d.spend, ret1, ret2, peak },
    };
  },
};

// ---------------------------------------------------------------------------------------------
// Comparison rules
// ---------------------------------------------------------------------------------------------

/** Defaults overlaid with the given numbers; null is taken only where the default itself is null. */
function params<T extends object>(defaults: Readonly<T>, given: RuleParams | undefined): T {
  const out = { ...defaults } as Record<string, unknown>;
  if (given) {
    for (const key of Object.keys(defaults)) {
      if (!(key in given)) continue;
      const v = given[key];
      if (typeof v === 'number' && Number.isFinite(v)) out[key] = v;
      else if (v === null && (defaults as Record<string, unknown>)[key] === null) out[key] = null;
    }
  }
  return out as T;
}

/** Fixed: w = rate * P0 every year. */
export function fixedRule(p: Partial<FixedParams> = {}): Rule<{ w0: number }> {
  const prm = params(DEFAULT_FIXED, p as RuleParams);
  return {
    name: 'fixed',
    mode: 'withdraw',
    init(ctx) {
      return { w0: prm.rate * ctx.balance };
    },
    step(_ctx, state) {
      return { decision: { mode: 'withdraw', withdrawal: state.w0 }, state };
    },
  };
}

/** Vanguard dynamic spending: w = clamp(rate P, wPrev (1 - floor), wPrev (1 + ceiling)). */
export function vanguardRule(p: Partial<VanguardParams> = {}): Rule<{ wPrev: number | null }> {
  const prm = params(DEFAULT_VANGUARD, p as RuleParams);
  return {
    name: 'vanguard',
    mode: 'withdraw',
    init() {
      return { wPrev: null };
    },
    step(ctx, state) {
      const P = ctx.balance;
      const w =
        state.wPrev === null
          ? prm.rate * P
          : Math.min(Math.max(prm.rate * P, state.wPrev * (1 - prm.floor)), state.wPrev * (1 + prm.ceiling));
      return { decision: { mode: 'withdraw', withdrawal: w }, state: { wPrev: w } };
    },
  };
}

/** w / P with P <= 0 treated as an infinite rate (any positive withdrawal is "too high"). */
function rateOf(w: number, P: number): number {
  if (P > 0) return w / P;
  return w > 0 ? Infinity : 0;
}

/** Guyton-Klinger decision rules, in real terms. */
export function gkRule(p: Partial<GkParams> = {}): Rule<{ wPrev: number | null; iwr: number }> {
  const prm = params(DEFAULT_GK, p as RuleParams);
  return {
    name: 'gk',
    mode: 'withdraw',
    init() {
      return { wPrev: null, iwr: prm.rate };
    },
    step(ctx, state) {
      const P = ctx.balance;
      if (state.wPrev === null) {
        const w0 = prm.rate * P;
        return { decision: { mode: 'withdraw', withdrawal: w0 }, state: { wPrev: w0, iwr: prm.rate } };
      }
      const infl = ctx.last ? ctx.last.inflation : 0;
      const nomRet = ctx.last ? ctx.last.nominal : 0;
      const iwr = state.iwr;
      // 1. withdrawal rule: the nominal amount follows inflation both ways, the rise capped only
      // when inflationCap is a number; no rise after a losing year while the rate is above iwr
      const adj = prm.inflationCap === null ? infl : Math.min(infl, prm.inflationCap);
      const candidate = (state.wPrev * (1 + adj)) / (1 + infl);
      const freeze = nomRet < 0 && adj > 0 && rateOf(candidate, P) > iwr;
      let w = freeze ? state.wPrev / (1 + infl) : candidate;
      // 2. capital preservation (skipped in the last noCutFinalYears years of the plan)
      const yearsLeftInPlan = ctx.H0 - ctx.k;
      const cutAllowed = yearsLeftInPlan > prm.noCutFinalYears;
      if (cutAllowed && rateOf(w, P) > prm.upper * iwr) {
        w = w * (1 - prm.cut);
      } else if (rateOf(w, P) < prm.lower * iwr) {
        // 3. prosperity
        w = w * (1 + prm.raise);
      }
      return { decision: { mode: 'withdraw', withdrawal: w }, state: { wPrev: w, iwr } };
    },
  };
}

/**
 * Variable percentage withdrawal (Bogleheads worksheet): the start-of-year payment rate over
 * n = max(toAge - a, 1) years at g, where a is the younger person's age this year, capped at maxRate.
 */
export function vpwRule(p: Partial<VpwParams> = {}): Rule<Record<string, never>> {
  const prm = params(DEFAULT_VPW, p as RuleParams);
  return {
    name: 'vpw',
    mode: 'withdraw',
    init() {
      return {};
    },
    step(ctx, state) {
      const s = ctx.stockShare;
      const g = s * prm.stockGrowth + (1 - s) * prm.bondGrowth;
      const a = (ctx.inputs.youngerAge ?? ctx.inputs.age) + ctx.k;
      const n = Math.max(prm.toAge - a, 1);
      const rate = g === 0 ? 1 / n : g / ((1 - (1 + g) ** -n) * (1 + g));
      const w = ctx.balance * Math.min(rate, prm.maxRate);
      return { decision: { mode: 'withdraw', withdrawal: w }, state };
    },
  };
}

/** The rule named by inputs.rule with inputs.ruleParams. */
export function ruleFor(name: RuleName, ruleParams: RuleParams = {}): Rule<unknown> {
  switch (name) {
    case 'combined':
      return combinedRule as Rule<unknown>;
    case 'fixed':
      return fixedRule(ruleParams) as Rule<unknown>;
    case 'vanguard':
      return vanguardRule(ruleParams) as Rule<unknown>;
    case 'gk':
      return gkRule(ruleParams) as Rule<unknown>;
    case 'vpw':
      return vpwRule(ruleParams) as Rule<unknown>;
  }
}

export const RULE_NAMES: readonly RuleName[] = ['combined', 'fixed', 'vanguard', 'gk', 'vpw'];

/** Helper for thisYear and the harness: r this year from the inputs and the readings. */
export function returnFor(
  inputs: EngineInputs,
  stockShare: number,
  capeUS: number,
  capeEx: number,
  signal: ValuationSignal,
): ReturnParts {
  return estimateReturn({
    capeUS,
    capeEx,
    wUS: inputs.wUS,
    stockShare,
    rBond: inputs.rBond,
    fee: inputs.fee,
    returnOverride: inputs.returnOverride,
    signal,
  });
}
