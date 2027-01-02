// The combined rule's components as separate pure functions (docs/spec/rule-v1.md sections 3-9).
// Each follows the spec's formula in the spec's order of operations, so that the Python reference
// and this engine agree to the cent. Do not "simplify" the arithmetic here.
import { CENT_TOLERANCE, DEFAULT_SHOCK, MIN_YEARS_LEFT, RETURN_CONSTANTS } from './defaults';
import type {
  EngineInputs,
  CollarParams,
  GuardrailParams,
  ReturnParts,
  ShockParams,
  ValuationSignal,
  YearStatus,
} from './types';

/** min(max(x, lo), hi). */
export function clamp(x: number, lo: number, hi: number): number {
  return Math.min(Math.max(x, lo), hi);
}

/** Entry i of a by-year array; missing, null or non-finite entries count as 0. */
export function at(arr: readonly (number | null | undefined)[], i: number): number {
  if (i < 0 || i >= arr.length) return 0;
  const v = arr[i];
  return typeof v === 'number' && Number.isFinite(v) ? v : 0;
}

/** |r| below this is treated as the r = 0 limit (spec section 3). */
export const R_ZERO = 1e-9;

// --- Section 3: assumed return -------------------------------------------------------------

export interface ReturnEstimateArgs {
  /** US CAPE reading. */
  capeUS: number;
  /** Ex-US CAPE reading. */
  capeEx: number;
  /** US share of stocks. */
  wUS: number;
  /** Stock share of the portfolio this year. */
  stockShare: number;
  /** Assumed real bond return. */
  rBond: number;
  /** Fee (decimal). */
  fee: number;
  /** Override for rGross, or null. */
  returnOverride: number | null;
  /** Valuation signal; 'none' fixes the stock estimate at the 4.5% anchor. Default 'us'. */
  signal?: ValuationSignal;
}

/** r and its parts (spec section 3). */
export function estimateReturn(a: ReturnEstimateArgs): ReturnParts {
  const wEx = 1 - a.wUS;
  const s = a.stockShare;
  const ey = a.wUS / a.capeUS + wEx / a.capeEx;
  const rVal = clamp(RETURN_CONSTANTS.valIntercept + RETURN_CONSTANTS.valSlope * ey, RETURN_CONSTANTS.valMin, RETURN_CONSTANTS.valMax);
  const rStock = a.signal === 'none' ? RETURN_CONSTANTS.anchor : (RETURN_CONSTANTS.anchor + rVal) / 2;
  const overridden = a.returnOverride !== null && a.returnOverride !== undefined;
  const rGross = overridden ? (a.returnOverride as number) : s * rStock + (1 - s) * a.rBond;
  const r = rGross - a.fee;
  return { ey, rVal, rStock, rGross, fee: a.fee, r, overridden };
}

// --- Section 4: years left -----------------------------------------------------------------

/** H0 from the people's ages: max over people of (planToAge - age), at least 10. */
export function planYears(people: readonly { age: number; planToAge: number }[]): number {
  let h = MIN_YEARS_LEFT;
  for (const p of people) h = Math.max(h, p.planToAge - p.age);
  return h;
}

/** H in simulated year k: max(H0 - k, 10). */
export function horizonAt(H0: number, k: number): number {
  return Math.max(H0 - k, MIN_YEARS_LEFT);
}

// --- Section 5: present value of outside money ----------------------------------------------

/**
 * PV at the start of year k over j = 0 .. H-1 of (income[k + j] + oneOff[k + j]) / (1 + r)^j.
 * Year j = 0 is undiscounted; |r| < 1e-9 means undiscounted throughout.
 * Years with no money are skipped (adding 0 does not change the sum, so this is exact).
 */
export function presentValue(
  income: readonly number[],
  oneOff: readonly number[],
  k: number,
  H: number,
  r: number,
): number {
  const undiscounted = Math.abs(r) < R_ZERO;
  const g = 1 + r;
  let pv = 0;
  for (let j = 0; j < H; j++) {
    const x = at(income, k + j) + at(oneOff, k + j);
    if (x === 0) continue;
    pv += undiscounted ? x : x / g ** j;
  }
  return pv;
}

/** PV of a single by-year series (same discounting as presentValue). */
export function presentValueOf(values: readonly number[], k: number, H: number, r: number): number {
  return presentValue(values, [], k, H, r);
}

/** PV at the start of year k of income that does not rise with inflation; `level` is the price level then (1 today). */
export function nominalPresentValue(
  nominal: readonly number[] | undefined,
  k: number,
  H: number,
  r: number,
  inflation: number,
  level: number,
): number {
  if (!nominal || nominal.length === 0) return 0;
  return presentValue(nominal, [], k, H, (1 + r) * (1 + inflation) - 1) / level;
}

