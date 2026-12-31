# The combined rule: engine specification

Status: draft 1.0, 2026-12-31. The Python reference (`research/`) and the TypeScript engine
(`src/engine/`) are both written from this page and must agree to the cent on every reference path.
Where this page is silent or ambiguous, stop and record the question in
`docs/research/spec-questions.md`; do not guess differently in the two implementations.

Parameters marked **(research)** have a provisional default. The research close-out
(`docs/research/`) picks the shipped value; both implementations take them as parameters.

## 1. Conventions

- Time moves in whole years. Year index `k = 0` is "this year"; the decision is made at the start of
  the year (January) and the whole year's spending is withdrawn then.
- All money is in today's dollars (real). Returns in the simulation are real total returns.
- Ages are whole numbers. Person 1 is the primary person; person 2 is optional.
- Rates are decimals (`0.04`), never percentages, inside the engine.

## 2. Inputs to one year's decision

| Symbol | Meaning |
| --- | --- |
| `P` | Portfolio balance at the start of the year, before this year's withdrawal |
| `H` | Years left (section 4) |
| `capeUS`, `capeEx` | Cyclically adjusted price-earnings ratios, US and ex-US |
| `wUS`, `wEx` | Shares of the stock holding in US and ex-US stocks; `wUS + wEx = 1` (default 0.6 / 0.4) |
| `s` | Share of the portfolio in stocks this year (default 1.0); `1 - s` is in bonds |
| `rBond` | Assumed real return on bonds (default 0.02) **(research: confirm against the current 10-year TIPS yield)** |
| `fee` | Annual fees as a share of the portfolio (default 0.001) |
| `income[j]` | Recurring outside income expected in year `k + j`, in today's dollars, already multiplied by its counted share (section 5) |
| `oneOff[j]` | Dated one-off amounts in year `k + j`, signed: positive is money arriving, negative is a cost |
| `F` | Floor: the lowest total yearly spending the plan accepts. `0` when the floor switch is off |
| `tilt` | Lifetime tilt, default 1.00 (options 1.05, 1.10) |
| `basePrev` | Last year's base in today's dollars; absent in the first year |
| `retPrev` | Last calendar year's portfolio return (basis in section 8); absent in the first year |
| `retPrev2` | The return of the year before that; absent in the first two years |

## 3. Assumed return `r`

```
ey      = s_weighted earnings yield = wUS / capeUS + wEx / capeEx
rVal    = clamp(0.0175 + 0.5 * ey, 0.03, 0.07)
rStock  = (0.045 + rVal) / 2
rGross  = s * rStock + (1 - s) * rBond
r       = rGross - fee
```

- If the user overrides the return (slider, 2% to 6%), `rGross` is the override and the same value is
  used in every simulated year. Fees are still subtracted.
- `r` may not be used at exactly 0 in the formulas below; treat `|r| < 1e-9` as the limit case
  (`factor = 1 / H`, present values undiscounted).
- In the historical simulation `capeUS = capeEx = ` the US CAPE of January of the simulated calendar
  year, unless the valuation signal parameter says otherwise **(research: blended signal)**.
- Change from the build plan: fees are subtracted from `r`. The plan subtracted them from simulated
  returns only. With the default 0.10% fee this lowers the first-year figure by about 1.5%.

## 4. Years left `H`

```
H = max(planToAge - age, 10)                      one person
H = max(planTo1 - age1, planTo2 - age2, 10)       two people
```

The simulation runs for `H0` years, where `H0` is `H` in year 0. In simulated year `k`,
`H = max(H0 - k, 10)`.

## 5. Outside money

