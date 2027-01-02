// Public types of the calculation engine (docs/spec/rule-v1.md).
//
// Conventions used in every comment below:
// - "real $" means today's dollars (inflation-adjusted). All engine money is real $ unless a field
//   says otherwise.
// - Rates are decimals (0.04 = 4%), never percentages.
// - "year index" k counts years from now: k = 0 is this year.
// Every result object is plain JSON-serialisable data (no classes, no functions), so a Web Worker
// can post it as-is. NaN never appears in results; "not applicable" is `null`.

// ---------------------------------------------------------------------------------------------
// Parameters of the combined rule's components
// ---------------------------------------------------------------------------------------------

/** Which shock-rule variant runs (docs/research/2026-12-31-research-brief.md section B1). */
export type ShockVariant = 'off' | 'cliff' | 'graduated' | 'half' | 'cliff-drawdown';

/** Return basis for the shock test: statement (nominal) or inflation-adjusted (real). */
export type ReturnBasis = 'nominal' | 'real';

/** Valuation reading used for r in the historical simulation (spec section 3, research B3). */
export type ValuationSignal = 'us' | 'blended' | 'none';

/** What kind of year the shock rule says this is. */
export type YearStatus = 'normal' | 'shock' | 'recovery';

export interface ShockParams {
  /** Shock rule switch; default false (rule 1.0.0). The rule is also inactive whenever the floor F is 0 (spec section 7). */
  enabled: boolean;
  /** 'cliff' and 'half': fall (decimal, positive) in last year's return that triggers a bunker year; default 0.20. */
  bunker: number;
  /** Fall (decimal, positive) that also triggers a recovery year the year after; default 0.30. */
  deep: number;
  /** Share of the bonus paid in a recovery year (0..1); default 0.5. */
  recoveryShare: number;
  /** Return basis of the test; default 'nominal'. */
  basis: ReturnBasis;
  /**
   * Variant; default 'graduated' (rule 1.0.0). The page offers 'graduated' and 'cliff'; 'half' and
   * 'cliff-drawdown' are kept for the version 2 sandbox.
   */
  variant: ShockVariant;
  /** 'graduated' only: fall (decimal) at which the bonus starts to shrink; default 0.10. */
  gradStart?: number;
  /** 'half' only: share of the bonus paid after a fall between bunker and deep; default 0.5. */
  halfShare?: number;
  /** 'cliff-drawdown' only: how far (decimal) below its earlier peak the balance must be; default 0.20. */
  drawdown?: number;
}

export interface CollarParams {
  /** Collar switch (on by default from rule 1.1.0: the limit on cuts). */
  enabled: boolean;
  /** Cap on rises over last year's planned spending (decimal); null = no cap (the default, rule 1.1.0). */
  maxRaise: number | null;
  /** Limit on cuts below last year's planned spending (decimal); default 0.25 (rule 1.1.0); null = none. */
  maxCut: number | null;
}

export interface GuardrailParams {
  /** Guardrails switch (off in version 1). */
  enabled: boolean;
  /** Upper guardrail as a multiple of target; default 1.25. */
  upper: number;
  /** Lower guardrail as a multiple of target; default 0.80. */
  lower: number;
  /** Cut applied at the upper guardrail (decimal); default 0.10. */
  cut: number;
  /** Raise applied at the lower guardrail (decimal); default 0.15. */
  raise: number;
}

/** A comparison rule's parameters as stored in inputs and reference files. */
export type RuleParams = Record<string, number | null>;

/** Names of the rules the harness can run. */
export type RuleName = 'combined' | 'fixed' | 'vanguard' | 'gk' | 'vpw';

/** Fixed ("4% rule") parameters. */
export interface FixedParams {
  /** First-year withdrawal as a share of the starting balance; default 0.04. */
  rate: number;
}

/** Vanguard dynamic spending parameters. */
export interface VanguardParams {
  /** Withdrawal rate applied to each year's balance; default 0.04. */
  rate: number;
  /** Largest real raise over last year's withdrawal (decimal); default 0.05. */
  ceiling: number;
  /** Largest real cut below last year's withdrawal (decimal); default 0.025. */
  floor: number;
}

