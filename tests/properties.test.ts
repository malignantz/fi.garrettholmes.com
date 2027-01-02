// Independent review, 2026-12-31: properties the rule must have on the shipped data, the published
// default-plan figures through the plan layer, edge inputs, and handler fidelity.
//
// The pinned figures below were reproduced by a separate script written from docs/spec/rule-v1.md
// alone (it read only returns.json and defaults.json, not the engine or research/rule.py). They match
// docs/research/claims-check.md ("After the rule was frozen"), the spec's section 8 table and D36.
// Rule 1.1.0 (limit on cuts of 25%, on by default) changed the floor-touch counts without Social
// Security and the largest cut; those figures come from research/claims_check.py ("Rule 1.1.0") and
// research B5, and the rule 1.0.0 figures are kept below with the limit switched off.
// Market values are pinned (39.8 / 21.5, bond 0.02) as in every engine test: never defaults.json.
import { describe, expect, it } from 'vitest';
import {
  defaultPlan,
  parseMarketDefaults,
  planCompare,
  planPortfolioForFloor,
  planReplay,
  planSafeFloor,
  planSimulate,
  planThisYear,
  resolveFloor,
  sanitizePlan,
  sensitivity,
} from '../src/engine';
import type { Plan, ReturnsData } from '../src/engine';
import { createHandler } from '../src/lib/worker/handler';
import returns from '../src/data/returns.json';

const data = returns as unknown as ReturnsData;
const dv = (value: number, asOf: string) => ({ value, asOf, source: 'test', url: '', note: null });
const PINNED = parseMarketDefaults({
  asOf: '2026-12-31',
  capeUS: dv(39.8, '2026-02'),
  capeEx: dv(21.5, '2026-08'),
  bondRealReturn: dv(0.02, '2026-12'),
  lastYearInflation: { ...dv(0.03, '2026-12'), year: 2026 },
}).defaults;

const plan = (edit: (p: Plan) => void = () => {}): Plan => {
  const p = defaultPlan(2027, PINNED);
  edit(p);
  return p;
};
const noSS = (p: Plan) => {
  p.socialSecurity.person1 = { ...p.socialSecurity.person1, mode: 'none' };
};
const fixedFloor = (F: number) => (p: Plan) => {
  p.floorOn = true;
  p.floorFollowsPortfolio = false;
  p.floor = F;
};
const failing = (p: Plan): number[] => planSimulate(p, data).risk.failed.map((f) => f.startYear as number);
const isSubset = (a: number[], b: number[]) => a.every((x) => b.includes(x));
const cents = (x: number) => Math.round(x * 100) / 100;
const limitOff = (p: Plan) => {
  p.cutLimit = { ...p.cutLimit, on: false };
};

