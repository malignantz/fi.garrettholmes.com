// The worker's request handler as a plain function, so tests (and the main-thread fallback) can
// call it without a Worker.
import { CENT_TOLERANCE } from '../../engine/defaults';
import {
  floorSource,
  planCompare,
  planPortfolioForFloor,
  planReplay,
  planSafeFloor,
  planSimulate,
  planToEngine,
  rateParams,
  resolveFloor,
  sanitizePlan,
} from '../../engine/plan';
import { levelWithdrawalRate, percentileSorted } from '../../engine/aggregates';
import { ruleFor } from '../../engine/rules';
import type { Plan } from '../../engine/plan';
import { firstUsableYear, replayStartYear, simulateFixed } from '../../engine/simulate';
import type { HistoricalRun, PathResult, ReturnsData, RuleName } from '../../engine/types';
import { FIXED_COST_MARGIN } from './protocol';
import type { CompareBundle, CompareBundleEntry, EngineKind, EngineRequests, EngineResponses, PathLine, PathsBundle, ReplayRange, SimBundle, StartYearSummary } from './protocol';

const mean = (xs: number[]): number => (xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : 0);

function startSummary(p: PathResult, floor: number): StartYearSummary {
  const spend = p.rows.map((r) => r.spendActual);
  let floorYears = 0;
  let shockYears = 0;
  let recoveryYears = 0;
  for (const r of p.rows) {
    if (floor > 0 && r.spendActual <= floor + CENT_TOLERANCE) floorYears++;
    if (r.status === 'shock') shockYears++;
    else if (r.status === 'recovery') recoveryYears++;
  }
  return {
    startYear: p.startYear ?? 0,
    lowestSpend: spend.length ? Math.min(...spend) : 0,
    lifetimeAverage: mean(spend),
    firstDecadeAverage: mean(spend.slice(0, 10)),
    floorYears,
    failedYears: p.failedYears,
    shockYears,
    recoveryYears,
    endBalance: p.rows.length ? p.rows[p.rows.length - 1].endBalance : 0,
  };
}

/** A partial start year is drawn only with at least this many years of data. */
export const MIN_PARTIAL_YEARS = 10;

function pathLine(p: PathResult, floor: number): PathLine {
  const s = startSummary(p, floor);
  const at = (test: (r: PathResult['rows'][number]) => boolean) => p.rows.flatMap((r, i) => (test(r) ? [i] : []));
  return {
    startYear: s.startYear,
    partial: p.partial,
    spend: p.rows.map((r) => Math.round(r.spendActual)),
    base: p.rows.map((r) => Math.round(Math.min(Math.max(r.base, 0), r.spendActual))),
    balance: p.rows.map((r) => Math.round(r.balance)),
    endBalance: Math.round(s.endBalance),
    lowestSpend: s.lowestSpend,
    floorYears: s.floorYears,
    levelRate: levelWithdrawalRate(p.rows.map((r) => r.realReturn)),
    failed: at((r) => r.failed),
    shock: at((r) => r.status === 'shock'),
  };
}

function spread(run: HistoricalRun): CompareBundleEntry['spread'] {
  const all: number[] = [];
  for (const p of run.paths) for (const r of p.rows) all.push(r.spendActual);
  if (all.length === 0) return { lowest: 0, p10: 0, median: 0, p90: 0, highest: 0 };
  all.sort((a, b) => a - b);
  return {
    lowest: all[0],
    p10: percentileSorted(all, 10),
    median: percentileSorted(all, 50),
    p90: percentileSorted(all, 90),
    highest: all[all.length - 1],
  };
}

/** Each start year's spending and balances, for the comparison's year-by-year charts. */
function perPath(run: HistoricalRun): Pick<CompareBundleEntry, 'spend' | 'balance' | 'end' | 'shortAt'> {
  return {
    spend: run.paths.map((p) => p.rows.map((r) => Math.round(r.spendActual))),
    balance: run.paths.map((p) => p.rows.map((r) => Math.round(r.balance))),
    end: run.paths.map((p) => Math.round(p.rows[p.rows.length - 1]?.endBalance ?? 0)),
    shortAt: run.paths.map((p) => p.rows.findIndex((r) => r.failed)),
  };
}

function replayRange(data: ReturnsData, lastFull: number | null): ReplayRange | null {
  const first = firstUsableYear(data, 'us');
  if (first === null) return null;
  return { first, fullLast: lastFull, partialLast: data.lastYear, dataLastYear: data.lastYear };
}

/** Plans arrive over postMessage; sanitising again costs nothing and keeps the engine's inputs sound. */
function clean(plan: Plan): Plan {
  return sanitizePlan(plan, plan?.currentYear).plan;
}

export type Handler = <K extends EngineKind>(kind: K, args: EngineRequests[K]) => EngineResponses[K];

/** How many plans' worked-out floors are remembered: enough for one edit's requests and a second plan beside it. */
const REMEMBERED = 8;

