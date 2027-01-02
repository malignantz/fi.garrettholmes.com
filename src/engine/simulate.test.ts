import { describe, expect, it } from 'vitest';
import { estimateReturn, paymentFactor } from './components';
import { withDefaults } from './defaults';
import type { EngineInputsInit } from './defaults';
import { fixedRule, gkRule, vanguardRule, vpwRule } from './rules';
import type { Rule } from './rules';
import { simulateFixed, simulateSupplied, suppliedPath } from './simulate';
import { thisYear } from './thisYear';
import type { EngineInputs, YearRow } from './types';

const inputs = (over: Partial<EngineInputsInit> = {}): EngineInputs =>
  withDefaults({
    portfolio: 1_000_000,
    age: 40,
    horizon: 60,
    capeUS: 39.8,
    capeEx: 21.5,
    wUS: 0.6,
    stockShare: 1,
    rBond: 0.02,
    fee: 0,
    floor: 30000,
    ...over,
  });

const ssIncome = (len = 70) => new Array(len).fill(0).map((_, j) => (40 + j >= 67 ? 1800 * 12 * 0.8 : 0));

describe('fixed-return path (section 10)', () => {
  it('is level at tilt 1.00 in every year where H is not clamped', () => {
    const inp = inputs({ fee: 0.001 });
    const res = simulateFixed(inp);
    expect(res.rows.length).toBe(60);
    const t0 = res.rows[0].target;
    const r = res.rows[0].r;
    for (let k = 0; k <= 50; k++) {
      expect(Math.abs(res.rows[k].target - t0)).toBeLessThan(0.005);
      expect(res.rows[k].realReturn).toBe(r);
      expect(res.rows[k].status).toBe('normal');
    }
    // At k = 50 ten years are left and H = 10 is exact: the balance pays exactly ten more level
    // totals, so with H unclamped it would reach 0 at the end.
    expect(Math.abs(res.rows[50].balance * paymentFactor(r, 10) - t0)).toBeLessThan(1e-6);
    // From k = 51 the 10-year minimum clamps H, so spending falls and money is left at the end.
    expect(res.rows[51].target).toBeLessThan(t0 - 1);
    expect(res.rows[59].endBalance).toBeGreaterThan(0);
  });

  it('is level with Social Security as well', () => {
    const res = simulateFixed(inputs({ income: ssIncome() }));
    const t0 = res.rows[0].target;
    expect(t0).toBeCloseTo(47089.04, 2);
    for (let k = 0; k <= 50; k++) expect(Math.abs(res.rows[k].target - t0)).toBeLessThan(0.005);
    expect(res.rows[27].income).toBe(17280);
    expect(res.rows[27].withdrawal).toBeCloseTo(res.rows[27].spend - 17280, 9);
  });

  it('with tilt 1.05 spending is front-loaded', () => {
    const res = simulateFixed(inputs({ tilt: 1.05 }));
    expect(res.rows[1].target).toBeLessThan(res.rows[0].target);
    expect(res.rows[0].target).toBeCloseTo(42249.84 * 1.05, 1);
  });

  it('keeps the base at the floor every year (rule 1.2.0)', () => {
    const res = simulateFixed(inputs({ portfolio: 2_000_000 }));
    for (const row of res.rows) expect(row.base).toBe(30000);
  });

  it('can still grow the base, up to two-thirds of the total', () => {
    // $2M: the total (~$84,500) is high enough that two-thirds of it is above the $30,000 floor
    const res = simulateFixed(inputs({ portfolio: 2_000_000, baseGrowth: 0.04 }));
    expect(res.rows[5].base).toBe(30000 * 1.04 * 1.04 * 1.04 * 1.04 * 1.04);
    let b = 30000;
    for (let k = 0; k < 40; k++) {
      const row = res.rows[k];
      if (k > 0) b = Math.max(b, Math.min(b * 1.04, (2 / 3) * row.total));
      expect(row.base).toBe(b);
      expect(row.bonus).toBe(Math.max(row.total - b, 0));
      expect(row.spend).toBe(row.base + row.bonus);
    }
    expect(res.rows[39].base).toBeCloseTo((2 / 3) * res.rows[39].total, 6);
  });

  it('year 0 of the path equals thisYear()', () => {
    const inp = inputs({ income: ssIncome(), fee: 0.001, oneOff: [0, 0, -20000] });
    const ty = thisYear(inp);
    const row = simulateFixed(inp).rows[0];
    expect(row.target).toBe(ty.target);
    expect(row.pv).toBe(ty.pv);
    expect(row.spend).toBe(ty.spend);
    expect(row.withdrawal).toBe(ty.withdrawal);
  });
});