/** Guyton-Klinger decision-rule parameters. */
export interface GkParams {
  /** Initial withdrawal rate; default 0.04. */
  rate: number;
  /** Capital-preservation trigger, multiple of the initial rate; default 1.2. */
  upper: number;
  /** Prosperity trigger, multiple of the initial rate; default 0.8. */
  lower: number;
  /** Cut when the capital-preservation rule fires (decimal); default 0.10. */
  cut: number;
  /** Raise when the prosperity rule fires (decimal); default 0.10. */
  raise: number;
  /** Cap on the nominal inflation raise (decimal); null = no cap (the 2006 rule set, default). 0.06 gives Guyton's 2004 variant. */
  inflationCap: number | null;
  /** The capital-preservation rule is skipped in this many final plan years; default 15. */
  noCutFinalYears: number;
}

/** Variable percentage withdrawal parameters. */
export interface VpwParams {
  /** Assumed real stock growth; default 0.05. */
  stockGrowth: number;
  /** Assumed real bond growth; default 0.019. */
  bondGrowth: number;
  /** The payment is worked out to this age (the younger person's), whatever the plan-to age; default 100. */
  toAge: number;
  /** Cap on the yearly withdrawal rate (decimal); default 0.10. */
  maxRate: number;
}

// ---------------------------------------------------------------------------------------------
// Engine inputs (the shape of `inputs` in tests/reference/*.json, docs/spec/data-format.md)
// ---------------------------------------------------------------------------------------------

export interface EngineInputs {
  /** Rule to run. */
  rule: RuleName;
  /** The comparison rule's own parameters (missing keys take the defaults; null only where a parameter allows it). */
  ruleParams: RuleParams;
  /** Portfolio balance at the start of year 0, before this year's withdrawal (real $). */
  portfolio: number;
  /** Person 1's whole-number age in year 0 (rows report age + k). */
  age: number;
  /** The younger person's age in year 0 (VPW's horizon runs from it); default: age. */
  youngerAge?: number;
  /** H0: years the simulation runs; already includes the 10-year minimum. */
  horizon: number;
  /** Today's US CAPE (used in this-year decisions and the fixed-return path). */
  capeUS: number;
  /** Today's ex-US CAPE. */
  capeEx: number;
  /** Share of the stock holding in US stocks (0..1); ex-US is 1 - wUS. */
  wUS: number;
  /** Share of the portfolio in stocks (0..1), or one value per year index (length horizon). */
  stockShare: number | number[];
  /** Assumed real bond return used in r (decimal). */
  rBond: number;
  /** Annual fees as a share of the portfolio (decimal); subtracted from r and from returns. */
  fee: number;
  /** "What if the future is worse": subtracted from every simulated year's return (0..0.02). Not in r. */
  haircut: number;
  /** User's assumed gross real return (decimal), replacing rGross in every year; null = calculated. */
  returnOverride: number | null;
  /** Recurring outside income by year index, real $, already times its counted share (length horizon + 10; missing = 0). */
  income: number[];
  /**
   * Recurring income that does not rise with inflation, by year index, in the dollars of the year it
   * is paid, already times its counted share. Divided by the price level to get real $ (spec section 5).
   */
  incomeNominal?: number[];
  /** How fast prices are assumed to rise (decimal) when such income is valued ahead; default 0.025. */
  assumedInflation?: number;
  /** Signed one-off amounts by year index, real $ (+ arriving, - cost); missing = 0. */
  oneOff: number[];
  /** Floor F: lowest yearly total spending accepted (real $); 0 when the floor switch is off. */
  floor: number;
  /** Lifetime tilt multiplier (1, 1.05, 1.10). */
  tilt: number;
  /** Yearly real growth of the base (decimal); default 0, so the base stays at the floor (rule 1.2.0). */
  baseGrowth: number;
  /** Cap on the base as a share of the total; default 2/3. */
  baseCapShare: number;
  /** Shock-rule parameters. */
  shock: ShockParams;
  /** Collar parameters (rule 1.1.0: limit on cuts on at 25%, no cap on rises). */
  collar: CollarParams;
  /** Guardrail parameters (off in version 1). */
  guardrails: GuardrailParams;
  /** Valuation signal for r in the historical simulation; default 'us'. */
  valuation?: ValuationSignal;
  /** Calendar year of year index 0, used to label fixed-return and supplied paths; optional. */
  currentYear?: number;
  // January mode (a returning user). When present they are used in year 0 of every path.
  /** Last year's base, real $ (today's dollars). */
  basePrev?: number | null;
  /** Last calendar year's portfolio return on the shock basis (decimal). */
  retPrev?: number | null;
  /** The return of the year before that, on the shock basis (decimal). */
  retPrev2?: number | null;
  /** Last year's planned total spending, real $ (read by the limit on cuts and the guardrails). */
  spendPrev?: number | null;
  /** Highest earlier start-of-year balance, real $ ('cliff-drawdown' only). */
  peak?: number | null;
}

