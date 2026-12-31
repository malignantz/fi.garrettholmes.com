// Agreement with the Python reference (research/export_reference.py), docs/spec/data-format.md:
// money to within one cent, rates to within 1e-9, everything else exact.
// A missing file fails the suite (it used to be skipped, which would hide the check). Never edit a reference file by hand and
// never loosen these tolerances to make a test pass.
import { existsSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import {
  decadeAverages,
  highestSafeFloor,
  percentilesByAge,
  perStartYear,
  portfolioForFloor,
  replayStartYear,
  riskSummary,
  ruleFor,
  RULE_VERSION,
  simulateFixed,
  simulateHistorical,
  thisYear,
  withDefaults,
} from '../src/engine';
import type { EngineInputs, EngineInputsInit, ReturnsData } from '../src/engine';

const file = (rel: string) => fileURLToPath(new URL(rel, import.meta.url));
const load = (rel: string): unknown => (existsSync(file(rel)) ? JSON.parse(readFileSync(file(rel), 'utf8')) : null);

const RETURNS = '../src/data/returns.json';
const data = load(RETURNS) as ReturnsData | null;

/** Keys compared as rates (1e-9); integer keys compared exactly; other numbers are money (one cent). */
const RATE_KEYS = new Set([
  'r', 'realReturn', 'nominalReturn', 'inflation', 'bonusShare', 'stockShare', 'factor', 'ey', 'rVal',
  'rStock', 'rGross', 'fee', 'withdrawalShare', 'share', 'belowPeak', 'fall', 'maxCut', 'lifetimeRealReturn',
]);
const EXACT_KEYS = new Set(['year', 'age', 'H', 'k', 'startYear', 'years', 'windows', 'decade', 'fromAge', 'toAge',
  'failedCount', 'floorYears', 'shockYears', 'recoveryYears', 'shock', 'recovery', 'firstAge', 'horizon',
  'startYears', 'ages', 'failedYears', 'startYearsTested']);
const CENT = 0.01;
const RATE = 1e-9;

/** Differences between expected (from Python) and actual, keyed by path. Only expected keys are checked. */
function diff(expected: unknown, actual: unknown, path: string, key: string, out: string[]): void {
  if (out.length > 50) return;
  if (expected === null) {
    if (actual !== null && actual !== undefined) out.push(`${path}: expected null, got ${JSON.stringify(actual)}`);
    return;
  }
  if (typeof expected === 'number') {
    if (typeof actual !== 'number') {
      out.push(`${path}: expected ${expected}, got ${JSON.stringify(actual)}`);
      return;
    }
    const tol = RATE_KEYS.has(key) ? RATE : EXACT_KEYS.has(key) ? 0 : CENT;
    if (!(Math.abs(expected - actual) <= tol)) out.push(`${path}: expected ${expected}, got ${actual} (diff ${actual - expected})`);
    return;
  }
  if (typeof expected === 'string' || typeof expected === 'boolean') {
    if (expected !== actual) out.push(`${path}: expected ${JSON.stringify(expected)}, got ${JSON.stringify(actual)}`);
    return;
  }
  if (Array.isArray(expected)) {
    if (!Array.isArray(actual)) {
      out.push(`${path}: expected a list, got ${JSON.stringify(actual)?.slice(0, 80)}`);
      return;
    }
    if (expected.length !== actual.length) out.push(`${path}: expected ${expected.length} entries, got ${actual.length}`);
    const n = Math.min(expected.length, actual.length);
    for (let i = 0; i < n; i++) diff(expected[i], actual[i], `${path}[${i}]`, key, out);
    return;
  }
  if (typeof expected === 'object') {
    if (typeof actual !== 'object' || actual === null) {
      out.push(`${path}: expected an object, got ${JSON.stringify(actual)}`);
      return;
    }
    for (const [k, v] of Object.entries(expected as Record<string, unknown>)) {
      const a = (actual as Record<string, unknown>)[k];
      if (a === undefined) {
        out.push(`${path}.${k}: the engine does not produce this field`);
        continue;
      }
      diff(v, a, `${path}.${k}`, k, out);
    }
  }
}

interface RefCase {
  name: string;
  kind?: 'historical' | 'fixed';
  startYear?: number;
  inputs: EngineInputsInit;
  rows?: unknown[];
  expected?: unknown;
  result?: unknown;
  output?: unknown;
  [key: string]: unknown;
}

const cases = (doc: unknown): RefCase[] => {
  if (doc && typeof doc === 'object' && Array.isArray((doc as { cases?: unknown }).cases)) return (doc as { cases: RefCase[] }).cases;
  return doc ? [doc as RefCase] : [];
};
const inputsOf = (c: RefCase): EngineInputs => withDefaults(c.inputs);

const paths = load('./reference/paths.json');
const thisYearDoc = load('./reference/this-year.json');
const summaryDoc = load('./reference/summary-default.json');

describe('reference: rule version', () => {
  it('every reference file and the returns data exist (a missing file must fail, not skip)', () => {
    expect(data, 'src/data/returns.json is missing').not.toBeNull();
    expect(paths, 'tests/reference/paths.json is missing').not.toBeNull();
    expect(thisYearDoc, 'tests/reference/this-year.json is missing').not.toBeNull();
    expect(summaryDoc, 'tests/reference/summary-default.json is missing').not.toBeNull();
  });
  it('every reference file was written for this RULE_VERSION', () => {
    for (const doc of [paths, thisYearDoc, summaryDoc]) {
      if (doc) expect((doc as { ruleVersion?: string }).ruleVersion).toBe(RULE_VERSION);
    }
  });
});

describe('reference: year-by-year paths (tests/reference/paths.json)', () => {
  if (!paths) {
    it('tests/reference/paths.json exists (written by research/export_reference.py)', () => expect.fail('missing'));
    return;
  }
  for (const c of cases(paths)) {
    const needsData = c.kind !== 'fixed';
    it(`${c.name}`, () => {
      if (needsData) expect(data, 'src/data/returns.json is missing').not.toBeNull();
      const inputs = inputsOf(c);
      const rule = ruleFor(inputs.rule, inputs.ruleParams);
      const res =
        c.kind === 'fixed'
          ? simulateFixed(inputs, { rule })
          : replayStartYear(inputs, data as ReturnsData, c.startYear as number, { rule });
      expect(res, `start year ${c.startYear} is outside src/data/returns.json`).not.toBeNull();
      const out: string[] = [];
      diff(c.rows ?? [], res!.rows, c.name, 'rows', out);
      expect(out).toEqual([]);
    });
  }
});

describe('reference: single-year decisions (tests/reference/this-year.json)', () => {
  if (!thisYearDoc) {
    it('tests/reference/this-year.json exists', () => expect.fail('missing'));
    return;
  }
  for (const c of cases(thisYearDoc)) {
    it(`${c.name}`, () => {
      const res = thisYear(inputsOf(c));
      const expected = c.expected ?? c.result ?? c.output;
      expect(expected, 'case has no expected / result / output object').toBeDefined();
      const out: string[] = [];
      diff(expected, res, c.name, '', out);
      // extra fields; the Python name T is the engine's `total`
      const extra = c.expectedExtra as Record<string, unknown> | undefined;
      if (extra) {
        const { T, ...rest } = extra;
        // Python reports the valuation parts as null under a return override; the engine still
        // computes them (the page can show the calculated value beside the override).
        if (res.ret.overridden) for (const k of ['ey', 'rVal', 'rStock']) if (rest[k] === null) delete rest[k];
        diff(rest, { ...res, ...res.ret }, `${c.name}.extra`, '', out);
        if (T !== undefined) diff(T, res.total, `${c.name}.extra.T`, 'total', out);
      }
      expect(out).toEqual([]);
    });
  }
});

describe('reference: summary for the default plan (tests/reference/summary-default.json)', () => {
  if (!summaryDoc) {
    it('tests/reference/summary-default.json exists', () => expect.fail('missing'));
    return;
  }
  it('summary', () => {
    expect(data, 'src/data/returns.json is missing').not.toBeNull();
    const c = summaryDoc as RefCase;
    const inputs = inputsOf(c);
    const run = simulateHistorical(inputs, data as ReturnsData);
    const pct = percentilesByAge(run);
    const risk = riskSummary(run, inputs.floor);
    const where = (startYear: number | null, k: number) => (startYear === null ? null : startYear + k);
    const floorSolve = highestSafeFloor(inputs, data as ReturnsData);
    const portfolioSolve = portfolioForFloor(inputs, data as ReturnsData, 30000);
    // The engine's results, under the reference file's names.
    const actual = {
      startYears: run.paths.map((p) => p.startYear),
      windows: run.windows,
      byAge: pct.ages.map((age, i) => ({
        age,
        spend: { p10: pct.spend.p10[i], p50: pct.spend.p50[i], p90: pct.spend.p90[i] },
        balance: { p10: pct.balance.p10[i], p50: pct.balance.p50[i], p90: pct.balance.p90[i] },
      })),
      risk: {
        touchedFloor: risk.floorTouches,
        failed: risk.failed,
        largestFall: risk.largestCut && {
          fall: risk.largestCut.share,
          startYear: risk.largestCut.startYear,
          age: risk.largestCut.age,
          year: where(risk.largestCut.startYear, risk.largestCut.k),
          from: risk.largestCut.from,
          to: risk.largestCut.to,
        },
        shockCounts: risk.shocks,
        lowestSpend: risk.lowestSpend && {
          spend: risk.lowestSpend.value,
          startYear: risk.lowestSpend.startYear,
          age: risk.lowestSpend.age,
          year: where(risk.lowestSpend.startYear, risk.lowestSpend.k),
        },
      },
      decades: decadeAverages(pct).map((d) => ({ band: `${d.decade}s`, p10: d.p10, p50: d.p50, ages: d.toAge - d.fromAge + 1 })),
      perStartYear: perStartYear(run, inputs.floor),
      solvers: {
        highestFloor: { floor: floorSolve.value, capped: floorSolve.atUpperBound, startYearsTested: floorSolve.startYearsTested },
        portfolioNeededFor30000: { portfolio: portfolioSolve.value, startYearsTested: portfolioSolve.startYearsTested },
      },
    };
    const { generated: _g, ruleVersion: _v, inputs: _i, ...expected } = c as Record<string, unknown>;
    const out: string[] = [];
    diff(expected, actual, 'summary', '', out);
    expect(out).toEqual([]);
  });
});