describe('shock rule on a supplied path', () => {
  const real = [0.05, -0.25, 0.1, -0.35, 0.05, 0.05, -0.36, -0.22, 0.05, 0.05, 0.05];
  // These tests switch the shock rule on as 'cliff' (all or nothing) unless they say otherwise.
  const run = (over: Partial<EngineInputsInit> = {}, inflation?: number[], r = real) => {
    const inp = inputs({ horizon: r.length, ...over, shock: { enabled: true, variant: 'cliff', ...(over.shock ?? {}) } });
    return simulateSupplied(inp, suppliedPath(inp, { portfolioReal: r, inflation }));
  };

  it('is off by default (rule 1.0.0)', () => {
    const inp = inputs({ horizon: real.length });
    const rows = simulateSupplied(inp, suppliedPath(inp, { portfolioReal: real })).rows;
    expect(rows.every((x) => x.status === 'normal' && x.spend === x.base + x.bonus)).toBe(true);
  });

  it('switched on, the default variant is graduated', () => {
    const inp = inputs({ horizon: real.length, shock: { enabled: true } });
    const rows = simulateSupplied(inp, suppliedPath(inp, { portfolioReal: real })).rows;
    expect(rows.map((x) => x.status)).toEqual([
      'normal', 'normal', 'shock', 'normal', 'shock', 'recovery', 'normal', 'shock', 'shock', 'normal', 'normal',
    ]);
    expect(rows[2].bonusShare).toBeCloseTo(0.25, 12); // after -25%
    expect(rows[4].bonusShare).toBe(0); // after -35%
    expect(rows[5].bonusShare).toBe(0.5); // the year after -35%
    expect(rows[8].bonusShare).toBeCloseTo(0.4, 12); // after -22% (0.4) with -36% the year before (0.5): the smaller wins
  });

  it('shock after -25%, recovery after -35%, shock over recovery', () => {
    const rows = run().rows;
    expect(rows.map((x) => x.status)).toEqual([
      'normal', // k0: no history
      'normal', // k1: +5%
      'shock', // k2: after -25%
      'normal', // k3: after +10%; -25% is not deep
      'shock', // k4: after -35%
      'recovery', // k5: two years after -35%
      'normal',
      'shock', // k7: after -36%
      'shock', // k8: after -22% (and -36% the year before): the shock wins
      'normal', // k9: -22% is not deep
      'normal',
    ]);
    for (const x of rows) {
      if (x.status === 'shock') expect(x.spend).toBe(x.base);
      if (x.status === 'recovery') expect(x.spend).toBe(x.base + 0.5 * x.bonus);
      if (x.status === 'normal') expect(x.spend).toBe(x.base + x.bonus);
    }
  });

  it('the base still updates in shock years', () => {
    const rows = run({ baseGrowth: 0.04 }).rows;
    expect(rows[2].base).not.toBe(rows[1].base);
  });

  it('nominal vs real basis', () => {
    const r = [0.05, -0.22, 0.05];
    const infl = [0.05, 0.05, 0.05];
    // real -22% with 5% inflation is nominal -18.1%
    expect(run({ shock: { basis: 'nominal' } }, infl, r).rows[2].status).toBe('normal');
    expect(run({ shock: { basis: 'real' } }, infl, r).rows[2].status).toBe('shock');
    expect(run({}, infl, r).rows[1].nominalReturn).toBeCloseTo(0.78 * 1.05 - 1, 12);
  });

  it('is off when the floor is 0', () => {
    expect(run({ floor: 0 }).rows.every((x) => x.status === 'normal' && x.base === 0)).toBe(true);
  });

  it('cliff-drawdown needs the balance 20% below its earlier peak', () => {
    const dd = { shock: { variant: 'cliff-drawdown' as const } };
    // A 21% fall from last year's start balance always leaves the balance more than 20% below
    // it (the withdrawal only lowers it further), so the plain shock is the same as 'cliff'.
    const r = [0.0, -0.21, 0.0];
    expect(run({}, undefined, r).rows[2].status).toBe('shock');
    expect(run(dd, undefined, r).rows[2].status).toBe('shock');
    // Money arriving before the fall keeps the balance above 80% of the earlier peak.
    // (-0.21, not -0.20: with zero inflation the nominal return of a real -0.20 is
    // (1 - 0.2) * 1 - 1 = -0.19999999999999996, which is not a 20% fall.)
    const gift = { oneOff: [0, 500000] };
    expect(run(gift, undefined, r).rows[2].status).toBe('shock');
    expect(run({ ...gift, ...dd }, undefined, r).rows[2].status).toBe('normal');
    // A recovery year after a strong rebound: back above 80% of the peak, so no recovery.
    const r3 = [0.0, -0.35, 0.8, 0.0];
    expect(run({}, undefined, r3).rows.map((x) => x.status).slice(2)).toEqual(['shock', 'recovery']);
    expect(run(dd, undefined, r3).rows.map((x) => x.status).slice(2)).toEqual(['shock', 'normal']);
  });

  it('January mode: year 0 uses the plan\'s last-year values', () => {
    const r = [0.05, 0.05, 0.05];
    const a = run({ basePrev: 31000, retPrev: -0.25, retPrev2: 0.1, baseGrowth: 0.04 }, undefined, r).rows;
    expect(a[0].status).toBe('shock');
    expect(a[0].base).toBe(31000 * 1.04);
    expect(a[0].spend).toBe(a[0].base);
    // retPrev2 in year 1 is the plan's retPrev: -25% is not deep, so normal
    expect(a[1].status).toBe('normal');
    const b = run({ basePrev: 31000, retPrev: 0.1, retPrev2: -0.4 }, undefined, r).rows;
    expect(b[0].status).toBe('recovery');
    const c = run({ retPrev: -0.32 }, undefined, r).rows;
    expect(c[0].status).toBe('shock');
    expect(c[0].base).toBe(30000);
    expect(c[1].status).toBe('recovery');
  });
});