// ---------------------------------------------------------------------------------------------
// This year's decision
// ---------------------------------------------------------------------------------------------

/** What the limit on cuts did this year (spec section 6). Display only. */
export interface CutLimitInfo {
  /** The limit on cuts is switched on (collar enabled with a maxCut). */
  on: boolean;
  /** The limit (decimal), or null when off. */
  maxCut: number | null;
  /** Last year's planned spending, real $; null when there is none (the limit cannot apply). */
  spendPrev: number | null;
  /** spendPrev x (1 - maxCut), before the money-available stop; null when it cannot apply. */
  lowest: number | null;
  /** A = max(P + income + oneOff, 0): the most the limit may hold spending at, real $. */
  available: number;
  /** True when the limit raised the total above the target (T > target). */
  bound: boolean;
  /** True when the limit was stopped at the money available (A below spendPrev x (1 - maxCut)). */
  stoppedAtMoney: boolean;
  /** Planned spending with the collar switched off, same year and inputs, real $. */
  spendWithoutLimit: number;
  /** spend - spendWithoutLimit: what the limit adds to this year's planned spending, real $ (>= 0). */
  held: number;
}

/** How the assumed return r was built (spec section 3). */
export interface ReturnParts {
  /** Weighted earnings yield, wUS / capeUS + wEx / capeEx (decimal). */
  ey: number;
  /** Valuation-based stock return, clamp(0.0175 + ey / 2, 0.03, 0.07) (decimal, real). */
  rVal: number;
  /** Stock return estimate, the average of 4.5% and rVal (decimal, real). */
  rStock: number;
  /** Portfolio return before fees: stock/bond blend, or the override (decimal, real). */
  rGross: number;
  /** Fee subtracted (decimal). */
  fee: number;
  /** r = rGross - fee: the assumed real return used for PV and the payment factor (decimal). */
  r: number;
  /** True when rGross came from the user's override. */
  overridden: boolean;
}

/** One named income stream for a present-value breakdown. */
export interface StreamInput {
  /** Label shown to the user. */
  label: string;
  /** Counted amount by year index, real $ (same indexing as EngineInputs.income). */
  values: number[];
  /** Set when the income does not rise with inflation: the yearly dollars paid. `values` then assumes an inflation rate. */
  fixedDollars?: number;
}

export interface StreamPv {
  /** Label of the stream. */
  label: string;
  /** Present value at the start of this year, real $. */
  pv: number;
}