describe('published default-plan figures, through the plan layer (shock rule off, fee 0.10%, limit on cuts 25%)', () => {
  it('first-year totals $46,425.69 with Social Security and $41,489.02 without', () => {
    expect(cents(planThisYear(plan()).result.total)).toBe(46425.69);
    expect(cents(planThisYear(plan(noSS)).result.total)).toBe(41489.02);
  });

  it('with Social Security: no failures, 23 start years touch the floor (84 years), largest cut 25.0% (first in the 1881 start, 1932)', () => {
    const sim = planSimulate(plan(), data);
    expect(sim.historical.windows).toBe(81);
    expect(sim.risk.failed).toEqual([]);
    expect(sim.risk.floorTouches.length).toBe(23);
    expect(sim.risk.floorYears).toBe(84);
    const cut = sim.risk.largestCut!;
    expect(Math.round(cut.share * 1000) / 10).toBe(25.0);
    expect(cut.startYear).toBe(1881);
    expect(cut.startYear! + cut.k).toBe(1932);
  });

  it('rule 1.0.0 (limit off), with Social Security: largest cut 39.0% (1951 start, 2009), the same failures and floor-years', () => {
    const sim = planSimulate(plan(limitOff), data);
    expect(sim.risk.failed).toEqual([]);
    expect(sim.risk.floorTouches.length).toBe(23);
    expect(sim.risk.floorYears).toBe(84);
    const cut = sim.risk.largestCut!;
    expect(Math.round(cut.share * 1000) / 10).toBe(39.0);
    expect(cut.startYear).toBe(1951);
    expect(cut.startYear! + cut.k).toBe(2009);
  });

  it('without Social Security: fails in 1906 and 1907, 41 start years touch the floor (458 years); 42 (462) with the limit off', () => {
    const sim = planSimulate(plan(noSS), data);
    expect(sim.risk.failed.map((f) => f.startYear)).toEqual([1906, 1907]);
    expect(sim.risk.floorTouches.length).toBe(41);
    expect(sim.risk.floorYears).toBe(458);
    const off = planSimulate(plan((p) => { noSS(p); limitOff(p); }), data);
    expect(off.risk.failed.map((f) => f.startYear)).toEqual([1906, 1907]);
    expect(off.risk.floorTouches.length).toBe(42);
    expect(off.risk.floorYears).toBe(462);
  });

  it('limit on cuts at 5%: 12 start years fail and the highest floor falls to $17,200; at 10%, none fail (research B5)', () => {
    const at = (d: number) => (p: Plan) => (p.cutLimit = { on: true, maxCut: d });
    expect(failing(plan(at(0.05))).length).toBe(12);
    expect(planSafeFloor(plan(at(0.05)), data).value).toBe(17200);
    expect(failing(plan(at(0.1)))).toEqual([]);
    expect(planSafeFloor(plan(at(0.1)), data).value).toBe(31200);
  });

  it('highest floor that never failed: $31,500 (SS), $28,300 (no SS), $31,600 graduated, $26,100 at haircut 1 point', () => {
    expect(planSafeFloor(plan(), data).value).toBe(31500);
    expect(planSafeFloor(plan(limitOff), data).value).toBe(31500);
    expect(planSafeFloor(plan((p) => { noSS(p); limitOff(p); }), data).value).toBe(28300);
    expect(planSafeFloor(plan(noSS), data).value).toBe(28300);
    expect(planSafeFloor(plan((p) => (p.shock = { ...p.shock, on: true })), data).value).toBe(31600);
    expect(planSafeFloor(plan((p) => (p.haircut = 0.01)), data).value).toBe(26100);
  });

  it('portfolio needed for a $30,000 floor: $945,000', () => {
    expect(planPortfolioForFloor(plan(), data, 30000).value).toBe(945000);
  });

  it('fixed 4% fails in 13 start years, with or without Social Security', () => {
    const want = [1899, 1902, 1905, 1906, 1907, 1909, 1910, 1911, 1912, 1913, 1914, 1916, 1929];
    for (const p of [plan(), plan(noSS)]) {
      const fixed = planCompare(p, data, { rate: 0.04, rules: ['fixed'] })[0];
      expect(fixed.summary.failedStartYears).toEqual(want);
    }
  });

  it('tilt 105% fails in 1 start year and 110% in 5 (D36), with the limit on or off', () => {
    for (const lim of [(_p: Plan) => {}, limitOff]) {
      expect(failing(plan((p) => { lim(p); p.tilt = 1.05; }))).toEqual([1906]);
      expect(failing(plan((p) => { lim(p); p.tilt = 1.1; }))).toEqual([1899, 1901, 1902, 1906, 1907]);
    }
  });

  it('with the shock rule on (graduated) the limit does not stop the shock rule\'s cut: 84.1% with or without it', () => {
    for (const lim of [(_p: Plan) => {}, limitOff]) {
      const cut = planSimulate(plan((p) => { lim(p); p.shock = { ...p.shock, on: true }; }), data).risk.largestCut!;
      expect(Math.round(cut.share * 1000) / 10).toBe(84.1);
    }
  });
});