/** Recurring income received in year k, real $: indexed income plus fixed-dollar income at that year's prices. */
export function realIncome(inputs: Pick<EngineInputs, 'income' | 'incomeNominal'>, k: number, level: number): number {
  const indexed = at(inputs.income, k);
  return inputs.incomeNominal ? indexed + at(inputs.incomeNominal, k) / level : indexed;
}

// --- Section 6: total for the year ---------------------------------------------------------

/** W = max(P + PV, 0). */
export function totalWealth(P: number, pv: number): number {
  return Math.max(P + pv, 0);
}

/** Start-of-year annuity payment factor r / ((1 - (1 + r)^-H) (1 + r)); 1/H when |r| < 1e-9. */
export function paymentFactor(r: number, H: number): number {
  if (Math.abs(r) < R_ZERO) return 1 / H;
  return r / ((1 - (1 + r) ** -H) * (1 + r));
}

/** target = W * factor * tilt. */
export function targetSpending(W: number, factor: number, tilt: number): number {
  return W * factor * tilt;
}

/** A shorter span replaces the plain payment only when it is lower by more than this, real $ (rounding noise is not a limit). */
export const ARRIVAL_EPS = 1e-6;

/** The span that limits the payment: `years` until the next money arrives, what there is to spend in it, and its factor. */
export interface ArrivalLimit {
  years: number;
  wealth: number;
  factor: number;
}

/**
 * Money that has not arrived cannot be spent (spec section 6, rule 1.3.0). For m = 1 .. H-1,
 * W_m = max(P + the present value of years 0 .. m-1, 0) spread over m years gives t_m; the lowest t_m
 * below the plain payment `plain` is the limit, null when none is. Between arrivals t_m only falls as
 * m grows, so it is enough to test the years m in which net money arrives.
 */
export function arrivalLimit(
  inputs: Pick<EngineInputs, 'income' | 'oneOff' | 'incomeNominal'>,
  k: number,
  H: number,
  P: number,
  r: number,
  inflation: number,
  level: number,
  plain: number,
): ArrivalLimit | null {
  const nominal = inputs.incomeNominal ?? [];
  const rn = (1 + r) * (1 + inflation) - 1;
  const value = (x: number, rate: number, j: number): number => (x === 0 || Math.abs(rate) < R_ZERO ? x : x / (1 + rate) ** j);
  let best = plain;
  let limit: ArrivalLimit | null = null;
  let w = P;
  for (let m = 0; m < H; m++) {
    const arrives = value(at(inputs.income, k + m) + at(inputs.oneOff, k + m), r, m) + value(at(nominal, k + m), rn, m) / level;
    if (m > 0 && arrives > 0) {
      const wealth = Math.max(w, 0);
      const factor = paymentFactor(r, m);
      const t = wealth * factor;
      if (t < best - ARRIVAL_EPS) {
        best = t;
        limit = { years: m, wealth, factor };
      }
    }
    w += arrives;
  }
  return limit;
}

/** A = max(P + income[k] + oneOff[k], 0): the money available this year (spec section 6). */
export function moneyAvailable(P: number, income: number, oneOff: number): number {
  return Math.max(P + income + oneOff, 0);
}

/**
 * The lowest total the limit on cuts allows, min(spendPrev (1 - maxCut), available), or null when the
 * collar is off, has no limit on cuts, or there is no last year (spec section 6).
 */
export function collarFloor(spendPrev: number | null | undefined, p: CollarParams, available?: number): number | null {
  if (!p.enabled || spendPrev === null || spendPrev === undefined || p.maxCut === null || p.maxCut === undefined) return null;
  const lo = spendPrev * (1 - p.maxCut);
  return available === undefined ? lo : Math.min(lo, available);
}

/**
 * Collar (spec section 6): min(max(target, min(spendPrev (1 - maxCut), A)), spendPrev (1 + maxRaise)),
 * with either side absent when its parameter is null. Returns target unchanged when off or in the
 * first year. `available` is A; omitted, the limit is not stopped at the money available.
 */
export function applyCollar(target: number, spendPrev: number | null | undefined, p: CollarParams, available?: number): number {
  if (!p.enabled || spendPrev === null || spendPrev === undefined) return target;
  let c = target;
  const lo = collarFloor(spendPrev, p, available);
  if (lo !== null) c = Math.max(c, lo);
  if (p.maxRaise !== null && p.maxRaise !== undefined) c = Math.min(c, spendPrev * (1 + p.maxRaise));
  return c;
}