describe('failure and shortfall accounting', () => {
  it('a path that runs out fails, continues at balance 0 and spends outside income', () => {
    const inp = inputs({ portfolio: 100000, horizon: 12, income: new Array(30).fill(5000) });
    const rows = simulateSupplied(inp, suppliedPath(inp, { portfolioReal: new Array(12).fill(-0.5) })).rows;
    expect(rows.length).toBe(12);
    const firstFail = rows.findIndex((x) => x.failed);
    expect(firstFail).toBeGreaterThan(0);
    const after = rows.slice(firstFail);
    for (const x of after) expect(x.failed).toBe(true);
    for (const x of after.slice(1)) {
      expect(x.balance).toBe(0);
      expect(x.withdrawal).toBe(0);
      expect(x.spendActual).toBe(5000);
      expect(x.shortfall).toBe(x.spend - 5000);
    }
    for (const x of rows) {
      expect(x.spendActual).toBe(x.spend - x.shortfall);
      expect(x.shortfall).toBe(x.spend - x.income - x.oneOff - x.withdrawal);
    }
  });

  it('with the floor off it cannot fail, but reports running out', () => {
    const inp = inputs({ portfolio: 100000, horizon: 12, floor: 0 });
    const res = simulateSupplied(inp, suppliedPath(inp, { portfolioReal: new Array(12).fill(-0.6) }));
    expect(res.failed).toBe(false);
    // the combined rule amortises, so it only runs out if the balance is wiped; here it never is
    expect(res.rows.every((x) => x.shortfall === 0)).toBe(true);
    // future income counted in W but not yet received is not spent (rule 1.3.0; before, year 0 planned
    // more than the 10,000 there was and the money ran out at once)
    const income = new Array(40).fill(0).map((_, j) => (j >= 5 ? 50000 : 0));
    const inp2 = inputs({ portfolio: 10000, horizon: 30, floor: 0, income });
    const res2 = simulateSupplied(inp2, suppliedPath(inp2, { portfolioReal: new Array(30).fill(0) }));
    expect(res2.rows[0].spend).toBeGreaterThan(2000);
    expect(res2.rows[0].spend).toBeLessThan(2500);
    expect(res2.failed).toBe(false);
    expect(res2.ranOut).toBe(false);
    // A cost larger than the whole portfolio: the unpaid part of a cost is not spending, so
    // spending stays at 0 or above and a plan with no floor does not fail; it runs out (rule 1.0.0,
    // spec section 9; before 1.0.0 spendActual went negative and the year counted as a failure).
    const inp3 = inputs({ portfolio: 100000, horizon: 12, floor: 0, oneOff: [0, 0, -1e6] });
    const res3 = simulateSupplied(inp3, suppliedPath(inp3, { portfolioReal: new Array(12).fill(0) }));
    expect(res3.rows.every((x) => x.spendActual >= 0)).toBe(true);
    expect(res3.rows[2].ranOut).toBe(true);
    expect(res3.failed).toBe(false);
    expect(res3.ranOut).toBe(true);
    // With outside income the cost takes that too. Nothing is there to spend, so nothing is planned,
    // although later income is still to come (rule 1.3.0); only a floor is planned and not paid.
    const inp4 = inputs({ portfolio: 100000, horizon: 12, floor: 0, income: new Array(30).fill(120000), oneOff: [0, 0, -1e6] });
    const r4 = simulateSupplied(inp4, suppliedPath(inp4, { portfolioReal: new Array(12).fill(0) })).rows;
    expect(r4[2].spend).toBe(0);
    expect(r4[2].spendActual).toBe(0);
    expect(r4[2].failed).toBe(false);
    expect(r4[2].ranOut).toBe(true);
    const inp5 = { ...inp4, floor: 5000 };
    const r5 = simulateSupplied(inp5, suppliedPath(inp5, { portfolioReal: new Array(12).fill(0) })).rows;
    expect(r5[2].spend).toBe(5000);
    expect(r5[2].spendActual).toBe(0);
    expect(r5[2].shortfall).toBe(5000);
    expect(r5[2].failed).toBe(true);
  });

  it('one-offs: a gift arriving lowers the withdrawal, a cost raises it', () => {
    const inp = inputs({ horizon: 12, oneOff: [50000, -20000] });
    const rows = simulateSupplied(inp, suppliedPath(inp, { portfolioReal: new Array(12).fill(0.03) })).rows;
    expect(rows[0].withdrawal).toBeCloseTo(rows[0].spend - 50000, 9);
    expect(rows[1].withdrawal).toBeCloseTo(rows[1].spend + 20000, 9);
    expect(rows[1].endBalance).toBeCloseTo((rows[1].balance - rows[1].withdrawal) * 1.03, 6);
  });
});

