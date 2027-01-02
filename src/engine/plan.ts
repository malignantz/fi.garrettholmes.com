// Plan layer: the user-level plan (what is saved, shared in the URL and edited in the UI) and
// its conversion into engine inputs. Never reads the clock: the current calendar year is passed in.
//
// All rates in a Plan are decimals (0.04 = 4%); the UI converts to and from percentages.
// All money is in today's dollars unless a field says otherwise.
import { endBalances, decadeAverages, percentilesByAge, representativeBadYear, riskSummary } from './aggregates';
import { compareRules } from './compare';
import type { CompareEntry, CompareOptions } from './compare';
import { planYears } from './components';
import { DEFAULT_ASSUMED_INFLATION, DEFAULT_COLLAR, DEFAULT_GUARDRAILS, DEFAULT_SHOCK } from './defaults';
import { MARKET_DEFAULTS } from './market';
import type { MarketDefaults } from './market';
import { replayStartYear, simulateFixed, simulateHistorical } from './simulate';
import { highestSafeFloor, portfolioForFloor } from './solvers';
import { benefitFromPortfolio, DEFAULT_SAVINGS_RATE, type FromPortfolioResult } from './ss/fromPortfolio';
import { thisYear } from './thisYear';
import type {
  AgePercentiles,
  BadYearPick,
  DecadeAverage,
  EndBalances,
  EngineInputs,
  HistoricalRun,
  PathResult,
  ReturnBasis,
  ReturnsData,
  RiskSummary,
  RuleName,
  RuleParams,
  ShockVariant,
  SolverResult,
  StreamInput,
  ThisYearResult,
} from './types';

/** Schema version of a saved Plan. Bump it and add a migration in sanitizePlan when the shape changes. */
export const PLAN_VERSION = 1;

/** Used only when neither the caller nor the saved plan gives a usable current year. */
export const FALLBACK_YEAR = 2026;

export interface PersonPlan {
  /** Whole-number age this year. */
  age: number;
  /** Age the plan must last to. */
  planToAge: number;
}

export interface SocialSecurityPlan {
  /**
   * 'none': no benefit; 'known': the monthly figure below (from the SS module or typed in);
   * 'estimated': worked out from the portfolio and savingsRate (ss/fromPortfolio.ts). Read the
   * figure in use with ssMonthly, never from monthlyBenefitAtClaim alone.
   */
  mode: 'none' | 'known' | 'estimated';
  /** Monthly benefit at the claiming age, today's dollars. Only this figure is stored, never an earnings record. */
  monthlyBenefitAtClaim: number;
  /** Claiming age (whole years, 62..70). */
  claimAge: number;
  /** Share of the benefit counted on (0..1); default 0.8. */
  countedShare: number;
  /** Share of past pay saved each year, for 'estimated' (decimal, default 0.4). */
  savingsRate: number;
}

export interface IncomeRow {
  /** Label shown to the user. */
  label: string;
  /**
   * Amount per year, today's dollars (negative values act as a recurring cost). When `risesWithInflation`
   * is false, the plain dollars paid each year instead.
   */
  amount: number;
  /** Whose age dates the stream. */
  person: 1 | 2;
  /** First age it pays (inclusive). */
  startAge: number;
  /** Age it stops (exclusive); null = for life. */
  endAge: number | null;
  /** Share counted on (0..1); default 1. */
  countedShare: number;
  /** Goes up with prices every year (default). When false it stays at the same dollars, so it buys less each year. */
  risesWithInflation: boolean;
}

export interface OneOffRow {
  /** Label shown to the user. */
  label: string;
  /** Signed amount, today's dollars: + money arriving, - a cost. */
  amount: number;
  /** Calendar year it happens. */
  year: number;
}

export interface JanuaryFields {
  /** Last year's base, in last year's dollars; null in a first year. */
  lastYearBase: number | null;
  /** Last calendar year's inflation (decimal); converts last year's dollars to today's. */
  lastYearInflation: number | null;
  /** Last calendar year's portfolio return as a statement shows it (nominal, after fees; decimal). */
  lastYearReturn: number | null;
  /** The return of the year before that (nominal, decimal). */
  returnYearBefore: number | null;
  /** Inflation of the year before last (decimal); only used for the 'real' shock basis. */
  inflationYearBefore: number | null;
  /**
   * Highest earlier balance, same dollars as the portfolio figure. Used only by the sandbox's
   * 'cliff-drawdown' variant and by bufferCheck; the page does not ask for it (spec section 15).
   */
  peakBalance: number | null;
  /** What was actually spent last year, in last year's dollars. For the log only; the rule does not read it. */
  lastYearSpend: number | null;
  /**
   * Last year's planned spending (the page's figure), in last year's dollars. Carried into today's
   * dollars with last year's inflation, it is what the limit on cuts compares with (spec section 10).
   * Null: no last year, so the limit on cuts cannot apply this year. Added in rule 1.1.0.
   */
  lastYearPlanned: number | null;
}

export interface CutLimitPlan {
  /** Limit on cuts switch (default on, rule 1.1.0). */
  on: boolean;
  /** Largest cut below last year's planned spending (decimal, default 0.25; the page allows 0.05..0.50). */
  maxCut: number;
}

export interface ShockPlan {
  /** Shock rule switch (default off, rule 1.0.0). */
  on: boolean;
  /**
   * Variant (default 'graduated'). The page offers 'graduated' ("Gradual") and 'cliff'
   * ("All-or-nothing"); 'half' and 'cliff-drawdown' are accepted for the sandbox.
   */
  variant: ShockVariant;
  /** Return basis of the test (default 'nominal'). */
  basis: ReturnBasis;
  /** 'cliff': fall that triggers a bunker year (decimal, default 0.20). */
  bunker: number;
  /** Fall that also triggers a recovery year (decimal, default 0.30). */
  deep: number;
  /** Share of the bonus paid in a recovery year (default 0.5). */
  recoveryShare: number;
}