/**
 * The value the guardrails test (spec section 6, rule 1.0.0): the collar's output c when the collar
 * is on, last year's spending when it is off, and c (= target) in a first year.
 */
export function guardrailInput(c: number, spendPrev: number | null | undefined, collar: CollarParams): number {
  if (collar.enabled || spendPrev === null || spendPrev === undefined) return c;
  return spendPrev;
}

/**
 * Guardrails (spec section 6), applied to c, the value from guardrailInput (the collar's output, or
 * last year's spending when the collar is off). Returns c unchanged when off or in the first year.
 */
export function applyGuardrails(
  target: number,
  c: number,
  spendPrev: number | null | undefined,
  p: GuardrailParams,
): number {
  if (!p.enabled || spendPrev === null || spendPrev === undefined) return c;
  if (c > p.upper * target) return Math.max(target, spendPrev * (1 - p.cut));
  if (c < p.lower * target) return Math.min(p.lower * target, spendPrev * (1 + p.raise));
  return c;
}

// --- Section 7: base and bonus -------------------------------------------------------------

/**
 * The base (spec section 7). basePrev null/undefined means the first year: base = F. In later years
 * the base is never below the floor either (matters only when last year's base, e.g. entered in
 * January mode, is below this year's floor).
 */
export function updateBase(
  T: number,
  basePrev: number | null | undefined,
  F: number,
  baseGrowth: number,
  baseCapShare: number,
): number {
  if (basePrev === null || basePrev === undefined) return F;
  if (T < basePrev) return Math.max(F, T);
  return Math.max(F, basePrev, Math.min(basePrev * (1 + baseGrowth), baseCapShare * T));
}

/** bonus = max(T - base, 0). */
export function bonusOf(T: number, base: number): number {
  return Math.max(T - base, 0);
}

// --- Section 8: shock rule -----------------------------------------------------------------

export interface ShockArgs {
  /** Shock parameters. */
  params: ShockParams;
  /** Floor F; the shock rule is inactive when F <= 0 (no base to fall back to). */
  floor: number;
  /** Last year's return on the shock basis, or null. */
  retPrev: number | null | undefined;
  /** The year before's return on the shock basis, or null. */
  retPrev2: number | null | undefined;
  /** 'cliff-drawdown' only: this year's start balance and the highest earlier start balance. */
  balance?: number;
  peakEarlier?: number | null;
}

export interface ShockOutcome {
  /** Status for the year. */
  status: YearStatus;
  /** Share of the bonus paid (0..1). */
  bonusShare: number;
}

/**
 * Shock status and the share of the bonus paid. A shock takes precedence over a recovery year:
 * the lower share wins, and a tie goes to "shock". Under 'cliff' this is exactly the spec's rule.
 */
export function shockStatus(a: ShockArgs): ShockOutcome {
  const p = a.params;
  const normal: ShockOutcome = { status: 'normal', bonusShare: 1 };
  if (!p.enabled || p.variant === 'off' || !(a.floor > 0)) return normal;
  const has = (x: number | null | undefined): x is number => typeof x === 'number' && Number.isFinite(x);

  if (p.variant === 'cliff-drawdown') {
    const dd = p.drawdown ?? DEFAULT_SHOCK.drawdown!;
    const peak = a.peakEarlier;
    const bal = a.balance;
    const inDrawdown = has(peak) && has(bal) && bal <= (1 - dd) * peak;
    if (!inDrawdown) return normal;
  }

  // Share from last year's fall.
  let shockShare = 1;
  if (has(a.retPrev)) {
    const fall = -a.retPrev;
    switch (p.variant) {
      case 'cliff':
      case 'cliff-drawdown':
        if (a.retPrev <= -p.bunker) shockShare = 0;
        break;
      case 'half':
        if (a.retPrev <= -p.deep) shockShare = 0;
        else if (a.retPrev <= -p.bunker) shockShare = p.halfShare ?? DEFAULT_SHOCK.halfShare!;
        break;
      case 'graduated': {
        // Spec section 8: 1 - (fall - gradStart) / (deep - gradStart) between the two, 0 from deep.
        const from = p.gradStart ?? DEFAULT_SHOCK.gradStart!;
        if (fall >= p.deep) shockShare = 0;
        else if (fall > from) shockShare = 1 - (fall - from) / (p.deep - from);
        break;
      }
    }
  }
  // Share from the year before's deep fall.
  const recovery = has(a.retPrev2) && a.retPrev2 <= -p.deep;
  const recoveryShare = recovery ? p.recoveryShare : 1;

  if (shockShare < 1 && shockShare <= recoveryShare) return { status: 'shock', bonusShare: shockShare };
  if (recovery) return { status: 'recovery', bonusShare: recoveryShare };
  return normal;
}

