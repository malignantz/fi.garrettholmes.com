import { describe, expect, it } from 'vitest';
import {
  bufferCheck,
  defaultPlan,
  effectiveFloor,
  planHorizon,
  planSimulate,
  planStreams,
  planThisYear,
  planToEngine,
  PLAN_VERSION,
  sanitizePlan,
  resolveFloor,
  sensitivity,
  ssMonthly,
  validatePlan,
  withSsFixed,
} from './plan';
import type { Plan } from './plan';
import type { ReturnsData } from './types';
import returns from '../data/returns.json';
import { MARKET_DEFAULTS, monthsSince, parseMarketDefaults, staleMarketValues } from './market';

const cents = (x: number) => Math.round(x * 100) / 100;
// Tests pin their own market values (the build plan's 39.8 / 21.5) and never read defaults.json's numbers.
const dv = (value: number, asOf: string) => ({ value, asOf, source: 'test', url: '', note: null });
const PINNED = parseMarketDefaults({
  asOf: '2026-12-31',
  capeUS: dv(39.8, '2026-02'),
  capeEx: dv(21.5, '2026-08'),
  bondRealReturn: dv(0.02, '2026-12'),
  lastYearInflation: { ...dv(0.03, '2026-12'), year: 2026 },
}).defaults;
const plan = (over: Partial<Plan> = {}): Plan => ({ ...defaultPlan(2027, PINNED), ...over });

describe('defaultPlan', () => {
  it('has the documented defaults', () => {
    const p = defaultPlan(2027, PINNED);
    expect(p.version).toBe(PLAN_VERSION);
    expect(p.currentYear).toBe(2027);
    expect(p.portfolio).toBe(1_000_000);
    expect(p.person1).toEqual({ age: 40, planToAge: 100 });
    expect(p.person2).toBeNull();
    expect([p.usShare, p.stockShare, p.capeUS, p.capeEx, p.fee, p.tilt, p.baseGrowth]).toEqual([0.6, 1, 39.8, 21.5, 0.001, 1, 0]);
    // Rule 1.0.0: the shock rule is off; switched on, it is graduated on the nominal basis.
    expect(p.shock.on).toBe(false);
    expect(p.shock.variant).toBe('graduated');
    expect(p.shock.basis).toBe('nominal');
    expect(p.socialSecurity.person1).toEqual({ mode: 'known', monthlyBenefitAtClaim: 1800, claimAge: 67, countedShare: 0.8, savingsRate: 0.4 });
    expect(effectiveFloor(p)).toBe(30000);
    expect(p.taxRate).toBe(0);
    expect(p.bondReturn).toBe(0.02);
    expect(p.january.lastYearInflation).toBe(0.03); // the file's figure is for 2026 = 2027 - 1
    expect(defaultPlan(2028, PINNED).january.lastYearInflation).toBeNull();
  });

  it('takes its market values from src/data/defaults.json by default', () => {
    const p = defaultPlan(2027);
    expect(p.capeUS).toBe(MARKET_DEFAULTS.capeUS.value);
    expect(p.capeEx).toBe(MARKET_DEFAULTS.capeEx.value);
    expect(p.bondReturn).toBe(MARKET_DEFAULTS.bondRealReturn.value);
    for (const k of ['capeUS', 'capeEx', 'bondRealReturn', 'lastYearInflation'] as const) {
      expect(typeof MARKET_DEFAULTS[k].asOf).toBe('string');
      expect(typeof MARKET_DEFAULTS[k].source).toBe('string');
    }
  });

  it('flags dated values more than a year old', () => {
    expect(monthsSince('2026-02', { year: 2027, month: 2 })).toBe(12);
    expect(monthsSince('2026-12-29', { year: 2027, month: 1 })).toBe(1);
    expect(monthsSince('nonsense', { year: 2027, month: 1 })).toBeNull();
    expect(staleMarketValues({ year: 2027, month: 1 }, PINNED).map((x) => x.key)).toEqual([]);
    expect(staleMarketValues({ year: 2027, month: 3 }, PINNED).map((x) => x.key)).toEqual(['capeUS']);
    expect(staleMarketValues({ year: 2028, month: 1 }, PINNED).length).toBe(4);
  });

  it('reads a damaged defaults file without throwing', () => {
    const r = parseMarketDefaults({ capeUS: { value: 'x' } });
    expect(r.warnings.length).toBeGreaterThan(0);
    expect(r.defaults.capeUS.value).toBe(39.8);
    expect(parseMarketDefaults(null).defaults.capeEx.value).toBe(21.5);
  });

  it('survives JSON and sanitizePlan unchanged, with no warnings', () => {
    const p = defaultPlan(2027, PINNED);
    const { plan: q, warnings } = sanitizePlan(JSON.parse(JSON.stringify(p)), 2027);
    expect(warnings).toEqual([]);
    expect(q).toEqual(p);
  });
});