export interface Plan {
  /** Schema version (PLAN_VERSION). */
  version: number;
  /** Calendar year of "this year"; passed in by the caller. */
  currentYear: number;
  /** Portfolio balance now, today's dollars. */
  portfolio: number;
  /** Person 1 (the primary person; ages in results are person 1's). */
  person1: PersonPlan;
  /** Optional second person. */
  person2: PersonPlan | null;
  /** US share of the stock holding (decimal, default 0.6). */
  usShare: number;
  /** Stock share of the portfolio (decimal, default 1). */
  stockShare: number;
  /** US CAPE (default from src/data/defaults.json, placed by the caller). */
  capeUS: number;
  /** Ex-US CAPE. */
  capeEx: number;
  /** Assumed gross real return override (decimal) or null for the calculated value. */
  returnOverride: number | null;
  /** Assumed real bond return (decimal, default 0.02). */
  bondReturn: number;
  /** Annual fee (decimal, default 0.001). */
  fee: number;
  /** Floor switch. Off means F = 0 and the shock rule is off too. */
  floorOn: boolean;
  /** Floor (fixed costs) in today's dollars per year, when the reader typed one (floorFollowsPortfolio false). */
  floor: number;
  /**
   * True until the user types a floor: it is then worked out (resolveFloor), as the most that was
   * paid in every past start year. The name is from rule 1.1.0, kept so saved plans still open.
   */
  floorFollowsPortfolio: boolean;
  /** Stand-in for the floor, as a share of the portfolio, where there is no returns data to work it out from (decimal, default 0.03). */
  floorShare: number;
  /** Lifetime tilt (default 1). */
  tilt: number;
  /** Real yearly base growth (decimal). 0 from rule 1.2.0; older plans' values are not read. */
  baseGrowth: number;
  /** Shock rule settings. */
  shock: ShockPlan;
  /** Limit on year-to-year cuts in spending (rule 1.1.0). No cap on rises is offered. */
  cutLimit: CutLimitPlan;
  /** Return haircut for the simulations (decimal, 0..0.02). */
  haircut: number;
  /** Effective tax rate (decimal): afterTax = amount x (1 - rate). The rule itself is pre-tax. */
  taxRate: number;
  /** Social Security, per person. */
  socialSecurity: { person1: SocialSecurityPlan; person2: SocialSecurityPlan };
  /** Other recurring income rows. */
  otherIncome: IncomeRow[];
  /** Yearly inflation assumed ahead for income that does not rise with it (decimal). */
  assumedInflation: number;
  /** Dated one-off rows. */
  oneOffs: OneOffRow[];
  /** Returning-user ("January") fields; all null in a first year. */
  january: JanuaryFields;
}

/** Input ranges enforced by sanitizePlan. */
export const PLAN_LIMITS = Object.freeze({
  portfolio: [0, 1e10],
  age: [18, 110],
  planToAge: [18, 120],
  share: [0, 1],
  cape: [2, 150],
  returnOverride: [0.02, 0.06],
  bondReturn: [-0.03, 0.06],
  fee: [0, 0.03],
  floor: [0, 1e9],
  floorShare: [0, 0.1],
  tilt: [0.8, 1.25],
  bunker: [0.01, 0.99],
  maxCut: [0.05, 0.5],
  deep: [0.01, 0.99],
  haircut: [0, 0.02],
  taxRate: [0, 0.9],
  monthlyBenefit: [0, 20000],
  claimAge: [62, 70],
  savingsRate: [0.05, 0.8],
  incomeAmount: [-1e8, 1e8],
  incomeAge: [0, 130],
  oneOffAmount: [-1e10, 1e10],
  year: [1900, 2300],
  inflation: [-0.5, 2],
  assumedInflation: [0, 0.1],
  statementReturn: [-0.99, 10],
  maxIncomeRows: [0, 50],
  maxOneOffRows: [0, 100],
  label: [0, 80],
} as const);

function defaultSocialSecurity(): SocialSecurityPlan {
  return { mode: 'none', monthlyBenefitAtClaim: 1800, claimAge: 67, countedShare: 0.8, savingsRate: DEFAULT_SAVINGS_RATE };
}

/**
 * The plan's defaults. CAPE US/ex-US and the bond real return come from the dated values in
 * src/data/defaults.json (or the `market` passed in); last year's inflation is pre-filled when the
 * file's figure is for currentYear - 1. Show their dates and sources from MARKET_DEFAULTS.
 */
export function defaultPlan(currentYear: number, market: MarketDefaults = MARKET_DEFAULTS): Plan {
  const infl = market.lastYearInflation;
  return {
    version: PLAN_VERSION,
    currentYear,
    portfolio: 1_000_000,
    person1: { age: 40, planToAge: 100 },
    person2: null,
    usShare: 0.6,
    stockShare: 1,
    capeUS: market.capeUS.value,
    capeEx: market.capeEx.value,
    returnOverride: null,
    bondReturn: market.bondRealReturn.value,
    fee: 0.001,
    floorOn: true,
    floor: 30_000,
    floorFollowsPortfolio: true,
    floorShare: 0.03,
    tilt: 1,
    baseGrowth: 0,
    shock: {
      on: DEFAULT_SHOCK.enabled,
      variant: DEFAULT_SHOCK.variant,
      basis: DEFAULT_SHOCK.basis,
      bunker: DEFAULT_SHOCK.bunker,
      deep: DEFAULT_SHOCK.deep,
      recoveryShare: DEFAULT_SHOCK.recoveryShare,
    },
    cutLimit: { on: DEFAULT_COLLAR.enabled, maxCut: DEFAULT_COLLAR.maxCut ?? 0.25 },
    haircut: 0,
    taxRate: 0,
    socialSecurity: {
      person1: { mode: 'known', monthlyBenefitAtClaim: 1800, claimAge: 67, countedShare: 0.8, savingsRate: DEFAULT_SAVINGS_RATE },
      person2: defaultSocialSecurity(),
    },
    otherIncome: [],
    assumedInflation: DEFAULT_ASSUMED_INFLATION,
    oneOffs: [],
    january: {
      lastYearBase: null,
      lastYearInflation: infl.year === currentYear - 1 ? infl.value : null,
      lastYearReturn: null,
      returnYearBefore: null,
      inflationYearBefore: null,
      peakBalance: null,
      lastYearSpend: null,
      lastYearPlanned: null,
    },
  };
}

