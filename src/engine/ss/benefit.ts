// Social Security retirement benefit from an earnings record.
//
// Method (SSA: ssa.gov/OACT/cola/awifactors.html, piaformula.html,
// ProgData/retirebenefit1.html and retirebenefit2.html):
//  1. cap each year's earnings at that year's taxable maximum;
//  2. index each year before the indexing year (year of eligibility - 2, the
//     year the person turns 60) by AWI[indexing year] / AWI[year]; later years
//     at face value; indexed amounts rounded to the cent;
//  3. sum the highest 35 indexed years (missing years count as zero) and divide
//     by 420 months; round down to the dollar (AIME);
//  4. PIA = 90% / 32% / 15% of the AIME slices at the bend points for the year
//     of eligibility (the year of turning 62); round down to the dime;
//  5. for people already eligible, apply each published COLA from the year of
//     eligibility on, rounding down to the dime after each.
//
// Two paths:
//  (a) "actual": the person turned 62 on or before currentYear (and that year's
//      bend points are published). Their own eligibility year, indexing year
//      and COLAs are used, as SSA does.
//  (b) "shortcut": younger people are treated as turning 62 in the latest year
//      with published bend points. The result is in today's wage-adjusted
//      dollars. Earnings from the indexing year on, and all planned future
//      work (entered in today's dollars), count at face value.
//
// Pure: nothing is stored or sent. Rounding follows SSA's Online Calculator.

import { fullRetirementAge, type FullRetirementAge } from './claiming';
import { FIRST_EARNINGS_YEAR, type EarningsRow } from './parse';
import { defaultTables, lookup, maxYear, type SsaTables } from './tables';

export const COMPUTATION_YEARS = 35;
export const COMPUTATION_MONTHS = COMPUTATION_YEARS * 12;
export const CREDITS_NEEDED = 40;
/** Earliest birth year handled (35 computation years and modern bend points apply from 1930 on). */
export const MIN_BIRTH_YEAR = 1930;

export interface FutureWorkSpan {
  fromYear: number;
  toYear: number;
  /** Annual earnings in today's dollars. */
  salary: number;
}

export interface FutureWorkYears {
  /** Number of years, starting with currentYear. */
  years: number;
  salary: number;
}

export type FutureWork = FutureWorkSpan[] | FutureWorkYears;

export interface BenefitInput {
  birthYear: number;
  rows: ReadonlyArray<Pick<EarningsRow, 'year' | 'earnings'> & { notRecorded?: boolean }>;
  futureWork?: FutureWork;
  currentYear: number;
  tables?: SsaTables;
}

export type YearSource = 'record' | 'future';

export interface YearLine {
  year: number;
  /** Age reached during the year. */
  age: number;
  earnings: number;
  taxMax: number;
  capped: number;
  /** AWI[indexing year] / AWI[year], or 1 at face value. */
  indexFactor: number;
  indexed: number;
  top35: boolean;
  source: YearSource;
  /** Credits (quarters of coverage) earned; for years before 1978 the most that could have been earned. */
  credits: number;
  notRecorded?: boolean;
}

export interface PiaSlice {
  rate: number;
  from: number;
  /** Upper end of the slice, or null for the top slice. */
  to: number | null;
  /** AIME dollars in this slice. */
  amount: number;
  /** rate x amount, unrounded. */
  value: number;
}

export interface ColaStep {
  year: number;
  percent: number;
  piaAfter: number;
}

export interface BenefitResult {
  method: 'actual' | 'shortcut';
  birthYear: number;
  /** Year of eligibility used (year of turning 62, or the shortcut year). */
  eligibilityYear: number;
  /** Year whose wage index earnings are indexed to (eligibilityYear - 2). */
  indexingYear: number;
  indexingAwi: number;
  years: YearLine[];
  yearsWithEarnings: number;
  top35Total: number;
  aime: number;
  bendPoints: [number, number];
  slices: [PiaSlice, PiaSlice, PiaSlice];
  /** Formula PIA before rounding. */
  piaUnrounded: number;
  /** PIA at eligibility, rounded down to the dime. */
  piaAtEligibility: number;
  colas: ColaStep[];
  /** PIA after COLAs, or 0 when not insured. */
  pia: number;
  /** PIA from the formula whether or not the person is insured. */
  formulaPia: number;
  /** Monthly benefit at full retirement age, rounded down to the dollar (0 when not insured). */
  benefitAtFra: number;
  fullRetirementAge: FullRetirementAge;
  credits: number;
  /** 'yes' with 40 credits; 'possibly' when only pre-1978 years could make up the gap; 'no' otherwise. */
  insured: 'yes' | 'possibly' | 'no';
  notes: string[];
}

function cents(x: number): number {
  return Math.round(x * 100);
}