describe('this year from a plan', () => {
  it('default plan with fee 0: $47,089.04 = $30,000 base + $17,089.04 bonus', () => {
    const t = planThisYear(plan({ fee: 0 }));
    expect(cents(t.result.total)).toBe(47089.04);
    expect(t.result.base).toBe(30000);
    expect(cents(t.result.bonus)).toBe(17089.04);
    expect(cents(t.result.pv)).toBe(114537.72);
    expect(t.result.status).toBe('normal');
    expect(t.result.withdrawal).toBe(t.result.spend);
    expect(t.result.withdrawalShare).toBeCloseTo(0.04709, 5);
    expect(t.result.monthly.spend).toBe(t.result.spend / 12);
    expect(t.result.pvByStream).toEqual([{ label: 'Social Security (person 1)', pv: t.result.pv }]);
    expect(t.horizon).toBe(60);
  });

  it('without Social Security: $42,249.84', () => {
    const p = plan({ fee: 0 });
    p.socialSecurity = { ...p.socialSecurity, person1: { ...p.socialSecurity.person1, mode: 'none' } };
    expect(cents(planThisYear(p).result.total)).toBe(42249.84);
  });

  it('the 0.10% fee lowers the first-year figure by about 1.5%', () => {
    const a = planThisYear(plan({ fee: 0 })).result.total;
    const b = planThisYear(plan()).result.total;
    expect(1 - b / a).toBeGreaterThan(0.01);
    expect(1 - b / a).toBeLessThan(0.02);
  });

  it('after tax = amount x (1 - rate)', () => {
    const t = planThisYear(plan({ taxRate: 0.2 }));
    expect(t.afterTax.spend).toBe(t.result.spend * (1 - 0.2));
    expect(t.afterTax.monthlyBase).toBe((t.result.base / 12) * (1 - 0.2));
  });

  it('a returning user after a 22% fall: no shock by default; graduated or all-or-nothing when on', () => {
    const p = plan();
    p.january = { ...p.january, lastYearBase: 31000, lastYearInflation: 0.03, lastYearReturn: -0.22 };
    const off = planThisYear(p).result;
    expect(off.status).toBe('normal');
    expect(off.spend).toBe(off.base + off.bonus);
    const g = planThisYear({ ...p, shock: { ...p.shock, on: true } }).result;
    expect(g.status).toBe('shock');
    expect(g.bonusShare).toBeCloseTo(0.4, 12); // 1 - (0.22 - 0.10) / (0.30 - 0.10)
    expect(g.spend).toBeCloseTo(g.base + 0.4 * g.bonus, 6);
    p.shock = { ...p.shock, on: true, variant: 'cliff' };
    const t = planThisYear(p);
    expect(t.result.status).toBe('shock');
    // two-thirds of the ~$46,000 total is below last year's base in today's dollars, so the
    // base holds (it never falls unless the total drops below it)
    expect(t.result.base).toBe(31000 * (1 + 0.03));
    expect(t.result.spend).toBe(t.result.base);
  });
});