// ---------------------------------------------------------------------------------------------
// Sanitising data loaded from storage or a URL
// ---------------------------------------------------------------------------------------------

export interface PlanWarning {
  /** Dotted path of the field, e.g. "person1.age" or "otherIncome[2].endAge". */
  field: string;
  /** What was wrong and what was done. */
  message: string;
  /** 'repaired': the value was changed or dropped; 'note': kept as is, but worth showing. */
  level: 'repaired' | 'note';
}

type Obj = Record<string, unknown>;
const isObj = (x: unknown): x is Obj => typeof x === 'object' && x !== null && !Array.isArray(x);

function toNumber(x: unknown): number | undefined {
  if (typeof x === 'number') return Number.isFinite(x) ? x : undefined;
  if (typeof x === 'string' && x.trim() !== '') {
    const v = Number(x);
    return Number.isFinite(v) ? v : undefined;
  }
  return undefined;
}

class Fixer {
  warnings: PlanWarning[] = [];
  warn(field: string, message: string, level: PlanWarning['level'] = 'repaired'): void {
    this.warnings.push({ field, message, level });
  }
  num(raw: unknown, field: string, dflt: number, range: readonly [number, number], opts: { int?: boolean } = {}): number {
    if (raw === undefined) return dflt;
    let v = toNumber(raw);
    if (v === undefined) {
      this.warn(field, `not a number; reset to ${dflt}`);
      return dflt;
    }
    if (opts.int && !Number.isInteger(v)) {
      const r = Math.round(v);
      this.warn(field, `rounded ${v} to ${r}`);
      v = r;
    }
    if (v < range[0] || v > range[1]) {
      const c = Math.min(Math.max(v, range[0]), range[1]);
      this.warn(field, `${v} is outside ${range[0]}..${range[1]}; set to ${c}`);
      v = c;
    }
    return v;
  }
  numOrNull(raw: unknown, field: string, range: readonly [number, number]): number | null {
    if (raw === undefined || raw === null || raw === '') return null;
    const v = toNumber(raw);
    if (v === undefined) {
      this.warn(field, 'not a number; cleared');
      return null;
    }
    return this.num(v, field, v, range);
  }
  bool(raw: unknown, field: string, dflt: boolean): boolean {
    if (raw === undefined) return dflt;
    if (typeof raw === 'boolean') return raw;
    if (raw === 'true' || raw === 1 || raw === '1') return true;
    if (raw === 'false' || raw === 0 || raw === '0') return false;
    this.warn(field, `not true/false; reset to ${dflt}`);
    return dflt;
  }
  pick<T extends string>(raw: unknown, field: string, allowed: readonly T[], dflt: T): T {
    if (raw === undefined) return dflt;
    if (typeof raw === 'string' && (allowed as readonly string[]).includes(raw)) return raw as T;
    this.warn(field, `unknown value; reset to ${dflt}`);
    return dflt;
  }
  str(raw: unknown, field: string, dflt: string): string {
    if (raw === undefined || raw === null) return dflt;
    const s = typeof raw === 'string' ? raw : String(raw);
    const max = PLAN_LIMITS.label[1];
    if (s.length > max) {
      this.warn(field, `longer than ${max} characters; shortened`);
      return s.slice(0, max);
    }
    return s;
  }
}

function sanitizePerson(f: Fixer, raw: unknown, field: string, dflt: PersonPlan): PersonPlan {
  if (!isObj(raw)) {
    if (raw !== undefined) f.warn(field, 'not an object; reset to defaults');
    return { ...dflt };
  }
  const age = f.num(raw.age, `${field}.age`, dflt.age, PLAN_LIMITS.age, { int: true });
  let planToAge = f.num(raw.planToAge, `${field}.planToAge`, dflt.planToAge, PLAN_LIMITS.planToAge, { int: true });
  if (planToAge < age) {
    f.warn(`${field}.planToAge`, `below the age ${age}; set to ${age} (the 10-year minimum still applies)`);
    planToAge = age;
  }
  return { age, planToAge };
}

function sanitizeSs(f: Fixer, raw: unknown, field: string, dflt: SocialSecurityPlan): SocialSecurityPlan {
  if (!isObj(raw)) {
    if (raw !== undefined) f.warn(field, 'not an object; reset to defaults');
    return { ...dflt };
  }
  return {
    mode: f.pick(raw.mode, `${field}.mode`, ['none', 'known', 'estimated'] as const, dflt.mode),
    monthlyBenefitAtClaim: f.num(raw.monthlyBenefitAtClaim, `${field}.monthlyBenefitAtClaim`, dflt.monthlyBenefitAtClaim, PLAN_LIMITS.monthlyBenefit),
    claimAge: f.num(raw.claimAge, `${field}.claimAge`, dflt.claimAge, PLAN_LIMITS.claimAge, { int: true }),
    countedShare: f.num(raw.countedShare, `${field}.countedShare`, dflt.countedShare, PLAN_LIMITS.share),
    savingsRate: f.num(raw.savingsRate, `${field}.savingsRate`, dflt.savingsRate, PLAN_LIMITS.savingsRate),
  };
}

/**
 * Repairs a plan loaded from storage or a URL. Never throws: anything unusable is replaced by its
 * default (or clamped into range) and reported in `warnings`. Pass the real current year; the
 * saved one is used only when it is missing.
 */