/** A handler bound to one returns data set. */
export function createHandler(data: ReturnsData): Handler {
  const resolved = new Map<string, Plan>();
  /** The plan, cleaned, with its floor filled in. Each request of one edit asks again, so the last few answers are kept. */
  function resolve(raw: Plan, january: boolean): Plan {
    const plan = clean(raw);
    if (floorSource(plan, { january }) !== 'worked-out') return resolveFloor(plan, data, { january });
    const key = `${january}${JSON.stringify(plan)}`;
    const known = resolved.get(key) ?? resolveFloor(plan, data, { january });
    resolved.delete(key);
    resolved.set(key, known);
    if (resolved.size > REMEMBERED) resolved.delete(resolved.keys().next().value!);
    return known;
  }
  /** Only base and bonus has a floor, so the other strategies skip the search for it. */
  const forRule = (plan: Plan, january: boolean, rule: RuleName): Plan => (rule === 'combined' ? resolve(plan, january) : clean(plan));
  const workedOut = (plan: Plan, january: boolean, rule: RuleName): boolean => rule === 'combined' && floorSource(clean(plan), { january }) === 'worked-out';

  const handlers: { [K in EngineKind]: (args: EngineRequests[K]) => EngineResponses[K] } = {
    simulate({ plan, january, rule = 'combined', rate }): SimBundle {
      const sim = planSimulate(forRule(plan, january, rule), data, { january, rule, rate });
      const h = sim.historical;
      return {
        rule,
        horizon: h.horizon,
        windows: h.windows,
        firstStartYear: h.firstStartYear,
        lastStartYear: h.lastStartYear,
        fewWindows: h.fewWindows,
        floor: sim.inputs.floor,
        workedOut: workedOut(plan, january, rule),
        percentiles: sim.percentiles,
        decades: sim.decades,
        risk: sim.risk,
        endBalances: sim.endBalances,
        badYear: sim.badYear,
        fixed: sim.fixed,
        starts: h.paths.map((p) => startSummary(p, sim.inputs.floor)),
        replayRange: replayRange(data, h.lastStartYear),
      };
    },
    replay({ plan, january, startYear, rule = 'combined', rate }) {
      return planReplay(forRule(plan, january, rule), data, startYear, { january, rule, rate });
    },
    paths({ plan, january, rule = 'combined', rate }): PathsBundle {
      const { inputs } = planToEngine(forRule(plan, january, rule), { january, rule, rate });
      const first = firstUsableYear(data, 'us');
      const lines: PathLine[] = [];
      let horizon = 0;
      for (let y = first ?? Infinity; y <= data.lastYear; y++) {
        const p = replayStartYear(inputs, data, y);
        if (!p || (p.partial && p.rows.length < MIN_PARTIAL_YEARS)) continue;
        horizon = p.horizon;
        lines.push(pathLine(p, inputs.floor));
      }
      return { rule, horizon, floor: inputs.floor, workedOut: workedOut(plan, january, rule), lines };
    },
    compare({ plan, january, options }): CompareBundle {
      const rate = options?.rate ?? 0.04;
      const p = resolve(plan, january);
      const entries = planCompare(p, data, { january, rate, rules: options?.rules, keepRuns: true });
      const inputs = planToEngine(p, { january }).inputs;
      const fixed = entries.find((e) => e.rule === 'fixed');
      // Every rule meets the same start years and returns, so any run can supply them.
      const paths = entries[0]?.run?.paths ?? [];
      return {
        rate,
        entries: entries.map((e): CompareBundleEntry => {
          const params = rateParams(e.rule, rate);
          const first = simulateFixed({ ...inputs, rule: e.rule, ruleParams: params }, { rule: ruleFor(e.rule, params) }).rows[0];
          return {
            rule: e.rule,
            summary: e.summary,
            firstYear: first ? first.spendActual : 0,
            spread: e.run ? spread(e.run) : undefined,
            ranOutStartYears: e.run ? e.run.paths.filter((x) => x.ranOut).map((x) => x.startYear) : [],
            ...(e.run ? perPath(e.run) : {}),
          };
        }),
        fixedPercentiles: fixed ? fixed.percentiles : null,
        startYears: paths.map((x) => x.startYear ?? 0),
        ages: paths[0]?.rows.map((r) => r.age) ?? [],
        levelRates: paths.map((x) => levelWithdrawalRate(x.rows.map((r) => r.realReturn))),
      };
    },
    fixedCosts({ plan, january }) {
      const p = clean(plan);
      const withMargin = planSafeFloor({ ...p, haircut: p.haircut + FIXED_COST_MARGIN }, data, { january });
      return { margin: FIXED_COST_MARGIN, withMargin: withMargin.value ?? 0 };
    },
    safeFloor({ plan, january }) {
      return planSafeFloor(clean(plan), data, { january });
    },
    portfolioForFloor({ plan, january, floor }) {
      return { floor, result: planPortfolioForFloor(clean(plan), data, floor, { january }) };
    },
  };
  return <K extends EngineKind>(kind: K, args: EngineRequests[K]): EngineResponses[K] => {
    const fn = handlers[kind] as ((a: EngineRequests[K]) => EngineResponses[K]) | undefined;
    if (!fn) throw new Error(`Unknown request: ${String(kind)}`);
    return fn(args);
  };
}