export interface ThisYearResult {
  /** The assumed return and its parts. */
  ret: ReturnParts;
  /** r, repeated for convenience (decimal, real). */
  r: number;
  /** Years left H used this year. */
  H: number;
  /** Present value of outside money (recurring income plus one-offs), real $. */
  pv: number;
  /** PV per stream, when streams were passed (display only; sums may differ from pv by rounding). */
  pvByStream: StreamPv[] | null;
  /** Total wealth W = max(P + PV, 0), real $. */
  wealth: number;
  /** Start-of-year annuity payment factor (decimal of W). */
  factor: number;
  /**
   * Set when outside money still to come does not raise this year's total in full, because it has not
   * arrived yet (spec section 6): the years until it arrives, what there is to spend in them and the
   * payment factor over them. Null otherwise.
   */
  arrival: { years: number; wealth: number; factor: number } | null;
  /** target = W * factor * tilt (arrival's wealth and factor when set), never above the money available, real $/year. */
  target: number;
  /** T: target after the collar and guardrails (equals target when both are off), real $/year. */
  total: number;
  /** The limit on cuts this year (spec section 6). */
  cutLimit: CutLimitInfo;
  /** Base, real $/year. */
  base: number;
  /** Bonus = max(T - base, 0), real $/year. */
  bonus: number;
  /** Share of the bonus paid this year (1 normal, 0 shock, 0.5 recovery under 'cliff'). */
  bonusShare: number;
  /** Planned total spending this year, real $/year. */
  spend: number;
  /** Shock status. */
  status: YearStatus;
  /** Outside income received this year (counted), real $. */
  income: number;
  /** One-off amount this year (signed), real $. */
  oneOff: number;
  /** need = spend - income - oneOff; negative means a surplus is added to the portfolio, real $. */
  need: number;
  /** Portfolio withdrawal = min(need, P), real $ (negative = deposit). */
  withdrawal: number;
  /** Withdrawal as a share of the portfolio (decimal); null when the portfolio is 0. */
  withdrawalShare: number | null;
  /** Part of planned spending the portfolio cannot cover, real $ (0 unless exhausted). */
  shortfall: number;
  /** spend - shortfall, real $. */
  spendActual: number;
  /** spendActual < F - 0.005. */
  failed: boolean;
  /** Per-month figures (amount / 12), real $/month. */
  monthly: { spend: number; base: number; bonus: number; withdrawal: number };
}

// ---------------------------------------------------------------------------------------------
// Return paths and simulation results
// ---------------------------------------------------------------------------------------------

/** One return path for the harness. Arrays are indexed by year index k and have `length` entries. */
export interface ReturnPath {
  /** 'historical' (from the data file), 'fixed' (returns equal r) or 'supplied' (tests, bootstrap). */
  kind: 'historical' | 'fixed' | 'supplied';
  /** Human label, e.g. "1929" or "fixed". */
  label: string;
  /** First calendar year of a historical path; null otherwise. */
  startYear: number | null;
  /** Number of years in the path. */
  length: number;
  /** True when the path is shorter than the plan horizon (named-year replay only). */
  partial: boolean;
  /** Calendar year of each entry, or null. */
  calendarYear: (number | null)[];
  /** Real US stock total return per year (decimal). Ignored when portfolioReal is given. */
  usStock: number[];
  /** Real ex-US stock total return per year, in US dollars (decimal). */
  exUsStock: number[];
  /** Real bond return per year (decimal). */
  bond: number[];
  /** US inflation per year (decimal); 0 on the fixed path. */
  inflation: number[];
  /** US valuation reading (CAPE) at January of each year, used for r. */
  capeUS: number[];
  /** Ex-US valuation reading used for r (equals capeUS under the 'us' signal). */
  capeEx: number[];
  /** When present: the portfolio's real return per year, used as-is (fees and haircut already applied). */
  portfolioReal?: number[];
}