export function sanitizePlan(raw: unknown, currentYear?: number): { plan: Plan; warnings: PlanWarning[] } {
  const f = new Fixer();
  let input: Obj;
  if (typeof raw === 'string') {
    try {
      const parsed: unknown = JSON.parse(raw);
      input = isObj(parsed) ? parsed : {};
      if (!isObj(parsed)) f.warn('', 'not a plan object; defaults used');
    } catch {
      f.warn('', 'not valid JSON; defaults used');
      input = {};
    }
  } else if (isObj(raw)) {
    input = raw;
  } else {
    f.warn('', 'not a plan object; defaults used');
    input = {};
  }

  // Version and migration.
  const version = toNumber(input.version);
  if (version === undefined) {
    if (Object.keys(input).length > 0) f.warn('version', `missing; read as version ${PLAN_VERSION}`);
  } else if (version > PLAN_VERSION) {
    f.warn('version', `made by a newer version (${version}); fields this version does not know were dropped`);
  }
  // (No older versions exist yet. Add migrations here, keyed on `version`, when PLAN_VERSION grows.)

  let year: number;
  if (currentYear !== undefined && Number.isInteger(currentYear)) {
    year = currentYear;
  } else {
    year = f.num(input.currentYear, 'currentYear', FALLBACK_YEAR, PLAN_LIMITS.year, { int: true });
  }
  const d = defaultPlan(year);

  const portfolio = f.num(input.portfolio, 'portfolio', d.portfolio, PLAN_LIMITS.portfolio);
  const person1 = sanitizePerson(f, input.person1, 'person1', d.person1);
  const person2 =
    input.person2 === null || input.person2 === undefined
      ? null
      : sanitizePerson(f, input.person2, 'person2', { age: person1.age, planToAge: person1.planToAge });

  let returnOverride: number | null = null;
  if (input.returnOverride !== undefined && input.returnOverride !== null && input.returnOverride !== '') {
    const v = toNumber(input.returnOverride);
    if (v === undefined) f.warn('returnOverride', 'not a number; the calculated return is used');
    else returnOverride = f.num(v, 'returnOverride', v, PLAN_LIMITS.returnOverride);
  }

  const shockRaw = isObj(input.shock) ? input.shock : {};
  if (input.shock !== undefined && !isObj(input.shock)) f.warn('shock', 'not an object; defaults used');
  const bunker = f.num(shockRaw.bunker, 'shock.bunker', d.shock.bunker, PLAN_LIMITS.bunker);
  let deep = f.num(shockRaw.deep, 'shock.deep', d.shock.deep, PLAN_LIMITS.deep);
  if (deep < bunker) {
    f.warn('shock.deep', `below shock.bunker; set to ${bunker}`);
    deep = bunker;
  }
  const shock: ShockPlan = {
    on: f.bool(shockRaw.on, 'shock.on', d.shock.on),
    variant: f.pick(shockRaw.variant, 'shock.variant', ['off', 'cliff', 'graduated', 'half', 'cliff-drawdown'] as const, d.shock.variant),
    basis: f.pick(shockRaw.basis, 'shock.basis', ['nominal', 'real'] as const, d.shock.basis),
    bunker,
    deep,
    recoveryShare: f.num(shockRaw.recoveryShare, 'shock.recoveryShare', d.shock.recoveryShare, PLAN_LIMITS.share),
  };

  const ssRaw = isObj(input.socialSecurity) ? input.socialSecurity : {};
  if (input.socialSecurity !== undefined && !isObj(input.socialSecurity)) f.warn('socialSecurity', 'not an object; defaults used');
  const socialSecurity = {
    person1: sanitizeSs(f, ssRaw.person1, 'socialSecurity.person1', d.socialSecurity.person1),
    person2: sanitizeSs(f, ssRaw.person2, 'socialSecurity.person2', d.socialSecurity.person2),
  };

  const otherIncome: IncomeRow[] = [];
  if (input.otherIncome !== undefined) {
    if (!Array.isArray(input.otherIncome)) f.warn('otherIncome', 'not a list; cleared');
    else {
      const rows = input.otherIncome.slice(0, PLAN_LIMITS.maxIncomeRows[1]);
      if (input.otherIncome.length > rows.length) f.warn('otherIncome', `more than ${rows.length} rows; extra rows dropped`);
      rows.forEach((row, i) => {
        const field = `otherIncome[${i}]`;
        if (!isObj(row)) {
          f.warn(field, 'not an object; dropped');
          return;
        }
        const startAge = f.num(row.startAge, `${field}.startAge`, person1.age, PLAN_LIMITS.incomeAge, { int: true });
        let endAge: number | null = f.numOrNull(row.endAge, `${field}.endAge`, PLAN_LIMITS.incomeAge);
        if (endAge !== null && !Number.isInteger(endAge)) endAge = Math.round(endAge);
        if (endAge !== null && endAge <= startAge) f.warn(`${field}.endAge`, 'not after the start age; this row never pays', 'note');
        let person: 1 | 2 = 1;
        if (row.person !== undefined) {
          const p = toNumber(row.person);
          if (p === 2) person = 2;
          else if (p !== 1) f.warn(`${field}.person`, 'not 1 or 2; set to 1');
        }
        if (person === 2 && person2 === null) f.warn(`${field}.person`, 'refers to person 2, who is not in the plan; the row is ignored', 'note');
        otherIncome.push({
          label: f.str(row.label, `${field}.label`, `Income ${i + 1}`),
          amount: f.num(row.amount, `${field}.amount`, 0, PLAN_LIMITS.incomeAmount),
          person,
          startAge,
          endAge,
          countedShare: f.num(row.countedShare, `${field}.countedShare`, 1, PLAN_LIMITS.share),
          risesWithInflation: f.bool(row.risesWithInflation, `${field}.risesWithInflation`, true),
        });
      });
    }
  }

  const oneOffs: OneOffRow[] = [];
  if (input.oneOffs !== undefined) {
    if (!Array.isArray(input.oneOffs)) f.warn('oneOffs', 'not a list; cleared');
    else {
      const rows = input.oneOffs.slice(0, PLAN_LIMITS.maxOneOffRows[1]);
      if (input.oneOffs.length > rows.length) f.warn('oneOffs', `more than ${rows.length} rows; extra rows dropped`);
      rows.forEach((row, i) => {
        const field = `oneOffs[${i}]`;
        if (!isObj(row)) {
          f.warn(field, 'not an object; dropped');
          return;
        }
        oneOffs.push({
          label: f.str(row.label, `${field}.label`, `One-off ${i + 1}`),
          amount: f.num(row.amount, `${field}.amount`, 0, PLAN_LIMITS.oneOffAmount),
          year: f.num(row.year, `${field}.year`, year, PLAN_LIMITS.year, { int: true }),
        });
      });
    }
  }

  const jRaw = isObj(input.january) ? input.january : {};
  if (input.january !== undefined && !isObj(input.january)) f.warn('january', 'not an object; cleared');
  const january: JanuaryFields = {
    lastYearBase: f.numOrNull(jRaw.lastYearBase, 'january.lastYearBase', PLAN_LIMITS.floor),
    lastYearInflation: f.numOrNull(jRaw.lastYearInflation, 'january.lastYearInflation', PLAN_LIMITS.inflation),
    lastYearReturn: f.numOrNull(jRaw.lastYearReturn, 'january.lastYearReturn', PLAN_LIMITS.statementReturn),
    returnYearBefore: f.numOrNull(jRaw.returnYearBefore, 'january.returnYearBefore', PLAN_LIMITS.statementReturn),
    inflationYearBefore: f.numOrNull(jRaw.inflationYearBefore, 'january.inflationYearBefore', PLAN_LIMITS.inflation),
    peakBalance: f.numOrNull(jRaw.peakBalance, 'january.peakBalance', PLAN_LIMITS.portfolio),
    lastYearSpend: f.numOrNull(jRaw.lastYearSpend, 'january.lastYearSpend', PLAN_LIMITS.floor),
    lastYearPlanned: f.numOrNull(jRaw.lastYearPlanned, 'january.lastYearPlanned', PLAN_LIMITS.floor),
  };

  // Limit on cuts (rule 1.1.0). Absent (a plan made under 1.0.0, or a link that leaves it at the
  // default) means the default: on at 25%.
  const clRaw = isObj(input.cutLimit) ? input.cutLimit : {};
  if (input.cutLimit !== undefined && !isObj(input.cutLimit)) f.warn('cutLimit', 'not an object; defaults used');
  const cutLimit: CutLimitPlan = {
    on: f.bool(clRaw.on, 'cutLimit.on', d.cutLimit.on),
    maxCut: f.num(clRaw.maxCut, 'cutLimit.maxCut', d.cutLimit.maxCut, PLAN_LIMITS.maxCut),
  };

  const plan: Plan = {
    version: PLAN_VERSION,
    currentYear: year,
    portfolio,
    person1,
    person2,
    usShare: f.num(input.usShare, 'usShare', d.usShare, PLAN_LIMITS.share),
    stockShare: f.num(input.stockShare, 'stockShare', d.stockShare, PLAN_LIMITS.share),
    capeUS: f.num(input.capeUS, 'capeUS', d.capeUS, PLAN_LIMITS.cape),
    capeEx: f.num(input.capeEx, 'capeEx', d.capeEx, PLAN_LIMITS.cape),
    returnOverride,
    bondReturn: f.num(input.bondReturn, 'bondReturn', d.bondReturn, PLAN_LIMITS.bondReturn),
    fee: f.num(input.fee, 'fee', d.fee, PLAN_LIMITS.fee),
    floorOn: f.bool(input.floorOn, 'floorOn', d.floorOn),
    floor: f.num(input.floor, 'floor', d.floor, PLAN_LIMITS.floor),
    floorFollowsPortfolio: f.bool(input.floorFollowsPortfolio, 'floorFollowsPortfolio', d.floorFollowsPortfolio),
    floorShare: f.num(input.floorShare, 'floorShare', d.floorShare, PLAN_LIMITS.floorShare),
    tilt: f.num(input.tilt, 'tilt', d.tilt, PLAN_LIMITS.tilt),
    baseGrowth: d.baseGrowth,
    shock,
    cutLimit,
    haircut: f.num(input.haircut, 'haircut', d.haircut, PLAN_LIMITS.haircut),
    taxRate: f.num(input.taxRate, 'taxRate', d.taxRate, PLAN_LIMITS.taxRate),
    socialSecurity,
    otherIncome,
    assumedInflation: f.num(input.assumedInflation, 'assumedInflation', d.assumedInflation, PLAN_LIMITS.assumedInflation),
    oneOffs,
    january,
  };
  return { plan, warnings: f.warnings };
}