describe('properties on the shipped data', () => {
  it('a higher floor never removes a failing start year', () => {
    for (const edit of [() => {}, noSS]) {
      let prev: number[] = [];
      for (let F = 24000; F <= 36000; F += 1000) {
        const now = failing(plan((p) => {
          edit(p);
          fixedFloor(F)(p);
        }));
        expect(isSubset(prev, now), `floor ${F}`).toBe(true);
        prev = now;
      }
    }
  });

  it('a larger portfolio never lowers first-year spending and never adds a failing start year', () => {
    let prevSpend = -Infinity;
    let prevFail: number[] | null = null;
    for (const P of [0, 250_000, 500_000, 800_000, 900_000, 1_000_000, 1_200_000, 2_000_000]) {
      const p = plan((q) => {
        q.portfolio = P;
        fixedFloor(30000)(q);
      });
      const spend = planThisYear(p).result.spend;
      expect(spend).toBeGreaterThanOrEqual(prevSpend);
      prevSpend = spend;
      const f = failing(p);
      if (prevFail) expect(isSubset(f, prevFail), `portfolio ${P}`).toBe(true);
      prevFail = f;
    }
  });

  it('a larger haircut never removes a failing start year and never raises the highest floor', () => {
    let prevFail: number[] = [];
    let prevFloor = Infinity;
    for (const h of [0, 0.005, 0.01, 0.015, 0.02]) {
      const p = plan((q) => (q.haircut = h));
      const f = failing(p);
      expect(isSubset(prevFail, f), `haircut ${h}`).toBe(true);
      prevFail = f;
      const floor = planSafeFloor(p, data).value!;
      expect(floor).toBeLessThanOrEqual(prevFloor);
      prevFloor = floor;
    }
  });

  it('counting more of Social Security never adds a failing start year', () => {
    let prev: number[] | null = null;
    for (const share of [0, 0.4, 0.8, 1]) {
      const f = failing(plan((p) => (p.socialSecurity.person1 = { ...p.socialSecurity.person1, countedShare: share })));
      if (prev) expect(isSubset(f, prev)).toBe(true);
      prev = f;
    }
  });

  it('the highest-floor answer never fails, and $100 more fails (SS on/off, shock off/graduated/cliff)', () => {
    const setups: ((p: Plan) => void)[] = [
      () => {},
      noSS,
      (p) => (p.shock = { ...p.shock, on: true }),
      (p) => {
        noSS(p);
        p.shock = { ...p.shock, on: true, variant: 'cliff' };
      },
    ];
    for (const edit of setups) {
      const res = planSafeFloor(plan(edit), data);
      expect(res.atUpperBound).toBe(false);
      expect(res.startYearsTested).toBe(81);
      const v = res.value!;
      expect(failing(plan((p) => { edit(p); fixedFloor(v)(p); }))).toEqual([]);
      expect(failing(plan((p) => { edit(p); fixedFloor(v + 100)(p); })).length).toBeGreaterThan(0);
    }
  });

  it('the portfolio-needed answer never fails, and $1,000 less fails', () => {
    for (const [edit, F] of [[() => {}, 30000], [noSS, 30000], [() => {}, 50000]] as const) {
      const res = planPortfolioForFloor(plan(edit), data, F);
      const v = res.value!;
      expect(v % 1000).toBe(0);
      const at = (P: number) => failing(plan((p) => { edit(p); p.portfolio = P; fixedFloor(F)(p); }));
      expect(at(v)).toEqual([]);
      expect(at(v - 1000).length).toBeGreaterThan(0);
    }
  });

  it('with the shock rule off, planned spending is max(target, floor, the limit on cuts stopped at the money) in every year', () => {
    // Rule 1.1.0: spend = max(target, F, min((1 - d) x last year's planned spending, A)) with
    // A = max(P + income + one-off, 0); the first year pays max(target, F). The base only labels it.
    const setups: [Plan, number | null][] = [
      [plan(), 0.25],
      [plan(noSS), 0.25],
      [plan((q) => (q.tilt = 1.1)), 0.25],
      [plan((q) => { noSS(q); q.cutLimit = { on: true, maxCut: 0.05 }; }), 0.05],
      [plan(limitOff), null],
    ];
    for (const [p, d] of setups) {
      const sim = planSimulate(p, data);
      const F = sim.inputs.floor;
      for (const path of sim.historical.paths) {
        path.rows.forEach((r, k) => {
          let want = Math.max(r.target, F);
          if (k > 0 && d !== null) {
            const A = Math.max(r.balance + r.income + r.oneOff, 0);
            want = Math.max(want, Math.min((1 - d) * path.rows[k - 1].spend, A));
          }
          expect(Math.abs(r.spend - want)).toBeLessThan(1e-6);
          expect(Math.abs(r.spend - Math.max(r.total, F))).toBeLessThan(1e-6);
          expect(r.base).toBeGreaterThanOrEqual(F);
          expect(r.base).toBeLessThanOrEqual(r.spend + 1e-9);
          // Actual spending falls by more than the limit only when the money stops it: a year paid in
          // full after a year paid in full never falls by more than d.
          const prev = k > 0 ? path.rows[k - 1] : null;
          if (prev && d !== null && prev.spendActual > 0 && Math.abs(prev.spendActual - prev.spend) < 0.005 && !r.ranOut) {
            const stopped = r.spend < (1 - d) * prev.spend - 1e-6;
            if (!stopped) expect(1 - r.spendActual / prev.spendActual).toBeLessThanOrEqual(d + 1e-9);
            else expect(r.spend).toBeCloseTo(Math.max(r.balance + r.income + r.oneOff, 0), 6);
          }
        });
      }
    }
  });

  it('with the shock rule on, spending never falls below the base or the floor', () => {
    for (const variant of ['graduated', 'cliff'] as const) {
      const sim = planSimulate(plan((p) => (p.shock = { ...p.shock, on: true, variant })), data);
      for (const path of sim.historical.paths) {
        for (const r of path.rows) {
          expect(r.spend).toBeGreaterThanOrEqual(r.base - 1e-9);
          expect(r.base).toBeGreaterThanOrEqual(sim.inputs.floor);
          expect(r.spend).toBeLessThanOrEqual(r.base + r.bonus + 1e-9);
        }
      }
    }
  });
});

