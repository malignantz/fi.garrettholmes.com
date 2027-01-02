# Calculation engine

Pure TypeScript functions for `docs/spec/rule-v1.md`, with no DOM, no clock and no dependencies.
Everything is importable from the page, a Web Worker and Node (the Vitest suite), and every result is
plain JSON that a Worker can post. Import from `src/engine` (`index.ts` re-exports the public API).
Rates are decimals and money is in today's dollars. Each field is documented in `types.ts`.

## Files

| File | What it holds |
| --- | --- |
| `types.ts` | Every public type. Code the UI against this file. |
| `VERSION.ts` | `ENGINE_VERSION`, `RULE_VERSION` |
| `defaults.ts` | Default parameters (shock: off, `graduated` when on; collar: limit on cuts 25%, no cap on rises (rule 1.1.0); guardrails, comparison rules), `withDefaults()` |
| `components.ts` | The combined rule's parts as separate functions: `estimateReturn`, `horizonAt`, `presentValue`, `paymentFactor`, `arrivalLimit`, `moneyAvailable`, `collarFloor`, `applyCollar`, `guardrailInput`, `applyGuardrails`, `updateBase`, `shockStatus`, `shockSpend`, `settleSpending`, `settleWithdrawal`, `portfolioReturn`, `nextBalance` |
| `rules.ts` | The rule interface (`init` / `step`), `combinedRule`, `fixedRule`, `vanguardRule`, `gkRule`, `vpwRule`, `ruleFor(name, params)` |
| `simulate.ts` | The harness: `runPath`, `simulateHistorical`, `replayStartYear`, `simulateFixed`, `simulateSupplied`, path builders |
| `thisYear.ts` | `thisYear(inputs, streams?)`: this year's decision |
| `aggregates.ts` | `percentile` (numpy linear), `percentilesByAge`, `decadeAverages`, `riskSummary`, `perStartYear`, `endBalances`, `comparisonSummary`, `representativeBadYear` |
| `compare.ts` | `compareRules`: all five rules on the same inputs |
| `solvers.ts` | `highestSafeFloor`, `portfolioForFloor` |
| `market.ts` | Dated values from `src/data/defaults.json` (`MARKET_DEFAULTS`), `staleMarketValues(today)` |
| `plan.ts` | The saved or shared `Plan`, `defaultPlan`, `sanitizePlan`, `planToEngine`, and plan-level helpers |
| `ss/` | The Social Security module (separate; it produces the monthly benefit a plan stores) |

## Using it from the page

```ts
import { defaultPlan, sanitizePlan, planThisYear, planSimulate, planCompare,
         planSafeFloor, planPortfolioForFloor, planReplay, sensitivity,
         MARKET_DEFAULTS, staleMarketValues } from './engine';
import returns from './data/returns.json';

const plan = defaultPlan(2027);                     // the caller passes the year; the engine never reads the clock
const { plan: loaded, warnings } = sanitizePlan(fromUrlOrStorage, 2027); // never throws

const now = planThisYear(plan);                     // this year: result.total, base, bonus, spend, status,
                                                    // withdrawal, withdrawalShare, monthly.*, ret.* (how r was built),
                                                    // pvByStream; afterTax.*; buffer (kept, not shown: spec section 15); warnings
const strip = sensitivity(plan);                    // CAPE 25/45, plan-to 95/105, SS counted 0/80/100%
const stale = staleMarketValues({ year: 2027, month: 1 }); // dated defaults over a year old
```

Run these in a Web Worker. Each one is a full historical run, and the solvers run about 10 to 30 of
them:

```ts
const sim = planSimulate(plan, returns);  // historical (every full window), fixed (returns = r),
                                          // percentiles by age, decades, risk, endBalances, badYear
const cmp = planCompare(plan, returns, { rate: 0.04 }); // combined, fixed, vanguard, gk, vpw: summary + percentiles
const replay = planReplay(plan, returns, 1966);         // one start year; `partial: true` when the data end first
const floor = planSafeFloor(plan, returns);             // { value (nearest $100), startYearsTested, atUpperBound }
const need = planPortfolioForFloor(plan, returns, 40000); // { value (nearest $1,000), startYearsTested }
```

`sim.historical.fewWindows` is true when fewer than 20 start years fit the horizon. Tell the reader.

Measured in Node on the real data (81 windows of 60 years) with the default plan:
`planSimulate` takes about 60 ms, `planCompare` about 180 ms, and each solver about 190 ms
(11 to 13 full runs, stopping at the first failure). Run them in a Worker, and debounce the
solvers rather than rerunning them on every keystroke.

## Engine level (tests, sandbox)

`planToEngine(plan)` gives `EngineInputs`, which is the shape of `inputs` in `tests/reference/*.json`.
From there, `thisYear(inputs)`, `simulateHistorical(inputs, data, { rule })`, `simulateFixed`,
`simulateSupplied(inputs, suppliedPath(inputs, {...}))` and the aggregates work directly. Any object
with `name`, `mode` (`'spend'` or `'withdraw'`), `init(ctx)` and `step(ctx, state)` can be passed as
`rule`. That is the version 2 sandbox's extension point.

## Tests

- `src/engine/*.test.ts`: hand-checked figures and unit tests.
- `tests/historical.test.ts`: end to end on a synthetic fixture (`tests/fixtures/returns-synthetic.json`, not real data).
- `tests/reference.test.ts`: agreement with the Python reference in `tests/reference/`, money to the
  cent and rates to 1e-9. Never loosen a tolerance or edit a reference file by hand.

Tests pin their own market values (39.8 / 21.5) and never depend on the numbers in `defaults.json`.