describe('January mode: a base below this year\'s floor', () => {
  it('$2.5m, floor $75,000 (3%), last year\'s base $30,000: the base is raised to the floor', () => {
    const p = plan({ portfolio: 2_500_000 });
    p.january = { ...p.january, lastYearBase: 30000, lastYearInflation: 0.068, lastYearReturn: 0.05 };
    expect(effectiveFloor(p)).toBe(75000);
    const t = planThisYear(p).result;
    expect(t.base).toBe(75000); // before the fix: 30,000 x 1.068 x 1.04, below the floor, and a failed year
    expect(t.failed).toBe(false);
    // Before the fix every start year failed in year 0. Now only 1906 fails, at 94 (Social Security
    // is small beside a $75,000 floor), the same as the Python reference.
    const sim = planSimulate(p, returns as unknown as ReturnsData);
    expect(sim.historical.paths.every((x) => !x.rows[0].failed)).toBe(true);
    expect(sim.risk.failed.map((f) => f.startYear)).toEqual([1906]);
  });
});

describe('plan -> engine conversion', () => {
  it('two people: H0 runs to the later plan-to age', () => {
    const p = plan({ person1: { age: 60, planToAge: 95 }, person2: { age: 55, planToAge: 100 } });
    expect(planHorizon(p)).toBe(45);
    const { inputs } = planToEngine(p);
    expect(inputs.horizon).toBe(45);
    expect(inputs.income.length).toBe(55);
    expect(inputs.age).toBe(60);
    expect(inputs.youngerAge).toBe(55);
  });

  it('person 2 Social Security is dated by person 2 age', () => {
    const p = plan({ person1: { age: 60, planToAge: 95 }, person2: { age: 55, planToAge: 100 } });
    p.socialSecurity = {
      person1: { mode: 'known', monthlyBenefitAtClaim: 2000, claimAge: 67, countedShare: 0.8, savingsRate: 0.4 },
      person2: { mode: 'known', monthlyBenefitAtClaim: 1000, claimAge: 62, countedShare: 1, savingsRate: 0.4 },
    };
    const s = planStreams(p);
    expect(s.recurring.map((x) => x.label)).toEqual(['Social Security (person 1)', 'Social Security (person 2)']);
    expect(s.income[6]).toBe(0); // p1 66, p2 61
    expect(s.income[7]).toBe(12 * 1000 * 1 + 12 * 2000 * 0.8); // p1 67, p2 62
    expect(s.income[54]).toBe(12000 + 19200); // for life, through the 10-year look-ahead
  });

  it('other income: end age is exclusive, counted share applies, person 2 rows need person 2', () => {
    const p = plan({ person1: { age: 50, planToAge: 90 } });
    p.socialSecurity = { ...p.socialSecurity, person1: { ...p.socialSecurity.person1, mode: 'none' } };
    p.otherIncome = [
      { label: 'Rental', amount: 12000, person: 1, startAge: 52, endAge: 55, countedShare: 0.5, risesWithInflation: true },
      { label: 'Theirs', amount: 999, person: 2, startAge: 0, endAge: null, countedShare: 1, risesWithInflation: true },
    ];
    const s = planStreams(p);
    expect(s.income.slice(0, 7)).toEqual([0, 0, 6000, 6000, 6000, 0, 0]);
    expect(s.warnings.map((w) => w.field)).toEqual(['otherIncome[1].person']);
  });

  it('income that does not rise with inflation is kept in the dollars paid, and shown at the assumed inflation', () => {
    const p = plan({ person1: { age: 50, planToAge: 90 } });
    p.socialSecurity = { ...p.socialSecurity, person1: { ...p.socialSecurity.person1, mode: 'none' } };
    const row = { label: 'Pension', amount: 10000, person: 1 as const, startAge: 51, endAge: 54, countedShare: 0.5, risesWithInflation: false };
    p.otherIncome = [row, { ...row, label: 'Rental', risesWithInflation: true }];
    p.assumedInflation = 0.03;
    const s = planStreams(p);
    expect(s.income.slice(0, 5)).toEqual([0, 5000, 5000, 5000, 0]);
    expect(s.incomeNominal?.slice(0, 5)).toEqual([0, 5000, 5000, 5000, 0]);
    expect(s.recurring[0].fixedDollars).toBe(5000);
    expect(s.recurring[0].values[2]).toBeCloseTo(5000 / 1.03 ** 2, 9);
    expect(s.recurring[1].fixedDollars).toBeUndefined();
    expect(planToEngine(p).inputs).toMatchObject({ incomeNominal: s.incomeNominal, assumedInflation: 0.03 });
    // A plan saved before the switch existed has rows that rise.
    const { risesWithInflation: _, ...old } = row;
    expect(sanitizePlan({ ...p, otherIncome: [old] }).plan.otherIncome[0].risesWithInflation).toBe(true);
  });

  it('one-offs are placed by calendar year', () => {
    const p = plan({ currentYear: 2027 });
    p.oneOffs = [
      { label: 'Roof', amount: -20000, year: 2030 },
      { label: 'Inheritance', amount: 100000, year: 2030 },
      { label: 'Car', amount: -30000, year: 2027 },
      { label: 'Old', amount: -5, year: 2020 },
    ];
    const s = planStreams(p);
    expect(s.oneOff[0]).toBe(-30000);
    expect(s.oneOff[3]).toBe(80000);
    expect(s.warnings.map((w) => w.field)).toEqual(['oneOffs[3].year']);
    const t = planThisYear(p);
    expect(t.result.oneOff).toBe(-30000);
    expect(t.result.withdrawal).toBeCloseTo(t.result.spend + 30000, 9);
  });

  it('the 10-year minimum looks 10 years past the horizon', () => {
    const p = plan({ person1: { age: 95, planToAge: 100 } });
    p.socialSecurity = { ...p.socialSecurity, person1: { ...p.socialSecurity.person1, claimAge: 67 } };
    expect(planHorizon(p)).toBe(10);
    const s = planStreams(p);
    expect(s.income.length).toBe(20);
    expect(s.income[19]).toBe(17280);
    const t = planThisYear(p).result;
    expect(t.H).toBe(10);
  });

  it('floor follows the portfolio until edited; off means F = 0 and no shock rule', () => {
    expect(effectiveFloor(plan({ portfolio: 2_000_000 }))).toBe(60000);
    expect(effectiveFloor(plan({ portfolio: 2_000_000, floorFollowsPortfolio: false, floor: 45000 }))).toBe(45000);
    const off = planToEngine(plan({ floorOn: false }));
    expect(off.inputs.floor).toBe(0);
    expect(off.inputs.shock.enabled).toBe(false);
    expect(planToEngine(plan()).inputs.shock.enabled).toBe(false); // off by default (rule 1.0.0)
    const on = plan();
    on.shock = { ...on.shock, on: true };
    expect(planToEngine(on).inputs.shock.enabled).toBe(true);
    expect(planToEngine({ ...on, floorOn: false }).inputs.shock.enabled).toBe(false);
  });

  it('January fields convert to today\'s dollars and the shock basis', () => {
    const p = plan();
    p.january = {
      lastYearBase: 30000,
      lastYearInflation: 0.03,
      lastYearReturn: -0.1,
      returnYearBefore: 0.2,
      inflationYearBefore: 0.05,
      peakBalance: 1_200_000,
      lastYearSpend: 40000,
      lastYearPlanned: 45000,
    };
    const n = planToEngine(p).inputs;
    expect(n.basePrev).toBe(30000 * 1.03);
    // The limit on cuts reads last year's planned spending, never what was actually spent.
    expect(n.spendPrev).toBe(45000 * 1.03);
    expect(planToEngine({ ...p, january: { ...p.january, lastYearPlanned: null } }).inputs.spendPrev).toBeUndefined();
    expect(n.collar).toEqual({ enabled: true, maxCut: 0.25, maxRaise: null });
    expect(planToEngine({ ...p, cutLimit: { on: false, maxCut: 0.3 } }).inputs.collar).toEqual({ enabled: false, maxCut: 0.3, maxRaise: null });
    expect(n.retPrev).toBe(-0.1);
    expect(n.retPrev2).toBe(0.2);
    expect(n.peak).toBe(1_200_000);
    p.shock = { ...p.shock, basis: 'real' };
    const r = planToEngine(p).inputs;
    expect(r.retPrev).toBe(0.9 / 1.03 - 1);
    expect(r.retPrev2).toBe(1.2 / 1.05 - 1);
    expect(planToEngine(p, { january: false }).inputs.basePrev).toBeUndefined();
  });

  it('buffer check flags more than 10% below the peak', () => {
    const p = plan({ portfolio: 850_000 });
    expect(bufferCheck(p)).toBeNull();
    p.january = { ...p.january, peakBalance: 1_000_000 };
    expect(bufferCheck(p)).toEqual({ peak: 1_000_000, portfolio: 850_000, belowPeak: 1 - 0.85, spendBuffer: true });
    expect(bufferCheck({ ...p, portfolio: 950_000 })!.spendBuffer).toBe(false);
  });
});