/** Warnings sanitizePlan would raise for this data (the data itself is not changed). */
export function validatePlan(raw: unknown, currentYear?: number): PlanWarning[] {
  return sanitizePlan(raw, currentYear).warnings;
}

// ---------------------------------------------------------------------------------------------
// Conversion to engine inputs
// ---------------------------------------------------------------------------------------------

/** The people in the plan, person 1 first. */
export function planPeople(plan: Plan): PersonPlan[] {
  return plan.person2 ? [plan.person1, plan.person2] : [plan.person1];
}

/** H0: max over people of (planToAge - age), at least 10. */
export function planHorizon(plan: Plan): number {
  return planYears(planPeople(plan));
}

/**
 * The floor in effect: 0 when off, or the typed amount. While it is to be worked out this is only a
 * stand-in (floorShare x portfolio): call resolveFloor first wherever the returns data are at hand.
 */
export function effectiveFloor(plan: Plan): number {
  if (!plan.floorOn) return 0;
  return plan.floorFollowsPortfolio ? plan.floorShare * plan.portfolio : plan.floor;
}

/** A stream's counted amount by year index j = 0 .. length-1 (spec section 5). */
export function streamValues(
  amount: number,
  countedShare: number,
  personAge: number,
  startAge: number,
  endAge: number | null,
  length: number,
): number[] {
  const out = new Array<number>(length).fill(0);
  const counted = amount * countedShare;
  for (let j = 0; j < length; j++) {
    const a = personAge + j;
    if (startAge <= a && (endAge === null || a < endAge)) out[j] = counted;
  }
  return out;
}