function expandFutureWork(fw: FutureWork | undefined, currentYear: number): FutureWorkSpan[] {
  if (!fw) return [];
  if (Array.isArray(fw)) return fw;
  const years = Math.max(0, Math.floor(fw.years));
  if (years === 0) return [];
  return [{ fromYear: currentYear, toYear: currentYear + years - 1, salary: fw.salary }];
}

export function computeBenefit(input: BenefitInput): BenefitResult {
  const tables = input.tables ?? defaultTables;
  const { birthYear, currentYear } = input;
  const notes: string[] = [];

  if (!Number.isInteger(birthYear) || birthYear < MIN_BIRTH_YEAR || birthYear > currentYear) {
    throw new RangeError(`Birth year must be a whole year from ${MIN_BIRTH_YEAR} to ${currentYear}`);
  }
  const latestElig = Math.min(tables.latestEligibilityYear, maxYear(tables.bendPoints));
  const ownElig = birthYear + 62;
  let method: 'actual' | 'shortcut';
  let eligibilityYear: number;
  if (ownElig <= currentYear && ownElig <= latestElig) {
    method = 'actual';
    eligibilityYear = ownElig;
  } else {
    method = 'shortcut';
    eligibilityYear = latestElig;
    if (ownElig <= currentYear) {
      notes.push(`Bend points for ${ownElig} are not in the tables yet (latest ${latestElig}); the ${latestElig} figures were used.`);
    } else {
      notes.push(
        `You turn 62 in ${ownElig}. As a standard shortcut you are treated as turning 62 in ${eligibilityYear}, ` +
          `so the result is in today's wage-adjusted dollars, not the dollars of ${ownElig}.`,
      );
    }
  }
  const indexingYear = eligibilityYear - 2;
  const indexingAwi = lookup(tables.awi, indexingYear);
  const bp = tables.bendPoints[String(eligibilityYear)];
  if (indexingAwi === undefined || !bp || bp.length < 2) {
    throw new RangeError(`Tables lack the wage index for ${indexingYear} or bend points for ${eligibilityYear}`);
  }
  const b1 = bp[0];
  const b2 = bp[1];
  const latestTaxMaxYear = maxYear(tables.taxMax);
  const latestTaxMax = tables.taxMax[String(latestTaxMaxYear)];

  // Merge the record and planned work. Planned work replaces a record year.
  const earningsByYear = new Map<number, { earnings: number; source: YearSource; notRecorded?: boolean }>();
  let skippedEarly = 0;
  for (const r of input.rows) {
    if (!Number.isFinite(r.year) || !Number.isFinite(r.earnings)) continue;
    if (r.year < FIRST_EARNINGS_YEAR || r.year < birthYear) {
      skippedEarly++;
      continue;
    }
    earningsByYear.set(r.year, { earnings: Math.max(0, r.earnings), source: 'record', notRecorded: r.notRecorded });
  }
  if (skippedEarly) notes.push(`${skippedEarly} year(s) before ${FIRST_EARNINGS_YEAR} or before your birth year were left out.`);
  const replaced: number[] = [];
  for (const span of expandFutureWork(input.futureWork, currentYear)) {
    if (!(span.toYear >= span.fromYear) || !(span.salary >= 0)) continue;
    for (let y = span.fromYear; y <= span.toYear; y++) {
      const prev = earningsByYear.get(y);
      if (prev && prev.source === 'record' && prev.earnings > 0) replaced.push(y);
      earningsByYear.set(y, { earnings: span.salary, source: 'future' });
    }
  }
  if (replaced.length) notes.push(`Planned work replaced the recorded amount for ${replaced.join(', ')}.`);

  let usedLatestCap = false;
  const lines: YearLine[] = [...earningsByYear.entries()]
    .sort((a, b) => a[0] - b[0])
    .map(([year, e]) => {
      let taxMax = lookup(tables.taxMax, year);
      if (taxMax === undefined) {
        taxMax = latestTaxMax;
        usedLatestCap = true;
      }
      const capped = Math.min(e.earnings, taxMax);
      let indexFactor = 1;
      let indexed = capped;
      if (year < indexingYear) {
        const awiY = lookup(tables.awi, year);
        if (awiY === undefined) throw new RangeError(`No wage index for ${year}`);
        indexFactor = indexingAwi / awiY;
        indexed = Math.round(((capped * indexingAwi) / awiY) * 100) / 100;
      }
      let credits: number;
      const qc = lookup(tables.qcAmount, year);
      if (year >= 1978 && qc !== undefined) credits = Math.min(4, Math.floor(capped / qc));
      else if (year >= 1978) credits = Math.min(4, Math.floor(capped / tables.qcAmount[String(maxYear(tables.qcAmount))]));
      else credits = Math.min(4, Math.floor(capped / 50));
      const line: YearLine = { year, age: year - birthYear, earnings: e.earnings, taxMax, capped, indexFactor, indexed, top35: false, source: e.source, credits };
      if (e.notRecorded) line.notRecorded = true;
      return line;
    });
  if (usedLatestCap) notes.push(`Years after ${latestTaxMaxYear} use the ${latestTaxMaxYear} taxable maximum ($${latestTaxMax.toLocaleString('en-US')}), in today's dollars.`);

  // Highest 35 indexed years.
  const ranked = lines
    .filter((l) => l.indexed > 0)
    .sort((a, b) => b.indexed - a.indexed || b.year - a.year)
    .slice(0, COMPUTATION_YEARS);
  for (const l of ranked) l.top35 = true;
  const totalCents = ranked.reduce((s, l) => s + cents(l.indexed), 0);
  const top35Total = totalCents / 100;
  const aime = Math.floor(totalCents / (COMPUTATION_MONTHS * 100));
  const yearsWithEarnings = lines.filter((l) => l.indexed > 0).length;
  if (yearsWithEarnings < COMPUTATION_YEARS) {
    notes.push(`${yearsWithEarnings} year(s) have earnings; the other ${COMPUTATION_YEARS - yearsWithEarnings} of the 35 count as zero.`);
  }

  // PIA formula, exact in cents: 90, 32, 15 percent of whole-dollar slices.
  const s1 = Math.min(aime, b1);
  const s2 = Math.max(0, Math.min(aime, b2) - b1);
  const s3 = Math.max(0, aime - b2);
  const formulaCents = 90 * s1 + 32 * s2 + 15 * s3;
  const piaUnrounded = formulaCents / 100;
  let piaCents = Math.floor(formulaCents / 10) * 10;
  const piaAtEligibility = piaCents / 100;
  const slices: [PiaSlice, PiaSlice, PiaSlice] = [
    { rate: 0.9, from: 0, to: b1, amount: s1, value: (90 * s1) / 100 },
    { rate: 0.32, from: b1, to: b2, amount: s2, value: (32 * s2) / 100 },
    { rate: 0.15, from: b2, to: null, amount: s3, value: (15 * s3) / 100 },
  ];

  // COLAs from the year of eligibility on (actual path only).
  const colas: ColaStep[] = [];
  if (method === 'actual') {
    const lastCola = maxYear(tables.cola);
    for (let y = eligibilityYear; y <= lastCola; y++) {
      const pct = lookup(tables.cola, y);
      if (pct === undefined) continue;
      const perMille = Math.round(pct * 10);
      piaCents = Math.floor((piaCents * (1000 + perMille)) / 10000) * 10;
      colas.push({ year: y, percent: pct, piaAfter: piaCents / 100 });
    }
    if (colas.length) {
      notes.push(`Cost-of-living increases for ${colas[0].year}-${colas[colas.length - 1].year} were applied, so the amount is in ${colas[colas.length - 1].year + 1} dollars.`);
    }
  } else {
    notes.push('No cost-of-living increases are added: under the shortcut the benefit is already in today\'s dollars.');
  }
  const formulaPia = piaCents / 100;

  // Insured status: 40 credits.
  let creditsKnown = 0;
  let creditsPre78Max = 0;
  let creditsPre78Min = 0;
  for (const l of lines) {
    if (l.year >= 1978) creditsKnown += l.credits;
    else {
      creditsPre78Max += l.credits;
      creditsPre78Min += l.capped >= l.taxMax ? 4 : l.capped >= 50 ? 1 : 0;
    }
  }
  const credits = creditsKnown + creditsPre78Max;
  let insured: BenefitResult['insured'];
  if (creditsKnown + creditsPre78Min >= CREDITS_NEEDED) insured = 'yes';
  else if (credits >= CREDITS_NEEDED) insured = 'possibly';
  else insured = 'no';
  if (insured === 'no') {
    notes.push(`Only ${credits} of the ${CREDITS_NEEDED} credits needed for a retirement benefit; the benefit is $0 unless more years of work are added.`);
  } else if (insured === 'possibly') {
    notes.push('Whether you have 40 credits depends on how your pre-1978 earnings fell across quarters; the estimate assumes you do.');
  }
  const pia = insured === 'no' ? 0 : formulaPia;
  const fra = fullRetirementAge(birthYear, tables);
  if (lines.some((l) => l.notRecorded)) notes.push('A "Not yet recorded" year counts as $0; enter what you earned to include it.');

  return {
    method,
    birthYear,
    eligibilityYear,
    indexingYear,
    indexingAwi,
    years: lines,
    yearsWithEarnings,
    top35Total,
    aime,
    bendPoints: [b1, b2],
    slices,
    piaUnrounded,
    piaAtEligibility,
    colas,
    pia,
    formulaPia,
    benefitAtFra: Math.floor(pia),
    fullRetirementAge: fra,
    credits,
    insured,
    notes,
  };
}
