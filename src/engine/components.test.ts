import { describe, expect, it } from 'vitest';
import {
  arrivalLimit,
  applyCollar,
  applyGuardrails,
  bonusOf,
  guardrailInput,
  estimateReturn,
  horizonAt,
  nextBalance,
  nominalReturn,
  paymentFactor,
  planYears,
  portfolioReturn,
  presentValue,
  settleSpending,
  settleWithdrawal,
  shockSpend,
  shockStatus,
  stockShareAt,
  targetSpending,
  totalWealth,
  updateBase,
} from './components';
import { DEFAULT_COLLAR, DEFAULT_GUARDRAILS, DEFAULT_SHOCK } from './defaults';
import type { ShockParams } from './types';

const cents = (x: number) => Math.round(x * 100) / 100;

const base = {
  capeUS: 39.8,
  capeEx: 21.5,
  wUS: 0.6,
  stockShare: 1,
  rBond: 0.02,
  fee: 0,
  returnOverride: null,
};

describe('assumed return (section 3)', () => {
  it('matches the hand-checked default numbers', () => {
    const p = estimateReturn(base);
    expect(p.ey).toBeCloseTo(0.03368, 5);
    expect(p.rVal).toBeCloseTo(0.03434, 5);
    expect(p.rStock).toBeCloseTo(0.03967, 5);
    expect(p.r).toBeCloseTo(0.03967, 5);
    // exact construction
    expect(p.ey).toBe(0.6 / 39.8 + (1 - 0.6) / 21.5);
    expect(p.rVal).toBe(0.0175 + 0.5 * p.ey);
    expect(p.rStock).toBe((0.045 + p.rVal) / 2);
    expect(p.overridden).toBe(false);
  });

  it('clamps rVal to 3%..7%', () => {
    expect(estimateReturn({ ...base, capeUS: 200, capeEx: 200 }).rVal).toBe(0.03);
    expect(estimateReturn({ ...base, capeUS: 5, capeEx: 5 }).rVal).toBe(0.07);
    expect(estimateReturn({ ...base, capeUS: 5, capeEx: 5 }).rStock).toBeCloseTo(0.0575, 12);
  });

  it('blends bonds and subtracts the fee', () => {
    const p = estimateReturn({ ...base, stockShare: 0.6, rBond: 0.02, fee: 0.001 });
    const stock = estimateReturn(base).rStock;
    expect(p.rGross).toBe(0.6 * stock + (1 - 0.6) * 0.02);
    expect(p.r).toBe(p.rGross - 0.001);
  });

  it('uses the override as rGross and still subtracts fees', () => {
    const p = estimateReturn({ ...base, returnOverride: 0.05, fee: 0.001 });
    expect(p.rGross).toBe(0.05);
    expect(p.r).toBe(0.05 - 0.001);
    expect(p.overridden).toBe(true);
  });

  it("'none' signal fixes the stock estimate at 4.5%", () => {
    expect(estimateReturn({ ...base, signal: 'none' }).rStock).toBe(0.045);
  });
});

describe('years left (section 4)', () => {
  it('takes the longer of two people, minimum 10', () => {
    expect(planYears([{ age: 40, planToAge: 100 }])).toBe(60);
    expect(planYears([{ age: 60, planToAge: 95 }, { age: 55, planToAge: 100 }])).toBe(45);
    expect(planYears([{ age: 95, planToAge: 100 }])).toBe(10);
  });
  it('H = max(H0 - k, 10)', () => {
    expect(horizonAt(60, 0)).toBe(60);
    expect(horizonAt(60, 50)).toBe(10);
    expect(horizonAt(60, 59)).toBe(10);
  });
});