describe('edge inputs give finite, consistent results', () => {
  const edges: [string, (p: Plan) => void][] = [
    ['age equal to the plan-to age', (p) => (p.person1 = { age: 100, planToAge: 100 })],
    ['zero portfolio, floor following it', (p) => (p.portfolio = 0)],
    ['zero portfolio, fixed floor', (p) => { p.portfolio = 0; fixedFloor(30000)(p); }],
    ['floor switched on at $0, shock on', (p) => { fixedFloor(0)(p); p.shock = { ...p.shock, on: true }; }],
    ['floor above what is affordable', fixedFloor(200000)],
    ['100% bonds', (p) => (p.stockShare = 0)],
    ['fee larger than the return', (p) => { p.returnOverride = 0.02; p.fee = 0.03; }],
    ['assumed return exactly 0', (p) => { p.returnOverride = 0.02; p.fee = 0.02; }],
    ['negative assumed return', (p) => { p.stockShare = 0; p.bondReturn = -0.03; p.fee = 0.03; }],
    ['horizon past the data (18 to 120)', (p) => (p.person1 = { age: 18, planToAge: 120 })],
    ['second person older', (p) => {
      p.person1 = { age: 50, planToAge: 95 };
      p.person2 = { age: 70, planToAge: 100 };
      p.socialSecurity.person2 = { mode: 'known', monthlyBenefitAtClaim: 1500, claimAge: 66, countedShare: 0.8 };
    }],
    ['second person younger', (p) => {
      p.person1 = { age: 70, planToAge: 95 };
      p.person2 = { age: 45, planToAge: 100 };
      p.socialSecurity.person2 = { mode: 'known', monthlyBenefitAtClaim: 1500, claimAge: 70, countedShare: 0.8 };
    }],
    ['Social Security already started (age 75, claimed at 67)', (p) => (p.person1 = { age: 75, planToAge: 100 })],
    ['one-off cost larger than everything', (p) => (p.oneOffs = [{ label: 'x', amount: -5e6, year: 2030 }])],
    ['one-off cost now, floor off', (p) => { p.floorOn = false; p.oneOffs = [{ label: 'x', amount: -5e6, year: 2027 }]; }],
    ['a recurring cost', (p) => (p.otherIncome = [{ label: 'rent', amount: -20000, person: 1, startAge: 40, endAge: null, countedShare: 1 }])],
    ['January mode after two deep falls, real basis, shock on', (p) => {
      p.january = { lastYearBase: 31000, lastYearInflation: 0.03, lastYearReturn: -0.35, returnYearBefore: -0.4, inflationYearBefore: null, peakBalance: 2e6, lastYearSpend: 50000, lastYearPlanned: 52000 };
      p.shock = { ...p.shock, on: true, basis: 'real' };
    }],
  ];
  const finite = (x: unknown): boolean => {
    if (typeof x === 'number') return Number.isFinite(x);
    if (Array.isArray(x)) return x.every(finite);
    if (x && typeof x === 'object') return Object.entries(x).every(([k, v]) => k === 'minSpend' || finite(v));
    return true;
  };
  for (const [name, edit] of edges) {
    it(name, () => {
      const { plan: p } = sanitizePlan(JSON.parse(JSON.stringify(plan(edit))), 2027);
      const t = planThisYear(p);
      expect(finite(t.result)).toBe(true);
      expect(t.result.spend).toBeGreaterThanOrEqual(t.floor);
      const sim = planSimulate(p, data);
      expect(finite(sim.risk) && finite(sim.percentiles) && finite(sim.fixed.rows) && finite(sim.endBalances)).toBe(true);
      expect(sim.historical.windows).toBeGreaterThanOrEqual(20);
      for (const path of sim.historical.paths) {
        expect(path.rows.length).toBe(sim.inputs.horizon);
        for (const r of path.rows) {
          expect(finite(r)).toBe(true);
          expect(r.spendActual).toBeGreaterThanOrEqual(0);
          expect(r.endBalance).toBeGreaterThanOrEqual(0);
          if (!(sim.inputs.floor > 0)) expect(r.failed).toBe(false);
          if (r.failed) expect(r.ranOut).toBe(true);
        }
      }
      expect(finite(planCompare(p, data, { rate: 0.04 }).map((c) => c.summary))).toBe(true);
      expect(finite(planReplay(p, data, 2000))).toBe(true);
      expect(finite(sensitivity(p))).toBe(true);
      const sf = planSafeFloor(p, data);
      if (sf.value !== null && !sf.atUpperBound) {
        expect(failing({ ...p, floorOn: true, floorFollowsPortfolio: false, floor: sf.value })).toEqual([]);
      }
    });
  }
});