/** spend = base + share * bonus (share 1: normal; 0: base only; 0.5: base plus half the bonus). */
export function shockSpend(base: number, bonus: number, bonusShare: number): number {
  if (bonusShare === 1) return base + bonus;
  if (bonusShare === 0) return base;
  return base + bonusShare * bonus;
}

/** Return on the shock basis from a year's real and nominal returns. */
export function onBasis(basis: 'nominal' | 'real', real: number, nominal: number): number {
  return basis === 'nominal' ? nominal : real;
}

// --- Section 9: withdrawal, shortfall, failure, next balance --------------------------------

export interface Settlement {
  /** spend - income - oneOff. */
  need: number;
  /** min(need, P). */
  withdrawal: number;
  /** need - withdrawal: what the portfolio could not pay (0 unless it is exhausted). */
  unpaid: number;
  /** min(unpaid, spend): the planned spending that was not paid (an unpaid cost beyond it is not spending). */
  shortfall: number;
  /** spend - shortfall; never below 0. */
  spendActual: number;
  /** spendActual < F - 0.005. */
  failed: boolean;
  /** unpaid > 0.005: the portfolio could not pay what was needed. */
  ranOut: boolean;
}

/**
 * Section 9 settlement for a spending rule (the combined rule). Rule 1.0.0: the shortfall is capped
 * at planned spending, so a one-off cost larger than the portfolio cannot make spending negative or
 * fail a plan with no floor; it is reported as ran out of money.
 */
export function settleSpending(spend: number, income: number, oneOff: number, P: number, F: number): Settlement {
  const need = spend - income - oneOff;
  const withdrawal = Math.min(need, P);
  const unpaid = need - withdrawal;
  const shortfall = Math.min(unpaid, spend);
  const spendActual = spend - shortfall;
  return {
    need,
    withdrawal,
    unpaid,
    shortfall,
    spendActual,
    failed: spendActual < F - CENT_TOLERANCE,
    ranOut: unpaid > CENT_TOLERANCE,
  };
}

export interface WithdrawSettlement {
  /** Withdrawal actually paid: min(scheduled, max(P + oneOff, 0)). */
  withdrawal: number;
  /** Scheduled minus paid. */
  shortfall: number;
  /** Spending as section 11 defines it: w + income, with w the amount actually paid. */
  spend: number;
  /** Paid + income. */
  spendActual: number;
  /** The scheduled amount could not be paid. */
  failed: boolean;
  /** Balance after the withdrawal and the one-off, before returns (never below 0). */
  afterWithdrawal: number;
}

/** Section 11 settlement for a comparison rule that decides the portfolio withdrawal w. */
export function settleWithdrawal(wScheduled: number, income: number, oneOff: number, P: number): WithdrawSettlement {
  const available = Math.max(P + oneOff, 0);
  const withdrawal = Math.min(wScheduled, available);
  const shortfall = wScheduled - withdrawal;
  const left = P - withdrawal + oneOff;
  return {
    withdrawal,
    shortfall,
    spend: withdrawal + income,
    spendActual: withdrawal + income,
    failed: withdrawal < wScheduled - CENT_TOLERANCE,
    afterWithdrawal: Math.max(left, 0),
  };
}

/** Real portfolio return: s (wUS rUS + wEx rEx) + (1 - s) rBondYear - fee - haircut. */
export function portfolioReturn(
  s: number,
  wUS: number,
  rUS: number,
  rEx: number,
  rBondYear: number,
  fee: number,
  haircut: number,
): number {
  const wEx = 1 - wUS;
  return s * (wUS * rUS + wEx * rEx) + (1 - s) * rBondYear - fee - haircut;
}

/** Nominal return (1 + real)(1 + inflation) - 1. */
export function nominalReturn(real: number, inflation: number): number {
  return (1 + real) * (1 + inflation) - 1;
}

/** P_next = (P - withdrawal)(1 + realReturn). */
export function nextBalance(P: number, withdrawal: number, realReturn: number): number {
  return (P - withdrawal) * (1 + realReturn);
}

/** Stock share in year k: a constant, or entry k of a glide (the last entry past its end). */
export function stockShareAt(stockShare: number | readonly number[], k: number): number {
  if (typeof stockShare === 'number') return stockShare;
  if (stockShare.length === 0) return 1;
  return stockShare[Math.min(k, stockShare.length - 1)];
}