Recurring income streams have: yearly amount (today's dollars), the person whose age dates it, start
age (inclusive), end age (exclusive; empty means "for life"), and a counted share between 0 and 1.

- A stream pays in year `j` when the person's age in that year, `age + j`, satisfies
  `startAge <= age + j` and (`endAge` empty or `age + j < endAge`).
- "For life" streams pay through the end of the horizon, including the years added by the 10-year
  minimum.
- `income[j]` is the sum over streams of `amount * countedShare` for the years it pays.
- Social Security is a stream: `12 * monthlyBenefit`, start age = claiming age, for life, counted
  share default 0.80. The simulation pays the counted share, not the full amount, so the plan and the
  replay agree.
- One-off rows are dated by calendar year in the interface and converted to a year index.
  `oneOff[j]` is the signed sum for year `j`. One-offs are not part of "spending".

Present value at the start of year `k`, over the `H` years `j = 0 .. H-1`:

```
PV = sum_j (income[k + j] + oneOff[k + j]) / (1 + r)^j
```

Year `j = 0` is included and is not discounted (start-of-year receipts).

## 6. Total for the year

```
W      = max(P + PV, 0)
factor = r / ((1 - (1 + r)^-H) * (1 + r))        start-of-year annuity payment
target = W * factor * tilt
```

Optional components, both off in version 1 (kept for the version 2 sandbox). When on, they adjust
`target` before section 7, using `spendPrev` (last year's total spending in today's dollars):

```
collar      c  = spendPrev absent ? target : min(max(target, spendPrev * (1 - 0.03)), spendPrev * (1 + 0.05))
guardrails  g  = spendPrev absent ? target
               : c > 1.25 * target ? max(target, spendPrev * (1 - 0.10))
               : c < 0.80 * target ? min(0.80 * target, spendPrev * (1 + 0.15))
               : c
```

With the collar off and guardrails on, `c = target` in the guardrail test. `T` below is the value
after these components (`T = target` when both are off).

## 7. Base and bonus

First year (no `basePrev`): `base = F`.

Later years:

```
if T < basePrev:   base = max(F, T)                                   the base is cut
else:              base = max(basePrev, min(basePrev * 1.04, (2/3) * T))
bonus = max(T - base, 0)
```

The base grows 4% a year in real terms but never past two-thirds of the total, and never falls
unless the total drops below it. When `T < F` the base is `F`, the bonus is 0, and planned spending
is the floor.

With the floor switch off, `F = 0`, the base stays 0 and the rule is plain amortisation; the shock
rule is then off as well, because there is no base to fall back to.

## 8. Shock rule

`fall = -retPrev` (so a 25% loss is `fall = 0.25`). Provisional thresholds: bunker 0.20, deep 0.30,
recovery share 0.5.

```
status = "shock"     if shock rule on and retPrev present and retPrev <= -0.20
status = "recovery"  else if shock rule on and retPrev2 present and retPrev2 <= -0.30
status = "normal"    otherwise

spend = base                         shock
spend = base + 0.5 * bonus           recovery
spend = base + bonus                 normal
```

A new shock takes precedence over a recovery year. The base still updates by section 7 in shock and
recovery years.

**(research)** Return basis for the test: `nominal` (what a statement shows; provisional default) or
`real`. In the simulation the nominal return is `(1 + realReturn) * (1 + inflation) - 1`, with the
real return after fees and haircut. **(research)** The refinement variants in
`docs/research/2026-12-31-research-brief.md` are parameters of this section.

## 9. Withdrawal and the next balance

```
need        = spend - income[k] - oneOff[k]          may be negative: surplus is added to the portfolio
withdrawal  = min(need, P)
shortfall   = need - withdrawal                      zero unless the portfolio is exhausted
spendActual = spend - shortfall
failed      = spendActual < F - 0.005                the floor could not be paid
realReturn  = s * (wUS * rUS + wEx * rEx) + (1 - s) * rBondYear - fee - haircut
P_next      = (P - withdrawal) * (1 + realReturn)
```

- `haircut` is the "what if the future is worse" slider: 0 to 0.02, subtracted from every simulated
  year's return. It does not change `r`.
- A plan with `F = 0` cannot fail by this definition; report "ran out of money" separately as
  `spendActual < spend - 0.005`.
- After a failed year the path continues (balance 0, spending = outside income).
- `spendPrev` for next year's collar/guardrails is `spend` (planned), in real terms.

## 10. Simulations

**Historical start years.** For each start year `y0` from 1881 to `lastYear - H0 + 1` (1961 for a
60-year horizon with data through 2020), run years `k = 0 .. H0-1` using the returns, inflation and
January CAPE of calendar year `y0 + k`. Year 0 has no `retPrev`, unless the caller passes the plan's
real last-year values (January mode), in which case year 0 uses them.

If `H0` is longer than the data allows for any start year (fewer than 20 start years available),
the caller is told how many windows were used; partial windows are never used in percentile results.
A named-year replay may run a partial window (for example 2000 with 21 years of data) and must be
labelled as partial.

**Fixed-return path.** Every year's real return equals `r` from year 0 (so fees are already inside
it; no haircut), CAPE inputs stay at today's values, inflation is irrelevant and no shocks occur.
With tilt 1.00 the total is level for the whole plan; this is a test.

**Stock share over time.** `s` in year `k` comes from a glide function of age. Version 1 default is
a constant. **(research: late-life bond glide.)**

## 11. Comparison rules

Each comparison rule is run through the same harness: same returns, fees, haircut, income and
one-offs. Each decides only the portfolio withdrawal `w`; then

```
spend   = w + income[k]                     recurring income is spent on top
P_next  = (P - w + oneOff[k]) * (1 + realReturn)
```

`w` is limited to the money available (`P + oneOff[k]` if positive). A rule fails in a year when it
cannot pay its own scheduled amount. Definitions and standard parameters are in
`docs/research/comparison-rules.md` (fixed 4%, Vanguard dynamic spending, Guyton-Klinger, VPW).

## 12. Results the engine returns

Per simulated path, per year: calendar year, age, start balance, `r`, `H`, PV of outside money,
target, base, bonus, planned spend, actual spend, withdrawal, outside income, one-off, status, real
return, nominal return, end balance, failed flag.

Across start years, per age: 10th, 50th and 90th percentile of actual spending and of start balance
(linear interpolation between order statistics, the method of numpy's default `percentile`).

Risk summary: start years that touched the floor (spend <= F + 0.005) and for how many years each;
start years that failed; the largest one-year fall in actual spending (as a share of the prior
year, with its start year and age); number of shock and recovery years per start year; the lowest
yearly spending.

Decade averages by age band (40s, 50s, ...): the mean of spending over the ages in the band, for the
10th-percentile and median series.

## 13. Solvers

- Highest floor that never failed: the largest `F` (to the nearest $100) for which no historical
  start year fails, holding every other input fixed. Search by bisection between 0 and the first-year
  target.
- Portfolio needed for a floor: the smallest `P` (to the nearest $1,000) for which a given `F` never
  fails.

Both respect the current haircut and fee settings and must report the number of start years tested.

## 14. Rule interface (version 2 sandbox)

Every rule, the combined rule included, is an object with `init(context) -> state` and
`step(context, state) -> { decision, state }`; the harness in section 9 to 11 runs any of them over
any return path. The combined rule's components (return estimate, horizon, floor, base and bonus,
shock, collar, guardrails) are separate pure functions selected by parameters, so the sandbox can
switch them one at a time.