export interface PlanStreams {
  /** Recurring streams (Social Security and other income), each already times its counted share. */
  recurring: StreamInput[];
  /** One-off rows as single-entry streams. */
  oneOffs: StreamInput[];
  /** income[j]: sum of the recurring streams that rise with inflation. */
  income: number[];
  /** Sum of the streams that do not, in the dollars of the year they are paid; absent when there are none. */
  incomeNominal?: number[];
  /** oneOff[j]: signed sum of the one-offs. */
  oneOff: number[];
  /** Warnings (rows ignored and why). */
  warnings: PlanWarning[];
}

/** The estimate behind 'estimated' mode. In a couple each person is taken to have saved half. */
export function ssFromPortfolio(plan: Plan, who: 'person1' | 'person2'): FromPortfolioResult | null {
  const person = plan[who];
  const s = plan.socialSecurity[who];
  if (!person) return null;
  return benefitFromPortfolio({
    portfolio: plan.person2 ? plan.portfolio / 2 : plan.portfolio,
    age: person.age,
    currentYear: plan.currentYear,
    claimAge: s.claimAge,
    savingsRate: s.savingsRate,
  });
}

/** Monthly benefit in use at the claiming age, before the share counted; 0 when there is none. */
export function ssMonthly(plan: Plan, who: 'person1' | 'person2'): number {
  const s = plan.socialSecurity[who];
  if (!plan[who] || s.mode === 'none') return 0;
  return s.mode === 'estimated' ? (ssFromPortfolio(plan, who)?.monthly ?? 0) : s.monthlyBenefitAtClaim;
}

/**
 * The plan with any estimated benefit written in as a figure. For questions that change the
 * portfolio: a fall in the market does not change a benefit already earned.
 */
export function withSsFixed(plan: Plan): Plan {
  const fix = (who: 'person1' | 'person2'): SocialSecurityPlan => {
    const s = plan.socialSecurity[who];
    return s.mode === 'estimated' ? { ...s, mode: 'known', monthlyBenefitAtClaim: ssMonthly(plan, who) } : s;
  };
  return { ...plan, socialSecurity: { person1: fix('person1'), person2: fix('person2') } };
}

/** Income and one-off arrays of length H0 + 10 (the 10-year minimum looks that far ahead). */
export function planStreams(plan: Plan): PlanStreams {
  const H0 = planHorizon(plan);
  const len = H0 + 10;
  const warnings: PlanWarning[] = [];
  const recurring: StreamInput[] = [];
  const people: (PersonPlan | null)[] = [plan.person1, plan.person2];
  const ss = [plan.socialSecurity.person1, plan.socialSecurity.person2];
  for (let i = 0; i < 2; i++) {
    const person = people[i];
    const s = ss[i];
    if (!person || s.mode === 'none') continue;
    recurring.push({
      label: `Social Security (person ${i + 1})`,
      values: streamValues(12 * ssMonthly(plan, i === 0 ? 'person1' : 'person2'), s.countedShare, person.age, s.claimAge, null, len),
    });
  }
  let incomeNominal: number[] | undefined;
  plan.otherIncome.forEach((row, i) => {
    const person = row.person === 2 ? plan.person2 : plan.person1;
    if (!person) {
      warnings.push({ field: `otherIncome[${i}].person`, message: 'person 2 is not in the plan; row ignored', level: 'note' });
      return;
    }
    const paid = streamValues(row.amount, row.countedShare, person.age, row.startAge, row.endAge, len);
    if (row.risesWithInflation) {
      recurring.push({ label: row.label, values: paid });
      return;
    }
    incomeNominal ??= new Array<number>(len).fill(0);
    for (let j = 0; j < len; j++) incomeNominal[j] += paid[j];
    const g = 1 + plan.assumedInflation;
    recurring.push({ label: row.label, values: paid.map((x, j) => x / g ** j), fixedDollars: row.amount * row.countedShare });
  });
  const oneOffs: StreamInput[] = [];
  const oneOff = new Array<number>(len).fill(0);
  plan.oneOffs.forEach((row, i) => {
    const j = row.year - plan.currentYear;
    if (j < 0) {
      warnings.push({ field: `oneOffs[${i}].year`, message: 'in the past; ignored', level: 'note' });
      return;
    }
    if (j >= len) {
      warnings.push({ field: `oneOffs[${i}].year`, message: 'after the end of the plan; ignored', level: 'note' });
      return;
    }
    const values = new Array<number>(len).fill(0);
    values[j] = row.amount;
    oneOffs.push({ label: row.label, values });
    oneOff[j] += row.amount;
  });
  const income = new Array<number>(len).fill(0);
  for (const s of recurring) if (s.fixedDollars === undefined) for (let j = 0; j < len; j++) income[j] += s.values[j];
  return { recurring, oneOffs, income, ...(incomeNominal ? { incomeNominal } : {}), oneOff, warnings };
}

export interface PlanInputsOptions {
  /** Use the January fields for year 0 (default true). */
  january?: boolean;
  /**
   * Rule to run (default combined). The comparison rules have no floor, so none is passed on for
   * them: what the floor would mean under another rule is not theirs to answer.
   */
  rule?: RuleName;
  /** Starting rate of the fixed, Vanguard and Guyton-Klinger rules (default 0.04). */
  rate?: number;
}

/** The parameters a starting rate gives a rule; the combined rule and VPW have none. */
export function rateParams(rule: RuleName, rate = 0.04): RuleParams {
  return rule === 'fixed' || rule === 'vanguard' || rule === 'gk' ? { rate } : {};
}

export interface PlanEngine {
  /** Engine inputs for the rule asked for (default combined). */
  inputs: EngineInputs;
  /** Streams for the PV breakdown. */
  streams: StreamInput[];
  /** Conversion warnings. */
  warnings: PlanWarning[];
}

/** Statement (nominal) return to the shock basis. */
function toBasis(nominal: number, inflation: number | null, basis: ReturnBasis): number {
  if (basis === 'nominal') return nominal;
  return (1 + nominal) / (1 + (inflation ?? 0)) - 1;
}