describe('sensitivity strip', () => {
  it('moves the first-year total the expected way', () => {
    const s = sensitivity(plan());
    const by = Object.fromEntries(s.items.map((i) => [i.key, i.total]));
    expect(Object.keys(by)).toEqual(['capeUS-25', 'capeUS-45', 'planTo-95', 'planTo-105', 'ssCounted-0', 'ssCounted-80', 'ssCounted-100']);
    expect(by['capeUS-25']).toBeGreaterThan(s.base);
    expect(by['capeUS-45']).toBeLessThan(s.base);
    expect(by['planTo-95']).toBeGreaterThan(s.base);
    expect(by['planTo-105']).toBeLessThan(s.base);
    expect(by['ssCounted-0']).toBeLessThan(s.base);
    expect(by['ssCounted-80']).toBe(s.base);
    expect(by['ssCounted-100']).toBeGreaterThan(s.base);
    for (const i of s.items) expect(i.delta).toBe(i.total - s.base);
  });
});

describe('sanitizePlan on bad data', () => {
  const garbage: unknown[] = [
    null,
    undefined,
    42,
    'not json',
    '[1,2,3]',
    [],
    { portfolio: 'abc', person1: 'old', person2: { age: -5, planToAge: 'x' } },
    {
      version: 99,
      portfolio: '2500000',
      person1: { age: 40.6, planToAge: 30 },
      capeUS: 0,
      capeEx: Infinity,
      returnOverride: 0.5,
      fee: -1,
      floorOn: 'yes',
      shock: { variant: 'bogus', basis: 7, bunker: 0.4, deep: 0.1 },
      socialSecurity: { person1: { mode: 'known', monthlyBenefitAtClaim: 1e9, claimAge: 80, countedShare: 2 } },
      otherIncome: [null, { amount: 'x', person: 7, startAge: 70, endAge: 60 }, 5],
      oneOffs: { not: 'a list' },
      january: { lastYearBase: 'NaN', lastYearReturn: -5, peakBalance: null },
      taxRate: 3,
    },
  ];

  it('never throws, always returns a usable plan, and warns', () => {
    for (const g of garbage) {
      const { plan: p, warnings } = sanitizePlan(g, 2027);
      expect(p.version).toBe(PLAN_VERSION);
      expect(p.currentYear).toBe(2027);
      if (g !== undefined) expect(warnings.length).toBeGreaterThan(0);
      // the repaired plan is clean and computes
      expect(validatePlan(p, 2027).filter((w) => w.level === 'repaired')).toEqual([]);
      const t = planThisYear(p).result;
      expect(Number.isFinite(t.total)).toBe(true);
      expect(Number.isFinite(t.spend)).toBe(true);
    }
  });

  it('repairs values sensibly', () => {
    const { plan: p, warnings } = sanitizePlan(garbage[7], 2027);
    expect(p.portfolio).toBe(2_500_000);
    expect(p.person1).toEqual({ age: 41, planToAge: 41 });
    expect(p.capeUS).toBe(2);
    expect(p.capeEx).toBe(MARKET_DEFAULTS.capeEx.value); // Infinity is not a finite number: reset to the default
    expect(p.returnOverride).toBe(0.06);
    expect(p.fee).toBe(0);
    expect(p.floorOn).toBe(true);
    expect(p.shock.variant).toBe('graduated');
    expect(p.shock.basis).toBe('nominal');
    expect(p.shock.deep).toBe(0.4);
    expect(p.socialSecurity.person1).toEqual({ mode: 'known', monthlyBenefitAtClaim: 20000, claimAge: 70, countedShare: 1, savingsRate: 0.4 });
    expect(p.otherIncome.length).toBe(1);
    expect(p.otherIncome[0].person).toBe(1);
    expect(p.oneOffs).toEqual([]);
    expect(p.january.lastYearBase).toBeNull();
    expect(p.january.lastYearReturn).toBe(-0.99);
    expect(p.taxRate).toBe(0.9);
    expect(warnings.some((w) => w.field === 'version')).toBe(true);
  });

  it('reads plans from a JSON string, uses the saved year only when none is passed', () => {
    const s = JSON.stringify({ ...defaultPlan(2026, PINNED), portfolio: 1234 });
    expect(sanitizePlan(s).plan.currentYear).toBe(2026);
    expect(sanitizePlan(s, 2028).plan.currentYear).toBe(2028);
    expect(sanitizePlan(s).plan.portfolio).toBe(1234);
  });
});