describe('comparison rules on a small hand-computed path', () => {
  const real = [0.1, -0.2, 0.05];
  const infl = [0.03, 0.02, 0.01];
  const inp = inputs({ portfolio: 1000, horizon: 3, income: [5, 5, 5], floor: 0 });
  const path = suppliedPath(inp, { portfolioReal: real, inflation: infl });
  const run = (rule: Rule<unknown>, i: EngineInputs = inp) => simulateSupplied(i, path, { rule }).rows;
  const ws = (rows: YearRow[]) => rows.map((x) => x.withdrawal);

  it('fixed: 4% of the first balance every year', () => {
    const rows = run(fixedRule() as Rule<unknown>);
    expect(ws(rows)).toEqual([40, 40, 40]);
    expect(rows[0].endBalance).toBeCloseTo(960 * 1.1, 9);
    expect(rows[1].endBalance).toBeCloseTo((1056 - 40) * 0.8, 9);
    expect(rows[0].spendActual).toBe(45);
  });

  it('vanguard: 4% of balance within +5% / -2.5% of last year', () => {
    const w = ws(run(vanguardRule() as Rule<unknown>));
    expect(w[0]).toBe(40);
    expect(w[1]).toBeCloseTo(42, 9); // 42.24 capped at 40 * 1.05
    expect(w[2]).toBeCloseTo(40.95, 9); // 4% of 811.2 = 32.45, floored at 42 * 0.975
  });

  it('guyton-klinger: inflation rule, freeze after a losing year, capital preservation', () => {
    const noFinal = run(gkRule({ noCutFinalYears: 0 }) as Rule<unknown>);
    const w = ws(noFinal);
    expect(w[0]).toBe(40);
    expect(w[1]).toBeCloseTo(40, 9); // inflation 3% is under the cap: same real amount
    // year 2: last nominal return 0.8 * 1.02 - 1 < 0 and 40 / 812.8 > 4%: frozen, real value falls
    const frozen = 40 / 1.02;
    expect(frozen / 812.8).toBeGreaterThan(1.2 * 0.04);
    expect(w[2]).toBeCloseTo(frozen * 0.9, 9);
    // the default skips the cut while H0 - k <= 15
    expect(ws(run(gkRule() as Rule<unknown>))[2]).toBeCloseTo(frozen, 9);
  });

  it('guyton-klinger: prosperity raise, inflation cap and deflation', () => {
    const i2 = inputs({ portfolio: 1000, horizon: 2, floor: 0 });
    const second = (inflation: number[], real: number[], p: Record<string, number | null> = {}) =>
      simulateSupplied(i2, suppliedPath(i2, { portfolioReal: real, inflation }), { rule: gkRule(p) as Rule<unknown> }).rows[1]
        .withdrawal;
    // prosperity: 40 / 1440 is below 80% of 4%, so +10%
    expect(second([0, 0], [0.5, 0])).toBeCloseTo(44, 9);
    // default (2006 rules, no cap): the nominal amount follows CPI, the real amount is unchanged
    expect(second([0.08, 0], [0, 0])).toBe((40 * (1 + 0.08)) / (1 + 0.08));
    // Guyton 2004 variant: the rise is capped at 6%, so 8% inflation lowers the real amount
    expect(second([0.08, 0], [0, 0], { inflationCap: 0.06 })).toBeCloseTo((40 * 1.06) / 1.08, 9);
    expect(second([0.05, 0], [0, 0], { inflationCap: 0.06 })).toBe((40 * (1 + 0.05)) / (1 + 0.05));
    // deflation: the nominal amount follows CPI down, real unchanged, with or without the cap
    expect(second([-0.02, 0], [0, 0])).toBe((40 * (1 - 0.02)) / (1 - 0.02));
    expect(second([-0.02, 0], [0, 0], { inflationCap: 0.06 })).toBe((40 * (1 - 0.02)) / (1 - 0.02));
    // no freeze in a deflation year, even after a loss with the rate above its start (adj <= 0)
    expect(second([-0.02, 0], [-0.1, 0])).toBe((40 * (1 - 0.02)) / (1 - 0.02));
    // a loss with inflation and the rate above its start: frozen (no rise), real value falls
    expect(second([0.03, 0], [-0.1, 0])).toBeCloseTo(40 / 1.03, 9);
    // null in ruleParams means "no cap"
    expect(second([0.08, 0], [0, 0], { inflationCap: null })).toBe((40 * (1 + 0.08)) / (1 + 0.08));
  });

  it('vpw: payment rate to age 100 from the younger age, capped at 10%', () => {
    const g = 0.05;
    const rateFor = (n: number) => g / ((1 - (1 + g) ** -n) * (1 + g));
    // age 40: n = 60, whatever the plan horizon (3 years here)
    const rows = run(vpwRule() as Rule<unknown>);
    expect(rows[0].withdrawal).toBe(1000 * Math.min(rateFor(60), 0.1));
    expect(rows[1].withdrawal).toBe(rows[1].balance * rateFor(59));
    expect(rows[2].endBalance).toBeGreaterThan(0);
    // age 95: n = 5, the rate (about 22%) is capped at 10%
    expect(rateFor(5)).toBeGreaterThan(0.2);
    const old = inputs({ portfolio: 1000, horizon: 10, age: 95, floor: 0 });
    const oldRows = simulateSupplied(old, suppliedPath(old, { portfolioReal: new Array(10).fill(0) }), {
      rule: vpwRule() as Rule<unknown>,
    }).rows;
    expect(oldRows[0].withdrawal).toBe(1000 * 0.1);
    expect(oldRows[9].withdrawal).toBeCloseTo(1000 * 0.9 ** 9 * 0.1, 9); // age 104: n = 1, still capped
    // the cap binds from 13 years left with 100% stocks (10.1% at n = 13, 9.4% at n = 14)
    expect(rateFor(13)).toBeGreaterThan(0.1);
    expect(rateFor(14)).toBeLessThan(0.1);
    // two people: the younger person's age sets n
    const couple = inputs({ portfolio: 1000, horizon: 30, age: 70, youngerAge: 60, floor: 0 });
    const first = (rule: Rule<unknown>) =>
      simulateSupplied(couple, suppliedPath(couple, { portfolioReal: [0] }), { rule }).rows[0].withdrawal;
    expect(first(vpwRule() as Rule<unknown>)).toBe(1000 * rateFor(40));
    // g = 0: rate = 1 / n
    expect(first(vpwRule({ stockGrowth: 0, bondGrowth: 0 }) as Rule<unknown>)).toBe(1000 * (1 / 40));
    // toAge and maxRate are parameters
    expect(first(vpwRule({ toAge: 90, maxRate: 0.2 }) as Rule<unknown>)).toBe(1000 * Math.min(rateFor(30), 0.2));
  });

  it('a comparison rule fails when it cannot pay its own amount; one-offs go to the portfolio', () => {
    const i3 = inputs({ portfolio: 100, horizon: 3, oneOff: [0, 10, 0], floor: 0 });
    const rows = simulateSupplied(i3, suppliedPath(i3, { portfolioReal: [-0.5, -0.5, -0.5] }), {
      rule: fixedRule({ rate: 0.4 }) as Rule<unknown>,
    }).rows;
    expect(rows[0].withdrawal).toBe(40);
    expect(rows[0].endBalance).toBe(30);
    expect(rows[1].withdrawal).toBe(40); // 30 + 10 available
    expect(rows[1].failed).toBe(false);
    expect(rows[1].endBalance).toBe(0);
    expect(rows[2].withdrawal).toBe(0);
    expect(rows[2].failed).toBe(true);
  });

  it('the harness runs any rule object', () => {
    const constant: Rule<{ n: number }> = {
      name: 'constant',
      mode: 'spend',
      init: () => ({ n: 0 }),
      step: (_ctx, s) => ({
        decision: { mode: 'spend', spend: 100, pv: 0, wealth: 0, factor: 0, arrival: null, target: 100, total: 100, base: 100, bonus: 0, status: 'normal', bonusShare: 1 },
        state: { n: s.n + 1 },
      }),
    };
    const res = simulateSupplied(inp, path, { rule: constant as Rule<unknown> });
    expect(res.rule).toBe('constant');
    expect(res.rows.map((x) => x.spendActual)).toEqual([100, 100, 100]);
  });
});

describe('return estimate in the simulation', () => {
  it('fixed path real return equals r including the fee and no haircut', () => {
    const inp = inputs({ fee: 0.002, haircut: 0.01 });
    const r = estimateReturn({ capeUS: 39.8, capeEx: 21.5, wUS: 0.6, stockShare: 1, rBond: 0.02, fee: 0.002, returnOverride: null }).r;
    expect(simulateFixed(inp).rows[3].realReturn).toBe(r);
  });
  it('supplied market returns use the mix, fee and haircut', () => {
    const inp = inputs({ fee: 0.001, haircut: 0.01, stockShare: 0.8, horizon: 1 });
    const res = simulateSupplied(inp, suppliedPath(inp, { usStock: [0.1], exUsStock: [0.05], bond: [0.02] }));
    expect(res.rows[0].realReturn).toBe(0.8 * (0.6 * 0.1 + (1 - 0.6) * 0.05) + (1 - 0.8) * 0.02 - 0.001 - 0.01);
  });
});