describe('payment factor and target (section 6)', () => {
  it('factor(4%, 60) = 4.25% and factor(4%, 30) = 5.56%', () => {
    expect((paymentFactor(0.04, 60) * 100).toFixed(2)).toBe('4.25');
    expect((paymentFactor(0.04, 30) * 100).toFixed(2)).toBe('5.56');
  });
  it('is 1/H in the r = 0 limit', () => {
    expect(paymentFactor(0, 25)).toBe(1 / 25);
    expect(paymentFactor(5e-10, 25)).toBe(1 / 25);
  });
  it('a level payment of W*factor for H years at r empties W', () => {
    const r = 0.03967;
    const H = 60;
    const pay = 1_000_000 * paymentFactor(r, H);
    let P = 1_000_000;
    for (let k = 0; k < H; k++) P = nextBalance(P, pay, r);
    expect(Math.abs(P)).toBeLessThan(1e-6);
  });
  it('$1,000,000, H = 60, no income: target $42,249.84', () => {
    const r = estimateReturn(base).r;
    const t = targetSpending(totalWealth(1_000_000, 0), paymentFactor(r, 60), 1);
    expect(cents(t)).toBe(42249.84);
  });
  it('with Social Security $17,280/yr from age 67: PV $114,537.72, target $47,089.04', () => {
    const r = estimateReturn(base).r;
    const income = new Array(70).fill(0).map((_, j) => (40 + j >= 67 ? 1800 * 12 * 0.8 : 0));
    expect(income[26]).toBe(0);
    expect(income[27]).toBe(17280);
    const pv = presentValue(income, [], 0, 60, r);
    expect(cents(pv)).toBe(114537.72);
    const t = targetSpending(totalWealth(1_000_000, pv), paymentFactor(r, 60), 1);
    expect(cents(t)).toBe(47089.04);
  });
  it('tilt multiplies the target', () => {
    expect(targetSpending(1000, 0.05, 1.05)).toBe(1000 * 0.05 * 1.05);
  });
  it('W is never negative', () => {
    expect(totalWealth(100, -500)).toBe(0);
  });
});

describe('money that has not arrived yet (section 6, rule 1.3.0)', () => {
  const r = 0.04;
  const H = 30;
  const limit = (P: number, over: { income?: number[]; oneOff?: number[]; incomeNominal?: number[] }, k = 0, level = 1) => {
    const inp = { income: [], oneOff: [], ...over };
    const pvNominal = presentValue(over.incomeNominal ?? [], [], k, H, (1 + r) * 1.03 - 1) / level;
    const plain = totalWealth(P, presentValue(inp.income, inp.oneOff, k, H, r) + pvNominal) * paymentFactor(r, H);
    return { plain, limit: arrivalLimit(inp, k, H, P, r, 0.03, level, plain) };
  };
  const from = (start: number, amount: number) => new Array(40).fill(0).map((_, j) => (j >= start ? amount : 0));

  it('spreads a small portfolio over the years until income starts, and empties it just then', () => {
    const { plain, limit: l } = limit(50_000, { income: from(10, 20_000) });
    expect(l).toEqual({ years: 10, wealth: 50_000, factor: paymentFactor(r, 10) });
    const pay = l!.wealth * l!.factor;
    expect(pay).toBeLessThan(plain);
    let P = 50_000;
    for (let k = 0; k < 10; k++) P = nextBalance(P, pay, r);
    expect(Math.abs(P)).toBeLessThan(1e-6);
  });
  it('does not bind for a large portfolio, for level income from the first year, or without outside money', () => {
    expect(limit(1_000_000, { income: from(10, 20_000) }).limit).toBeNull();
    expect(limit(50_000, { income: from(0, 20_000) }).limit).toBeNull();
    expect(limit(0, { income: from(0, 20_000) }).limit).toBeNull();
    expect(limit(50_000, {}).limit).toBeNull();
  });
  it('counts what arrives before the later money, and looks from year k', () => {
    const oneOff = new Array(40).fill(0);
    oneOff[3] = 10_000;
    oneOff[12] = 900_000;
    const l = limit(50_000, { oneOff }).limit!;
    expect(l.years).toBe(12);
    expect(l.wealth).toBeCloseTo(50_000 + 10_000 / 1.04 ** 3, 8);
    expect(limit(50_000, { oneOff }, 2).limit!.years).toBe(10);
  });
  it('reads fixed-dollar income at the price level', () => {
    const incomeNominal = from(5, 30_000);
    incomeNominal[0] = 1_000;
    const l = limit(20_000, { incomeNominal }, 0, 2).limit!;
    expect(l.years).toBe(5);
    expect(l.wealth).toBe(20_500);
  });
});

describe('present value (section 5)', () => {
  it('year 0 is undiscounted and later years are discounted at r', () => {
    expect(presentValue([100, 100], [0, -50], 0, 2, 0.1)).toBeCloseTo(100 + 50 / 1.1, 12);
  });
  it('starts at year k and looks H years ahead', () => {
    const inc = [1, 2, 4, 8, 16];
    expect(presentValue(inc, [], 2, 2, 0)).toBe(12);
    // entries past the end are 0
    expect(presentValue(inc, [], 3, 10, 0)).toBe(24);
  });
  it('is undiscounted when |r| < 1e-9', () => {
    expect(presentValue([10, 10, 10], [], 0, 3, 1e-10)).toBe(30);
  });
});

const COLLAR_3_5 = { enabled: true, maxCut: 0.03, maxRaise: 0.05 };
const COLLAR_OFF = { ...DEFAULT_COLLAR, enabled: false };