describe('Social Security estimated from the portfolio', () => {
  const estimated = (over: Partial<Plan> = {}): Plan => {
    const p = plan(over);
    for (const who of ['person1', 'person2'] as const) p.socialSecurity[who] = { ...p.socialSecurity[who], mode: 'estimated' };
    return p;
  };

  it('goes into the plan as income from the claiming age, at the share counted', () => {
    const p = estimated();
    const monthly = ssMonthly(p, 'person1');
    expect(monthly).toBeGreaterThan(1400);
    expect(monthly).toBeLessThan(1600);
    const s = planStreams(p);
    expect(s.income[26]).toBe(0);
    expect(s.income[27]).toBeCloseTo(12 * monthly * 0.8, 6);
    expect(ssMonthly(p, 'person2')).toBe(0);
  });

  it('takes each of a couple to have saved half', () => {
    const two = estimated({ portfolio: 2_000_000, person2: { age: 40, planToAge: 100 } });
    expect(ssMonthly(two, 'person1')).toBe(ssMonthly(estimated(), 'person1'));
    expect(ssMonthly(two, 'person2')).toBe(ssMonthly(two, 'person1'));
  });

  it('can be held still while the portfolio changes', () => {
    const p = estimated();
    const before = ssMonthly(p, 'person1');
    expect(ssMonthly({ ...p, portfolio: 500_000 }, 'person1')).toBeLessThan(before);
    expect(ssMonthly({ ...withSsFixed(p), portfolio: 500_000 }, 'person1')).toBe(before);
  });

  it('reads plans saved before it existed without a repair', () => {
    const old = JSON.parse(JSON.stringify(plan()));
    delete old.socialSecurity.person1.savingsRate;
    delete old.socialSecurity.person2.savingsRate;
    const { plan: q, warnings } = sanitizePlan(old, 2027);
    expect(q.socialSecurity.person1.savingsRate).toBe(0.4);
    expect(warnings).toEqual([]);
  });
});

describe('resolveFloor', () => {
  const data = returns as unknown as ReturnsData;
  it('works the base out when none is entered', () => {
    const r = resolveFloor(defaultPlan(2027, PINNED), data);
    expect(effectiveFloor(r)).toBe(31_500);
  });
  it('leaves the reader’s own figure, and a base that is off, alone', () => {
    const own = plan({ floorFollowsPortfolio: false, floor: 20_000 });
    expect(resolveFloor(own, data)).toEqual(own);
    const off = plan({ floorOn: false });
    expect(resolveFloor(off, data)).toEqual(off);
  });
});