/** Converts a plan into engine inputs. */
export function planToEngine(plan: Plan, opts: PlanInputsOptions = {}): PlanEngine {
  const st = planStreams(plan);
  const warnings = st.warnings.slice();
  const rule = opts.rule ?? 'combined';
  const F = rule === 'combined' ? effectiveFloor(plan) : 0;
  const shockOn = plan.shock.on && plan.floorOn && F > 0;
  const inputs: EngineInputs = {
    rule,
    ruleParams: rateParams(rule, opts.rate),
    portfolio: plan.portfolio,
    age: plan.person1.age,
    youngerAge: Math.min(...planPeople(plan).map((x) => x.age)),
    horizon: planHorizon(plan),
    capeUS: plan.capeUS,
    capeEx: plan.capeEx,
    wUS: plan.usShare,
    stockShare: plan.stockShare,
    rBond: plan.bondReturn,
    fee: plan.fee,
    haircut: plan.haircut,
    returnOverride: plan.returnOverride,
    income: st.income,
    ...(st.incomeNominal ? { incomeNominal: st.incomeNominal, assumedInflation: plan.assumedInflation } : {}),
    oneOff: st.oneOff,
    floor: F,
    tilt: plan.tilt,
    baseGrowth: plan.baseGrowth,
    baseCapShare: 2 / 3,
    shock: {
      ...DEFAULT_SHOCK,
      enabled: shockOn,
      variant: plan.shock.variant,
      basis: plan.shock.basis,
      bunker: plan.shock.bunker,
      deep: plan.shock.deep,
      recoveryShare: plan.shock.recoveryShare,
    },
    // Rule 1.1.0: the limit on cuts from the plan; never a cap on rises on the page.
    collar: { ...DEFAULT_COLLAR, enabled: plan.cutLimit.on, maxCut: plan.cutLimit.maxCut, maxRaise: null },
    guardrails: { ...DEFAULT_GUARDRAILS },
    valuation: 'us',
    currentYear: plan.currentYear,
  };
  if (opts.january !== false) {
    const j = plan.january;
    const infl = j.lastYearInflation;
    const needsInflation = j.lastYearBase !== null || j.lastYearPlanned !== null || (j.lastYearReturn !== null && plan.shock.basis === 'real');
    if (needsInflation && infl === null) {
      warnings.push({ field: 'january.lastYearInflation', message: 'missing; last year\'s figures are taken as already in today\'s dollars', level: 'note' });
    }
    if (j.lastYearBase !== null) inputs.basePrev = j.lastYearBase * (1 + (infl ?? 0));
    // Last year's planned spending (not what was actually spent) feeds the limit on cuts (spec section 10).
    if (j.lastYearPlanned !== null) inputs.spendPrev = j.lastYearPlanned * (1 + (infl ?? 0));
    if (j.lastYearReturn !== null) inputs.retPrev = toBasis(j.lastYearReturn, infl, plan.shock.basis);
    if (j.returnYearBefore !== null) {
      let infl2 = j.inflationYearBefore;
      if (infl2 === null && plan.shock.basis === 'real') {
        infl2 = infl;
        warnings.push({ field: 'january.inflationYearBefore', message: 'missing; last year\'s inflation is used', level: 'note' });
      }
      inputs.retPrev2 = toBasis(j.returnYearBefore, infl2, plan.shock.basis);
    }
    if (j.peakBalance !== null) inputs.peak = j.peakBalance;
  }
  return { inputs, streams: [...st.recurring, ...st.oneOffs], warnings };
}

// ---------------------------------------------------------------------------------------------
// Plan-level results
// ---------------------------------------------------------------------------------------------

/** amount x (1 - rate). */
export function afterTax(amount: number, rate: number): number {
  return amount * (1 - rate);
}

export interface BufferCheck {
  /** Peak balance entered. */
  peak: number;
  /** Portfolio now. */
  portfolio: number;
  /** How far below the peak (decimal; negative when above it). */
  belowPeak: number;
  /** True when more than 10% below the peak: spend the T-bill buffer first. */
  spendBuffer: boolean;
}

/**
 * Buffer check: null when no peak balance is given. Not part of the rule and not shown on the page
 * in version 1: research B4 found that a cash buffer spent on this signal made almost no difference
 * (spec section 15). Kept so existing callers keep working.
 */
export function bufferCheck(plan: Plan): BufferCheck | null {
  const peak = plan.january.peakBalance;
  if (peak === null || !(peak > 0)) return null;
  const belowPeak = 1 - plan.portfolio / peak;
  return { peak, portfolio: plan.portfolio, belowPeak, spendBuffer: belowPeak > 0.1 };
}

export interface PlanThisYear {
  /** The engine's this-year result (pre-tax). */
  result: ThisYearResult;
  /** After-tax amounts, real $ (yearly and monthly). */
  afterTax: { spend: number; base: number; bonus: number; monthlySpend: number; monthlyBase: number; monthlyBonus: number };
  /** Floor in effect, real $. */
  floor: number;
  /** H0. */
  horizon: number;
  /** Buffer check, or null. */
  buffer: BufferCheck | null;
  /** Conversion warnings. */
  warnings: PlanWarning[];
}

/** This year's numbers for a plan. */
export function planThisYear(plan: Plan, opts: PlanInputsOptions = {}): PlanThisYear {
  const pe = planToEngine(plan, opts);
  const result = thisYear(pe.inputs, pe.streams);
  const t = plan.taxRate;
  return {
    result,
    afterTax: {
      spend: afterTax(result.spend, t),
      base: afterTax(result.base, t),
      bonus: afterTax(result.bonus, t),
      monthlySpend: afterTax(result.monthly.spend, t),
      monthlyBase: afterTax(result.monthly.base, t),
      monthlyBonus: afterTax(result.monthly.bonus, t),
    },
    floor: pe.inputs.floor,
    horizon: pe.inputs.horizon,
    buffer: bufferCheck(plan),
    warnings: pe.warnings,
  };
}

