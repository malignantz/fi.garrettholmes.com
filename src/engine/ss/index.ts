// Social Security engine: parse an earnings record, compute the PIA, adjust
// for claiming age. Pure functions; nothing is stored or transmitted.

export { parseEarnings, FIRST_EARNINGS_YEAR } from './parse';
export type { EarningsRow, ParseResult, ParseOptions } from './parse';

export { computeBenefit, COMPUTATION_YEARS, COMPUTATION_MONTHS, CREDITS_NEEDED, MIN_BIRTH_YEAR } from './benefit';
export type {
  BenefitInput,
  BenefitResult,
  YearLine,
  PiaSlice,
  ColaStep,
  FutureWork,
  FutureWorkSpan,
  FutureWorkYears,
  YearSource,
} from './benefit';

export {
  fullRetirementAge,
  claimingAdjustment,
  benefitAtClaimAge,
  benefitFromKnownAmount,
  MIN_CLAIM_AGE_MONTHS,
  MAX_CLAIM_AGE_MONTHS,
} from './claiming';
export type { FullRetirementAge, ClaimingAdjustment, KnownBenefitInput, KnownBenefitResult } from './claiming';

export { quickEstimate } from './quick';
export { benefitFromPortfolio, DEFAULT_SAVINGS_RATE, FIRST_WORK_AGE } from './fromPortfolio';
export type { FromPortfolioInput, FromPortfolioResult } from './fromPortfolio';
export type { QuickInput, QuickResult } from './quick';

export { defaultTables } from './tables';
export type { SsaTables, TrusteesFigures, AgeYM } from './tables';