describe('the worker handler passes every plan field through', () => {
  // Every field away from its default, all inside the ranges the page offers.
  const full = plan((p) => {
    p.portfolio = 1_750_000;
    p.person1 = { age: 58, planToAge: 97 };
    p.person2 = { age: 55, planToAge: 99 };
    p.usShare = 0.7;
    p.stockShare = 0.8;
    p.capeUS = 30;
    p.capeEx = 15;
    p.returnOverride = 0.045;
    p.bondReturn = 0.015;
    p.fee = 0.004;
    p.floorOn = true;
    p.floorFollowsPortfolio = false;
    p.floor = 52_000;
    p.floorShare = 0.025;
    p.tilt = 1.05;
    p.shock = { on: true, variant: 'cliff', basis: 'real', bunker: 0.25, deep: 0.35, recoveryShare: 0.4 };
    p.haircut = 0.005;
    p.taxRate = 0.15;
    p.socialSecurity = {
      person1: { mode: 'known', monthlyBenefitAtClaim: 2600, claimAge: 68, countedShare: 0.7, savingsRate: 0.25 },
      person2: { mode: 'known', monthlyBenefitAtClaim: 1400, claimAge: 64, countedShare: 0.9, savingsRate: 0.5 },
    };
    p.otherIncome = [{ label: 'Pension', amount: 9000, person: 2, startAge: 60, endAge: 85, countedShare: 0.95, risesWithInflation: false }];
    p.assumedInflation = 0.03;
    p.oneOffs = [{ label: 'Roof', amount: -25000, year: 2029 }];
    p.cutLimit = { on: true, maxCut: 0.2 };
    p.january = { lastYearBase: 50000, lastYearInflation: 0.031, lastYearReturn: -0.12, returnYearBefore: 0.18, inflationYearBefore: 0.04, peakBalance: 1_900_000, lastYearSpend: 70000, lastYearPlanned: 95000 };
  });

  it('sanitizePlan leaves a valid plan unchanged (no field dropped, renamed or clamped)', () => {
    const { plan: q, warnings } = sanitizePlan(JSON.parse(JSON.stringify(full)), 2027);
    expect(warnings).toEqual([]);
    expect(q).toEqual(full);
  });

  it('handler results equal direct engine calls on the same plan', () => {
    const handle = createHandler(data);
    for (const january of [true, false]) {
      const sim = planSimulate(full, data, { january });
      const b = handle('simulate', { plan: full, january });
      expect(b.floor).toBe(52_000);
      expect(b.risk).toEqual(sim.risk);
      expect(b.percentiles).toEqual(sim.percentiles);
      expect(b.fixed).toEqual(sim.fixed);
      expect(handle('replay', { plan: full, january, startYear: 1929 })).toEqual(planReplay(full, data, 1929, { january }));
      expect(handle('safeFloor', { plan: full, january })).toEqual(planSafeFloor(full, data, { january }));
      expect(handle('portfolioForFloor', { plan: full, january, floor: 40000 }).result).toEqual(
        planPortfolioForFloor(full, data, 40000, { january }),
      );
      const c = handle('compare', { plan: full, january, options: { rate: 0.035 } });
      const direct = planCompare(full, data, { january, rate: 0.035 });
      expect(c.entries.map((e) => e.summary)).toEqual(direct.map((e) => e.summary));
    }
  });
});

describe('money that has not arrived yet is not spent (rule 1.3.0)', () => {
  it('a small portfolio with Social Security far ahead never runs out, and never plans more than there is', () => {
    for (const portfolio of [150_000, 300_000]) {
      const sim = planSimulate(plan((p) => { p.portfolio = portfolio; fixedFloor(0)(p); }), data);
      expect(sim.risk.failed).toEqual([]);
      for (const path of sim.historical.paths) {
        expect(path.ranOut).toBe(false);
        for (const row of path.rows) expect(row.spend).toBeLessThanOrEqual(Math.max(row.balance + row.income + row.oneOff, 0) + 1e-6);
      }
    }
  });

  it('so fixed costs can be worked out for it, and they were paid in every start year', () => {
    const p = resolveFloor(plan((x) => { x.portfolio = 300_000; }), data);
    expect(p.floor).toBeGreaterThan(5000);
    expect(planSimulate(p, data).risk.failed).toEqual([]);
  });
});