describe('collar and guardrails (section 6)', () => {
  it('rule 1.1.0 default: a 25% limit on cuts, no cap on rises, stopped at the money available', () => {
    expect(DEFAULT_COLLAR).toEqual({ enabled: true, maxCut: 0.25, maxRaise: null });
    expect(applyCollar(30000, null, DEFAULT_COLLAR)).toBe(30000);
    expect(applyCollar(30000, 48000, DEFAULT_COLLAR)).toBeCloseTo(36000, 9);
    expect(applyCollar(37000, 48000, DEFAULT_COLLAR)).toBe(37000);
    expect(applyCollar(500000, 48000, DEFAULT_COLLAR)).toBe(500000);
    expect(applyCollar(30000, 48000, DEFAULT_COLLAR, 33000)).toBe(33000);
    expect(applyCollar(30000, 48000, DEFAULT_COLLAR, 20000)).toBe(30000);
    expect(applyCollar(30000, 48000, COLLAR_OFF)).toBe(30000);
    expect(applyCollar(30000, 48000, { ...DEFAULT_COLLAR, maxCut: null })).toBe(30000);
    expect(applyCollar(60000, 48000, { enabled: true, maxCut: null, maxRaise: 0.05 })).toBeCloseTo(50400, 9);
  });
  it('collar keeps spending within -3%/+5% of last year (sandbox constants)', () => {
    const on = COLLAR_3_5;
    expect(applyCollar(120, 100, on)).toBeCloseTo(105, 12);
    expect(applyCollar(80, 100, on)).toBeCloseTo(97, 12);
    expect(applyCollar(101, 100, on)).toBe(101);
    expect(applyCollar(80, null, on)).toBe(80);
    expect(applyCollar(80, 100, COLLAR_OFF)).toBe(80);
  });
  it('guardrails act on the collared value', () => {
    const g = { ...DEFAULT_GUARDRAILS, enabled: true };
    // c well above target: cut toward target
    expect(applyGuardrails(100, 130, 140, g)).toBeCloseTo(126, 12);
    // c well below target: raise, at most to 80% of target
    expect(applyGuardrails(100, 70, 60, g)).toBeCloseTo(69, 12);
    expect(applyGuardrails(100, 100, 100, g)).toBe(100);
  });
  it('with the collar off, guardrails compare last year\'s spending with the target (rule 1.0.0)', () => {
    const g = { ...DEFAULT_GUARDRAILS, enabled: true };
    const on = COLLAR_3_5;
    expect(guardrailInput(100, 300, COLLAR_OFF)).toBe(300);
    expect(guardrailInput(105, 300, on)).toBe(105);
    expect(guardrailInput(100, null, COLLAR_OFF)).toBe(100);
    // 300 > 1.25 x 100: cut 10% from last year's 300
    expect(applyGuardrails(100, guardrailInput(100, 300, COLLAR_OFF), 300, g)).toBeCloseTo(270, 12);
    // inside the band: spending holds at last year's level
    expect(applyGuardrails(100, guardrailInput(100, 110, COLLAR_OFF), 110, g)).toBe(110);
    // 60 < 0.8 x 100: raise to min(80, 69)
    expect(applyGuardrails(100, guardrailInput(100, 60, COLLAR_OFF), 60, g)).toBeCloseTo(69, 12);
  });
});

describe('base and bonus (section 7)', () => {
  const F = 30000;
  it('first year: base = F', () => {
    expect(updateBase(47000, null, F, 0.04, 2 / 3)).toBe(F);
    expect(bonusOf(47000, F)).toBe(17000);
  });
  it('grows 4% a year', () => {
    expect(updateBase(50000, 30000, F, 0.04, 2 / 3)).toBe(30000 * 1.04);
  });
  it('is capped at two-thirds of the total', () => {
    expect(updateBase(45000, 29900, F, 0.04, 2 / 3)).toBe(Math.max(29900, (2 / 3) * 45000));
    expect(updateBase(45000, 29900, F, 0.04, 2 / 3)).toBe(30000);
    // never falls while T >= basePrev even if the cap is below basePrev
    expect(updateBase(40000, 35000, F, 0.04, 2 / 3)).toBe(35000);
  });
  it('is cut when T falls below it, never below F', () => {
    expect(updateBase(33000, 35000, F, 0.04, 2 / 3)).toBe(33000);
    expect(updateBase(25000, 35000, F, 0.04, 2 / 3)).toBe(F);
  });
  it('T below the floor: base F, bonus 0, spend = floor', () => {
    const b = updateBase(25000, 31000, F, 0.04, 2 / 3);
    expect(b).toBe(F);
    expect(bonusOf(25000, b)).toBe(0);
    expect(shockSpend(b, 0, 1)).toBe(F);
  });
  it('a base carried from last year below this year\'s floor is raised to the floor', () => {
    // January mode: $2.5m, floor $75,000, last year's base $30,000: not $31,200 and a failed year
    expect(updateBase(106000, 30000, 75000, 0.04, 2 / 3)).toBe(75000);
    expect(updateBase(60000, 30000, 75000, 0.04, 2 / 3)).toBe(75000);
  });
  it('floor off: base stays 0', () => {
    expect(updateBase(40000, null, 0, 0.04, 2 / 3)).toBe(0);
    expect(updateBase(40000, 0, 0, 0.04, 2 / 3)).toBe(0);
  });
});