export interface SensitivityItem {
  /** Stable key, e.g. "capeUS-25". */
  key: string;
  /** Short label. */
  label: string;
  /** First-year total T under the change, real $/year (pre-tax). */
  total: number;
  /** First-year planned spending under the change (differs from total only in shock years). */
  spend: number;
  /** total minus the plan's own total. */
  delta: number;
}

/**
 * First-year totals under: US CAPE 25 and 45 (ex-US unchanged), plan-to age 95 and 105 (every
 * person), Social Security counted at 0%, 80% and 100% (every person with a known benefit).
 */
export function sensitivity(plan: Plan): { base: number; items: SensitivityItem[] } {
  const base = planThisYear(plan).result.total;
  const variants: { key: string; label: string; plan: Plan }[] = [];
  for (const cape of [25, 45]) variants.push({ key: `capeUS-${cape}`, label: `US CAPE ${cape}`, plan: { ...plan, capeUS: cape } });
  for (const age of [95, 105]) {
    variants.push({
      key: `planTo-${age}`,
      label: `Plan to age ${age}`,
      plan: {
        ...plan,
        person1: { ...plan.person1, planToAge: age },
        person2: plan.person2 ? { ...plan.person2, planToAge: age } : null,
      },
    });
  }
  for (const share of [0, 0.8, 1]) {
    variants.push({
      key: `ssCounted-${Math.round(share * 100)}`,
      label: `Social Security counted at ${Math.round(share * 100)}%`,
      plan: {
        ...plan,
        socialSecurity: {
          person1: { ...plan.socialSecurity.person1, countedShare: share },
          person2: { ...plan.socialSecurity.person2, countedShare: share },
        },
      },
    });
  }
  const items = variants.map((v) => {
    const r = planThisYear(v.plan).result;
    return { key: v.key, label: v.label, total: r.total, spend: r.spend, delta: r.total - base };
  });
  return { base, items };
}

export interface PlanSimulation {
  /** Engine inputs used. */
  inputs: EngineInputs;
  /** Every full historical window. */
  historical: HistoricalRun;
  /** The fixed-return path. */
  fixed: PathResult;
  /** Percentiles by age. */
  percentiles: AgePercentiles;
  /** Decade averages. */
  decades: DecadeAverage[];
  /** Risk summary. */
  risk: RiskSummary;
  /** End balances at the plan-to age. */
  endBalances: EndBalances;
  /** The representative bad start year for the replay. */
  badYear: BadYearPick | null;
}

/** Historical and fixed-return simulations with every aggregate the page shows. */
export function planSimulate(plan: Plan, data: ReturnsData, opts: PlanInputsOptions = {}): PlanSimulation {
  const { inputs } = planToEngine(plan, opts);
  const historical = simulateHistorical(inputs, data);
  const percentiles = percentilesByAge(historical);
  return {
    inputs,
    historical,
    fixed: simulateFixed(inputs),
    percentiles,
    decades: decadeAverages(percentiles),
    risk: riskSummary(historical, inputs.floor),
    endBalances: endBalances(historical),
    badYear: representativeBadYear(historical),
  };
}

/** Replays one start year for the plan (partial when the data ends first). */
export function planReplay(plan: Plan, data: ReturnsData, startYear: number, opts: PlanInputsOptions = {}): PathResult | null {
  return replayStartYear(planToEngine(plan, opts).inputs, data, startYear);
}

/** The combined rule and the four comparison rules on the plan's inputs. */
export function planCompare(plan: Plan, data: ReturnsData, opts: CompareOptions & PlanInputsOptions = {}): CompareEntry[] {
  return compareRules(planToEngine(plan, opts).inputs, data, opts);
}

/** Highest floor that never failed, for the plan (floor switched on). */
export function planSafeFloor(plan: Plan, data: ReturnsData, opts: PlanInputsOptions = {}): SolverResult {
  const { inputs } = planToEngine({ ...plan, floorOn: true }, opts);
  inputs.shock = { ...inputs.shock, enabled: plan.shock.on };
  return highestSafeFloor(inputs, data);
}

/** Where a plan's floor comes from (spec section 7). */
export type FloorSource = 'off' | 'worked-out' | 'carried' | 'own';

export function floorSource(plan: Plan, opts: PlanInputsOptions = {}): FloorSource {
  if (!plan.floorOn) return 'off';
  if (!plan.floorFollowsPortfolio) return 'own';
  return opts.january !== false && plan.january.lastYearBase !== null ? 'carried' : 'worked-out';
}

/** The plan with this floor filled in. */
export function withFloor(plan: Plan, floor: number): Plan {
  return { ...plan, floor, floorFollowsPortfolio: false };
}

/** Last year's base in today's dollars, for a floor carried forward in January. */
export function carriedFloor(plan: Plan): number {
  return (plan.january.lastYearBase ?? 0) * (1 + (plan.january.lastYearInflation ?? 0));
}

/**
 * The plan with its floor filled in: the highest that never failed (0 when there is none), last
 * year's base carried forward, or the typed one. Everything that reports on a plan starts here.
 */
export function resolveFloor(plan: Plan, data: ReturnsData, opts: PlanInputsOptions = {}): Plan {
  const source = floorSource(plan, opts);
  if (source === 'carried') return withFloor(plan, carriedFloor(plan));
  if (source === 'worked-out') return withFloor(plan, planSafeFloor(plan, data, opts).value ?? 0);
  return plan;
}

/** Portfolio needed for a floor (default: the plan's floor in effect, or 3% of the portfolio when off). */
export function planPortfolioForFloor(plan: Plan, data: ReturnsData, floor?: number, opts: PlanInputsOptions = {}): SolverResult {
  const F = floor ?? (plan.floorOn ? effectiveFloor(plan) : plan.floorShare * plan.portfolio);
  const { inputs } = planToEngine({ ...plan, floorOn: true, floorFollowsPortfolio: false, floor: F }, opts);
  inputs.shock = { ...inputs.shock, enabled: plan.shock.on };
  return portfolioForFloor(inputs, data, F);
}