/** One row of a year-by-year path (spec section 12). */
export interface YearRow {
  /** Calendar year, or null for a path with no calendar. */
  year: number | null;
  /** Year index k. */
  k: number;
  /** Person 1's age this year. */
  age: number;
  /** Start-of-year balance before the withdrawal, real $. */
  balance: number;
  /** Assumed real return r used this year (decimal). */
  r: number;
  /** Years left H this year. */
  H: number;
  /** PV of outside money this year, real $ (0 for comparison rules). */
  pv: number;
  /** Combined rule: target = W * factor * tilt. Comparison rules: the scheduled withdrawal. Real $. */
  target: number;
  /** T after collar and guardrails (combined); scheduled withdrawal (comparison). Real $. */
  total: number;
  /** Base, real $ (0 for comparison rules). */
  base: number;
  /** Bonus, real $ (0 for comparison rules). */
  bonus: number;
  /** Planned spending, real $. Comparison rules: w + income with w the amount paid (spec section 11). */
  spend: number;
  /** Spending actually paid, real $. */
  spendActual: number;
  /** Portfolio withdrawal, real $ (negative = deposit of surplus income). */
  withdrawal: number;
  /** Comparison rules: the withdrawal the rule scheduled before the money-available limit, real $. Null for the combined rule. */
  scheduled: number | null;
  /** Shortfall (planned minus paid), real $. */
  shortfall: number;
  /** Counted recurring outside income this year, real $. */
  income: number;
  /** Signed one-off amount this year, real $. */
  oneOff: number;
  /** Shock status. */
  status: YearStatus;
  /** Share of the bonus paid. */
  bonusShare: number;
  /** Stock share s this year (decimal). */
  stockShare: number;
  /** Portfolio real return this year, after fee and haircut (decimal). */
  realReturn: number;
  /** Nominal return (1 + real)(1 + inflation) - 1 (decimal). */
  nominalReturn: number;
  /** Inflation this year (decimal). */
  inflation: number;
  /** Balance at the end of the year (start of next year), real $. */
  endBalance: number;
  /** The floor (combined) or the scheduled amount (comparison) could not be paid. */
  failed: boolean;
  /** Paid less than planned (spendActual < spend - 0.005): "ran out of money". */
  ranOut: boolean;
}

export interface PathResult {
  /** Rule that produced the path. */
  rule: string;
  /** Path kind. */
  kind: ReturnPath['kind'];
  /** Path label. */
  label: string;
  /** First calendar year (historical), else null. */
  startYear: number | null;
  /** True for a partial window (named replay only; never in percentile results). */
  partial: boolean;
  /** Years simulated. */
  years: number;
  /** Plan horizon H0. */
  horizon: number;
  /** Any year failed. */
  failed: boolean;
  /** Number of failed years. */
  failedYears: number;
  /** Any year paid less than planned. */
  ranOut: boolean;
  /** Year-by-year rows (empty when rows were not collected). */
  rows: YearRow[];
}

export interface HistoricalRun {
  /** Rule that produced the paths. */
  rule: string;
  /** Plan horizon H0. */
  horizon: number;
  /** Full start-year windows, in start-year order. */
  paths: PathResult[];
  /** Number of full windows used. */
  windows: number;
  /** First and last start years used (null when none fit). */
  firstStartYear: number | null;
  lastStartYear: number | null;
  /** True when fewer than 20 full windows fit (spec section 10): tell the user. */
  fewWindows: boolean;
}

/** The returns data file (docs/spec/data-format.md). */
export interface ReturnsData {
  meta?: unknown;
  /** Calendar year of entry 0. */
  firstYear: number;
  /** Calendar year of the last entry. */
  lastYear: number;
  /** Real US stock total returns (decimal). */
  usStock: number[];
  /** Real ex-US stock total returns in US dollars (decimal). */
  exUsStock: number[];
  /** Real US bond returns (decimal). */
  usBond: number[];
  /** Real bill returns (decimal). */
  bill: number[];
  /** US inflation (decimal). */
  inflation: number[];
  /** US CAPE at January; null before it exists. */
  capeUS: (number | null)[];
  /** Optional ex-US valuation proxy (CAPE-like), for the 'blended' signal. */
  valuationEx?: (number | null)[];
}

// ---------------------------------------------------------------------------------------------
// Aggregates (spec section 12) and comparison
// ---------------------------------------------------------------------------------------------

export interface PercentileSeries {
  /** 10th percentile by year index. */
  p10: number[];
  /** Median by year index. */
  p50: number[];
  /** 90th percentile by year index. */
  p90: number[];
}