describe('shock rule (section 8)', () => {
  it('is off by default; switched on, it is graduated on the nominal basis (rule 1.0.0)', () => {
    expect(DEFAULT_SHOCK.enabled).toBe(false);
    expect(DEFAULT_SHOCK.variant).toBe('graduated');
    expect(DEFAULT_SHOCK.basis).toBe('nominal');
    expect(DEFAULT_SHOCK.gradStart).toBe(0.1);
    expect(DEFAULT_SHOCK.deep).toBe(0.3);
    expect(DEFAULT_SHOCK.recoveryShare).toBe(0.5);
    const call = (enabled: boolean, r: number) =>
      shockStatus({ params: { ...DEFAULT_SHOCK, enabled }, floor: 30000, retPrev: r, retPrev2: null });
    expect(call(false, -0.5)).toEqual({ status: 'normal', bonusShare: 1 });
    expect(call(true, -0.25).status).toBe('shock');
    expect(call(true, -0.25).bonusShare).toBeCloseTo(0.25, 12);
  });

  // The tests below are for 'cliff' unless they say otherwise.
  const P: ShockParams = { ...DEFAULT_SHOCK, enabled: true, variant: 'cliff' };
  const st = (retPrev: number | null, retPrev2: number | null, extra: Partial<ShockParams> = {}, F = 30000) =>
    shockStatus({ params: { ...P, ...extra }, floor: F, retPrev, retPrev2 });

  it('normal without history', () => {
    expect(st(null, null)).toEqual({ status: 'normal', bonusShare: 1 });
  });
  it('shock after a fall of 20% or more', () => {
    expect(st(-0.2, null)).toEqual({ status: 'shock', bonusShare: 0 });
    expect(st(-0.1999, null).status).toBe('normal');
  });
  it('recovery the year after a fall of 30% or more', () => {
    expect(st(0.05, -0.3)).toEqual({ status: 'recovery', bonusShare: 0.5 });
    expect(st(0.05, -0.29).status).toBe('normal');
  });
  it('a new shock takes precedence over recovery', () => {
    expect(st(-0.25, -0.35)).toEqual({ status: 'shock', bonusShare: 0 });
  });
  it('is off when disabled, variant off, or the floor is 0', () => {
    expect(st(-0.5, -0.5, { enabled: false }).status).toBe('normal');
    expect(st(-0.5, -0.5, { variant: 'off' }).status).toBe('normal');
    expect(st(-0.5, -0.5, {}, 0).status).toBe('normal');
  });
  it('spend: base, base + half bonus, base + bonus', () => {
    expect(shockSpend(30000, 17000, 0)).toBe(30000);
    expect(shockSpend(30000, 17000, 0.5)).toBe(38500);
    expect(shockSpend(30000, 17000, 1)).toBe(47000);
  });
  it('graduated: straight line from 10% to 30%', () => {
    const g = { variant: 'graduated' as const };
    expect(st(-0.1, null, g).status).toBe('normal');
    expect(st(-0.2, null, g).bonusShare).toBeCloseTo(0.5, 12);
    expect(st(-0.15, null, g).bonusShare).toBeCloseTo(0.75, 12);
    expect(st(-0.3, null, g)).toEqual({ status: 'shock', bonusShare: 0 });
    expect(st(0.1, -0.31, g)).toEqual({ status: 'recovery', bonusShare: 0.5 });
    // a mild shock (75%) during a recovery year (50%): the lower share is paid
    expect(st(-0.15, -0.35, g)).toEqual({ status: 'recovery', bonusShare: 0.5 });
  });
  it('half: half after 20%, none after 30%, then half back', () => {
    const h = { variant: 'half' as const };
    expect(st(-0.22, null, h)).toEqual({ status: 'shock', bonusShare: 0.5 });
    expect(st(-0.3, null, h)).toEqual({ status: 'shock', bonusShare: 0 });
    expect(st(0.0, -0.3, h)).toEqual({ status: 'recovery', bonusShare: 0.5 });
  });
  it('cliff-drawdown: only when the balance is 20% or more below its earlier peak', () => {
    const params = { ...P, variant: 'cliff-drawdown' as const };
    const call = (balance: number, peak: number | null) =>
      shockStatus({ params, floor: 30000, retPrev: -0.25, retPrev2: null, balance, peakEarlier: peak });
    expect(call(800, 1000).status).toBe('shock');
    expect(call(801, 1000).status).toBe('normal');
    expect(call(800, null).status).toBe('normal');
  });
});

