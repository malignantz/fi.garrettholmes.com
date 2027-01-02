// Default parameter values (docs/spec/rule-v1.md, docs/research/comparison-rules.md).
import type {
  CollarParams,
  EngineInputs,
  FixedParams,
  GkParams,
  GuardrailParams,
  ShockParams,
  VanguardParams,
  VpwParams,
} from './types';

/**
 * Shock rule (spec section 8, rule 1.0.0): off by default; switched on, the variant is 'graduated'
 * on the nominal basis (the bonus shrinks in a straight line from a 10% fall to none at 30%, and
 * half the bonus is paid the year after a fall of 30% or more). 'cliff' is the all-or-nothing form.
 */
export const DEFAULT_SHOCK: Readonly<ShockParams> = Object.freeze({
  enabled: false,
  bunker: 0.2,
  deep: 0.3,
  recoveryShare: 0.5,
  basis: 'nominal',
  variant: 'graduated',
  gradStart: 0.1,
  halfShare: 0.5,
  drawdown: 0.2,
});

/**
 * Collar (spec section 6, rule 1.1.0): a limit on cuts of 25% a year below last year's planned
 * spending, on by default, and no cap on rises. Research B5: tighter limits made plans fail.
 */
export const DEFAULT_COLLAR: Readonly<CollarParams> = Object.freeze({
  enabled: true,
  maxRaise: null,
  maxCut: 0.25,
});

export const DEFAULT_GUARDRAILS: Readonly<GuardrailParams> = Object.freeze({
  enabled: false,
  upper: 1.25,
  lower: 0.8,
  cut: 0.1,
  raise: 0.15,
});

export const DEFAULT_FIXED: Readonly<FixedParams> = Object.freeze({ rate: 0.04 });

export const DEFAULT_VANGUARD: Readonly<VanguardParams> = Object.freeze({
  rate: 0.04,
  ceiling: 0.05,
  floor: 0.025,
});

export const DEFAULT_GK: Readonly<GkParams> = Object.freeze({
  rate: 0.04,
  upper: 1.2,
  lower: 0.8,
  cut: 0.1,
  raise: 0.1,
  inflationCap: null,
  noCutFinalYears: 15,
});

export const DEFAULT_VPW: Readonly<VpwParams> = Object.freeze({
  stockGrowth: 0.05,
  bondGrowth: 0.019,
  toAge: 100,
  maxRate: 0.1,
});

/** Constants of the return estimate (spec section 3). */
export const RETURN_CONSTANTS = Object.freeze({
  /** Intercept of the valuation-based return. */
  valIntercept: 0.0175,
  /** Weight on the earnings yield. */
  valSlope: 0.5,
  /** Clamp of the valuation-based return. */
  valMin: 0.03,
  valMax: 0.07,
  /** Long-run anchor averaged with rVal. */
  anchor: 0.045,
});

/** Minimum years left (spec section 4). */
export const MIN_YEARS_LEFT = 10;

/** Tolerance used for the floor and ran-out tests (spec section 9), dollars. */
export const CENT_TOLERANCE = 0.005;

/** How fast prices are assumed to rise, for income that does not rise with them (spec section 5). */
export const DEFAULT_ASSUMED_INFLATION = 0.025;

/** The combined-rule inputs a caller may leave out. */
export type EngineInputsInit = Omit<
  EngineInputs,
  'rule' | 'ruleParams' | 'baseGrowth' | 'baseCapShare' | 'shock' | 'collar' | 'guardrails' | 'haircut' | 'returnOverride' | 'oneOff' | 'income' | 'tilt'
> &
  Partial<Pick<EngineInputs, 'rule' | 'ruleParams' | 'baseGrowth' | 'baseCapShare' | 'haircut' | 'returnOverride' | 'oneOff' | 'income' | 'tilt'>> & {
    shock?: Partial<ShockParams>;
    collar?: Partial<CollarParams>;
    guardrails?: Partial<GuardrailParams>;
  };

/** Fills every optional engine input with its default. Pure; does not modify its argument. */
export function withDefaults(init: EngineInputsInit): EngineInputs {
  return {
    ...init,
    rule: init.rule ?? 'combined',
    ruleParams: { ...(init.ruleParams ?? {}) },
    income: init.income ? init.income.slice() : [],
    oneOff: init.oneOff ? init.oneOff.slice() : [],
    tilt: init.tilt ?? 1,
    haircut: init.haircut ?? 0,
    returnOverride: init.returnOverride ?? null,
    baseGrowth: init.baseGrowth ?? 0.04,
    baseCapShare: init.baseCapShare ?? 2 / 3,
    shock: { ...DEFAULT_SHOCK, ...(init.shock ?? {}) },
    collar: { ...DEFAULT_COLLAR, ...(init.collar ?? {}) },
    guardrails: { ...DEFAULT_GUARDRAILS, ...(init.guardrails ?? {}) },
  };
}