export interface AgePercentiles {
  /** Person 1's age for each index. */
  ages: number[];
  /** Calendar-free year index for each entry. */
  k: number[];
  /** Actual spending percentiles, real $/year. */
  spend: PercentileSeries;
  /** Start-of-year balance percentiles, real $. */
  balance: PercentileSeries;
  /** Number of start years behind each percentile. */
  windows: number;
}

export interface DecadeAverage {
  /** Decade label age, e.g. 40 for the 40s. */
  decade: number;
  /** First and last age of the band that falls inside the plan. */
  fromAge: number;
  toAge: number;
  /** Mean of the 10th-percentile spending series over the band, real $/year. */
  p10: number;
  /** Mean of the median series over the band, real $/year. */
  p50: number;
  /** Mean of the 90th-percentile series over the band, real $/year. */
  p90: number;
}

export interface WhereWhen {
  /** Start year of the path (null for a path without one). */
  startYear: number | null;
  /** Person 1's age in that year. */
  age: number;
  /** Year index. */
  k: number;
}

export interface LargestCut extends WhereWhen {
  /** Fall in actual spending as a share of the prior year (decimal, positive). */
  share: number;
  /** Spending the year before and that year, real $. */
  from: number;
  to: number;
}

export interface RiskSummary {
  /** Number of full windows summarised. */
  windows: number;
  /** Floor used, real $. */
  floor: number;
  /** Start years whose actual spending touched the floor (spend <= F + 0.005), with year counts. */
  floorTouches: { startYear: number | null; years: number }[];
  /** Sum of floor-touching years over all start years. */
  floorYears: number;
  /** Start years that failed, with the count of failed years and the first failing age. */
  failed: { startYear: number | null; years: number; firstAge: number }[];
  /** Start years that ran out of money (paid less than planned). */
  ranOut: { startYear: number | null; years: number; firstAge: number }[];
  /** Largest one-year fall in actual spending; null when spending never fell. */
  largestCut: LargestCut | null;
  /** Shock and recovery years per start year. */
  shocks: { startYear: number | null; shock: number; recovery: number }[];
  /** Totals over all start years. */
  shockYears: number;
  recoveryYears: number;
  /** Lowest yearly actual spending and where it happened. */
  lowestSpend: (WhereWhen & { value: number }) | null;
}

export interface EndBalances {
  /** End balance (at the plan-to age) per start year, real $. */
  values: { startYear: number | null; value: number }[];
  /** Percentiles across start years, real $. */
  p10: number;
  p50: number;
  p90: number;
}

export interface ComparisonSummary {
  /** Rule name. */
  rule: string;
  /** Number of start years. */
  windows: number;
  /** Average actual spending over the first ten years: across start years, real $/year. */
  firstDecade: { p10: number; median: number };
  /** Lowest single year: worst over all start years, and the median start year's lowest. */
  lowestYear: { worst: number; worstStartYear: number | null; worstAge: number; median: number };
  /** Largest one-year cut; null if spending never fell. */
  largestCut: LargestCut | null;
  /** End balance across start years, real $. */
  endBalance: { p10: number; median: number };
  /** Number of start years that failed and which. */
  failedCount: number;
  failedStartYears: (number | null)[];
  /** Lifetime average actual spending across start years, real $/year. */
  lifetime: { p10: number; median: number };
}

export interface BadYearPick {
  /** Start year whose lifetime average spending is nearest the 10th percentile. */
  startYear: number | null;
  /** That start year's lifetime average spending, real $/year. */
  lifetimeAverage: number;
  /** The 10th percentile of lifetime averages, real $/year. */
  p10: number;
}

export interface SolverResult {
  /** The answer, real $ (floor to the nearest $100, portfolio to the nearest $1,000); null if none found. */
  value: number | null;
  /** Number of historical start years each trial tested. */
  startYearsTested: number;
  /** Number of full simulations run. */
  evaluations: number;
  /** True when the answer sits at the search's upper bound (the true answer may be higher). */
  atUpperBound: boolean;
  /** Human-readable notes. */
  notes: string[];
}