describe('withdrawal, shortfall, failure (section 9)', () => {
  it('withdraws spending less income', () => {
    const s = settleSpending(47000, 17280, 0, 1_000_000, 30000);
    expect(s.withdrawal).toBe(47000 - 17280);
    expect(s.shortfall).toBe(0);
    expect(s.spendActual).toBe(47000);
    expect(s.failed).toBe(false);
  });
  it('adds a surplus to the portfolio (negative withdrawal)', () => {
    const s = settleSpending(30000, 40000, 5000, 100, 30000);
    expect(s.withdrawal).toBe(-15000);
    expect(nextBalance(100, s.withdrawal, 0)).toBe(15100);
  });
  it('an exhausted portfolio gives a shortfall and fails below the floor', () => {
    const s = settleSpending(35000, 10000, 0, 5000, 30000);
    expect(s.withdrawal).toBe(5000);
    expect(s.shortfall).toBe(20000);
    expect(s.spendActual).toBe(15000);
    expect(s.failed).toBe(true);
    expect(s.ranOut).toBe(true);
  });
  it('paying exactly the floor (within half a cent) is not a failure', () => {
    expect(settleSpending(30000, 0, 0, 29999.996, 30000).failed).toBe(false);
    expect(settleSpending(30000, 0, 0, 29999.99, 30000).failed).toBe(true);
  });
  it('with F = 0 it never fails but can run out', () => {
    const s = settleSpending(40000, 0, 0, 1000, 0);
    expect(s.failed).toBe(false);
    expect(s.ranOut).toBe(true);
  });
  it('a one-off cost larger than the portfolio: spending is not negative, ran out, no failure at F = 0 (rule 1.0.0)', () => {
    // spend 12,000, income 30,000, cost 200,000, portfolio 50,000: need 182,000, unpaid 132,000
    const s = settleSpending(12000, 30000, -200000, 50000, 0);
    expect(s.withdrawal).toBe(50000);
    expect(s.unpaid).toBe(132000);
    expect(s.shortfall).toBe(12000);
    expect(s.spendActual).toBe(0);
    expect(s.failed).toBe(false);
    expect(s.ranOut).toBe(true);
    // planned spending of 0 and an unpayable cost is still reported
    const z = settleSpending(0, 0, -200000, 50000, 0);
    expect(z.spendActual).toBe(0);
    expect(z.failed).toBe(false);
    expect(z.ranOut).toBe(true);
    // with a floor the year fails
    expect(settleSpending(12000, 30000, -200000, 50000, 8000).failed).toBe(true);
  });
  it('comparison settlement limits w to P + oneOff', () => {
    const s = settleWithdrawal(5000, 1000, 2000, 1000);
    expect(s.withdrawal).toBe(3000);
    expect(s.failed).toBe(true);
    expect(s.spendActual).toBe(4000);
    expect(s.spend).toBe(4000); // section 11: spend = w + income with w limited to the money available
    expect(s.afterWithdrawal).toBe(0);
    const ok = settleWithdrawal(400, 0, -100, 1000);
    expect(ok.withdrawal).toBe(400);
    expect(ok.afterWithdrawal).toBe(500);
  });
  it('portfolio return, nominal return, next balance', () => {
    expect(portfolioReturn(0.8, 0.6, 0.1, 0.05, 0.02, 0.001, 0.01)).toBe(
      0.8 * (0.6 * 0.1 + (1 - 0.6) * 0.05) + (1 - 0.8) * 0.02 - 0.001 - 0.01,
    );
    expect(nominalReturn(-0.25, 0.03)).toBe((1 - 0.25) * 1.03 - 1);
    expect(nextBalance(1000, 100, 0.1)).toBeCloseTo(990, 12);
  });
  it('stock share glide reads entry k, holding the last entry', () => {
    expect(stockShareAt(0.8, 5)).toBe(0.8);
    expect(stockShareAt([1, 0.9, 0.8], 1)).toBe(0.9);
    expect(stockShareAt([1, 0.9, 0.8], 7)).toBe(0.8);
  });
});
