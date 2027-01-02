# The combined rule: engine specification

Status: **version 1.3.0, 2027-01-01** (`RULE_VERSION` in `src/engine/VERSION.ts`). Version 1.0.0 was
frozen on 2026-12-31; 1.1.0, the same day, switched on a limit on year-to-year cuts in spending
(section 6, decision D38, research B5); 1.2.0 makes the base a constant amount for fixed costs, which
the page works out (sections 7 and 13, decision D52); 1.3.0, the same day, stops the total from
spending money that has not arrived yet (section 6, decision D55). Everything else is unchanged. The Python
reference (`research/`) and the TypeScript engine (`src/engine/`) are both written from this page and
must agree to the cent on every reference path. A change to anything below that can move a number is
a new rule version: change this page first, then both implementations, then regenerate
`tests/reference/`, bump `RULE_VERSION` and add a `CHANGELOG.md` entry.

The research that set the version 1 values is in `docs/research/` (B1 shock rule, B2 bonds, B3
valuation signal, B4 cash buffer, the claims check); B5 (the collar) set the 1.1.0 limit on cuts. The
23 questions raised while the two implementations were written, and three raised by the limit on
cuts, are answered in the sections below; section 17 is the index.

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
| `rBond` | Assumed real return on bonds. The engine's default and every reference case use 0.02; the page pre-fills the dated value in `src/data/defaults.json` (0.025 as of December 2026, the 10-year TIPS yield of 2.89% rounded down). It matters only when `s < 1` |
| `fee` | Annual fees as a share of the portfolio (default 0.001) |
| `income[j]` | Recurring outside income expected in year `k + j`, in today's dollars, already multiplied by its counted share (section 5). Income that rises with inflation only |
| `incomeNominal[j]` | Recurring income that does not rise with inflation, in the dollars of the year it is paid, already multiplied by its counted share (section 5); absent when there is none |
| `g` | Assumed yearly inflation, default 0.025. Read only to value `incomeNominal` ahead and on the fixed-return path |
| `oneOff[j]` | Dated one-off amounts in year `k + j`, signed: positive is money arriving, negative is a cost |
| `F` | Floor: the lowest total yearly spending the plan accepts. `0` when the floor switch is off |
| `tilt` | Lifetime tilt, default 1.00 (options 1.05, 1.10) |
| `basePrev` | Last year's base in today's dollars; absent in the first year |
| `spendPrev` | Last year's planned spending in today's dollars; absent in the first year (read by the limit on cuts and the sandbox guardrails) |
| `retPrev` | Last calendar year's portfolio return (basis in section 8); absent in the first year |
| `retPrev2` | The return of the year before that; absent in the first two years |

## 3. Assumed return `r`

```
ey      = wUS / capeUS + wEx / capeEx               weighted earnings yield
rVal    = clamp(0.0175 + 0.5 * ey, 0.03, 0.07)
rStock  = (0.045 + rVal) / 2
rGross  = s * rStock + (1 - s) * rBond
r       = rGross - fee
```

- If the user overrides the return (slider, 2% to 6%), `rGross` is the override and the same value is
  used in every simulated year. Fees are still subtracted. Under an override the engine still reports
  `ey`, `rVal` and `rStock` so the page can show the calculated value beside the override; the Python
  reference reports them as null. This is display only: `r` is the same (question 20).
- `r` may not be used at exactly 0 in the formulas below; treat `|r| < 1e-9` as the limit case
  (`factor = 1 / H`, present values undiscounted).
- **Valuation readings.** This year's decision on the page uses two readings, the US CAPE and an ex-US
  CAPE, weighted by the stock mix, with the dated values in `src/data/defaults.json`. In the
  historical simulation `capeUS = capeEx =` the US CAPE of January of the simulated calendar year,
  because the historical data have no ex-US earnings (signal `us`). The case inputs `capeUS` /
  `capeEx` are read only by the fixed-return path and this-year cases (question 14). Research B3
  tested an ex-US proxy built from dividend yields (`blended`) and a constant 4.5% stock estimate
  (`none`) against the US CAPE. Neither improved the bad-case measures or the forecast; the formula
  and its constants are unchanged in version 1. The engine keeps both signals for the version 2
  sandbox: `none` sets `rStock = 0.045`; `blended` reads `valuationEx` from the data file and starts
  at the first year where both readings exist. `valuationEx` is not in the shipped data file
  (question 21).
- With today's values (December 2026: US 38.33, ex-US 19.12) the two-CAPE estimate is 4.04% before
  fees. With the US CAPE standing in for both it would be 3.78%. The live rule is therefore slightly
  different from the tested one, and the methodology page says so.
- Change from the build plan: fees are subtracted from `r`. The plan subtracted them from simulated
  returns only. With the default 0.10% fee this lowers the first-year figure by about 1.5%.

## 4. Years left `H`

```
H = max(planToAge - age, 10)                      one person
H = max(planTo1 - age1, planTo2 - age2, 10)       two people
```

The simulation runs for `H0` years, where `H0` is `H` in year 0. In simulated year `k`,
`H = max(H0 - k, 10)`. For this year's decision `H = max(horizon, 10)`, where `horizon` is the years
left as entered (the two-person maximum is computed before it is passed) (question 12).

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

### Income that does not rise with inflation

Many pensions and annuities pay the same number of dollars every year. Such a stream goes into
`incomeNominal` instead of `income`. Its amount is the number of dollars paid in each year it pays,
whenever that is: an income of 20,000 that starts in 15 years pays 20,000 dollars of that time, which
buy less than 20,000 today. Social Security always rises with inflation.

`C_k` is the price level at the start of year `k`, with `C_0 = 1`. On a historical path it is the
product of `1 + inflation` over the years `0 .. k-1`; on the fixed-return path it is `(1 + g)^k`.
Outside income received in year `k`, in today's dollars, is

```
income_k = income[k] + incomeNominal[k] / C_k
```

and every later section that reads this year's `income[k]` (the money available, the withdrawal, the
comparison rules) reads `income_k`. The rule does not know future inflation, so looking ahead it
assumes `g` a year from today's prices:

```
PV = (the sum above) + (1 / C_k) * sum_j incomeNominal[k + j] / ((1 + r) * (1 + g))^j
```

In January mode the amount is left as typed from year to year; only amounts that rise with prices are
raised. With no such income every result is the same as before it was added (question 27).

## 6. Total for the year

```
W      = max(P + PV, 0)
factor = r / ((1 - (1 + r)^-H) * (1 + r))        start-of-year annuity payment
full   = W * factor
limit  = the lowest W_m * factor(r, m), for m = 1 .. H-1       (see below)
A      = max(P + income[k] + oneOff[k], 0)                     the money available this year
target = min(min(full, limit) * tilt, A)
```

### Money that has not arrived yet (version 1.3.0)

`W` counts outside money from the first year, however late it is paid. Until version 1.3.0 that was
the whole rule, and a small portfolio with Social Security decades away was spent down to nothing
before the benefit began: the full payment was more than the portfolio could pay for that long. So
the payment is now also worked out for every shorter span, counting only the money that is there or
arrives within it:

```
x_j = (income[k + j] + oneOff[k + j]) / (1 + r)^j
      + incomeNominal[k + j] / (C_k * ((1 + r) * (1 + g))^j)
W_m = max(P + x_0 + ... + x_(m-1), 0)                          what there is within m years
t_m = W_m * factor(r, m)                                       that, spread over m years
```

The lowest `t_m` is the limit when it is below `full` by more than 0.000001; otherwise `full` stands,
unchanged to the last digit. (The margin keeps rounding noise from counting as a limit, for example
with no portfolio and level income, where every `t_m` is the income.) When two spans give the same
amount within that margin the shorter one is reported.

- **Which spans matter.** Between two arrivals `W_m` stays level or falls and `factor(r, m)` falls, so
  the lowest `t_m` is always just before money arrives, or at `H`. An implementation may test only
  the `m < H` with `x_m > 0`.
- **What it means.** When the limit holds, the rule plans to spend what there is over the years until
  the next money arrives, and no more. The later money still raises spending as far as the portfolio
  can carry it. If that money never came there would be nothing left: the limit stops the plan from
  running out early, not from counting on the income.
- **The money available.** `A` only matters above 100% tilt, or when a one-off cost takes more than
  there is. So a planned amount the portfolio cannot pay can come only from the floor.
- **What it changes.** Nothing when the portfolio can carry the full payment until the income starts:
  the default plan, and every plan without later income, gives the figures of version 1.2.0. In the
  simulations it can apply in a later year, after a bad market, although it did not in the first.
- It comes before the limit on cuts, which may still hold spending above it, up to `A`. Applied after
  that limit instead, the largest one-year cut of the default plan rose from 25% to 39%.

### The limit on cuts (collar)

A collar limits how far this year's total may move from last year's planned spending, in real terms
(today's dollars). It has a limit on cuts `d` and a cap on rises `u`; either may be absent. **Version
1.1.0 defaults: the limit on cuts is on at `d = 0.25`, and there is no cap on rises.** The page offers
the limit on cuts (on or off, 5% to 50%) and never a cap on rises; the engine keeps `u` for the
version 2 sandbox.

```
low   = min(spendPrev * (1 - d), A)                        (d absent: no lower limit)
c     = spendPrev absent ? target
      : min(max(target, low), spendPrev * (1 + u))         (u absent: no upper limit)
```

- **What it compares with.** `spendPrev` is last year's *planned* spending (section 9: `spend`, not
  the amount actually paid), in today's dollars. In a simulation it is the previous simulated year's
  `spend`; in January mode it is what the reader planned last year, carried forward with last year's
  inflation (section 10).
- **First year.** With no last year the limit does nothing and the plain target is used. In
  Explore mode "this year" is always a first year, so the limit never binds on the page's figure
  there; the projection, the risk summary and the replay apply it in every later simulated year.
- **Only upward, and only as far as the money.** The limit can only raise the total above the
  target, and never above `A`, what the portfolio and this year's outside money hold. So the limit
  on its own never plans spending the portfolio cannot pay, and never by itself makes a year "run
  out of money" (section 9). If `A` is below 75% of last year's spending the limit holds spending
  at `A` and the portfolio is emptied that year; the year after, the target is worked out from what
  is left (outside income only) and the limit applies to this year's planned spending as usual.
  (The collar as research B5 tested it had no `A`; with it, the same 81 start years and 16
  situations give the same actual spending, failures and balances in every year, and differ only in
  planned amounts in years the money ran out, which occurred only with limits of 5% or less.)
- **The floor still wins.** The floor acts after the collar (section 7), so spending is never below
  the floor while money lasts, whatever the limit says. With the shock rule off:

  ```
  spend = max(target, F, min(0.75 * spendPrev, A))    for d = 0.25, when spendPrev is present
  ```

  and then section 9 pays at most what the portfolio and outside money hold: if the floor alone asks
  for more than `A`, the year fails and runs out of money exactly as in version 1.0.0.
- **The amount the limit adds.** The page reports `held = spend - spendWithoutLimit`, where
  `spendWithoutLimit` is the same year worked out with the collar off (same `basePrev`, returns and
  floor). It is shown as its own line, "held up by the limit on cuts", between the target and the
  base and bonus, and the base and bonus are then split from the limited total `T` as usual. It is
  not labelled as part of the bonus because it can also raise the base: when the limited total stays
  at or above last year's base, the base keeps growing under section 7 instead of being cut (question
  25).

Why 25% and why no cap (research B5, default plan, 81 sixty-year start years 1881-1961): a 25%
limit left the failing start years and the highest floor that never failed unchanged in all 16
situations tested ($31,500 with Social Security, $28,300 and the 1906 and 1907 failures without it)
and lowered the largest one-year cut from 39.0% to 25.0%. It binds rarely: in 50 of the 4,860
simulated years with Social Security counted, never holding spending more than 1.23 times what the
rule alone would pay. Tight limits fail with this rule, because its target is already the most the
balance can pay to the end of the plan and there is no slack to absorb spending held above it: a 5%
limit failed 12 start years, 3% with a 5% cap 34, and nothing tighter than 7.5% was free of
failures. A cap on rises held back spending in 57% of years (5% cap) to raise the highest floor by
$100 in most situations; most of what it withheld was spent after 90 or left unspent.

### Guardrails (sandbox)

Off in version 1 and not offered on the page (kept for the version 2 sandbox). When on, they adjust
the collar's value, using `spendPrev`:

```
guardrails  g  = spendPrev absent ? target
               : c > 1.25 * target ? max(target, spendPrev * (1 - 0.10))
               : c < 0.80 * target ? min(0.80 * target, spendPrev * (1 + 0.15))
               : c
```

With the collar off and guardrails on, `c = spendPrev` in the guardrail test: last year's spending
is compared with this year's target. Inside the band spending stays at last year's level; above it
spending is cut by 10% (never below the target); below it spending is raised by up to 15% (never
above 80% of the target). (Before version 1.0 the text said `c = target`, which made guardrails on
their own a no-op; question 1.) `T` below is the value after the collar and guardrails (`T = target`
when both are off).

## 7. Base and bonus

First year (no `basePrev`): `base = F`.

Later years:

```
if T < basePrev:   base = max(F, T)                                   the base is cut
else:              base = max(F, basePrev, min(basePrev * (1 + g), (2/3) * T))
bonus = max(T - base, 0)
```

The base stands for fixed costs: what a household must pay whatever the market does. `g` is the base's
real yearly growth and is 0 (it was 4% until version 1.2.0), so in a simulation **the base is `F`,
the same amount in today's dollars, every year**, and the bonus is whatever is left of the total. The
engine still accepts `g > 0`, in which case the base never grows past two-thirds of the total. When `T < F` the base is `F`, the bonus is
0, and planned spending is the floor, as in the first year.

`F` is one of:

1. **Worked out (the default).** The highest floor that never failed for this plan (section 13). When
   none was paid in every start year, `F = 0`.
2. **Carried forward.** In January mode with last year's base given, `F` is that base in today's
   dollars. A commitment already made does not change because this January's market reading did.
3. **The reader's own figure**, when they type one.

The page works `F` out before it runs anything else, and uses the same `F` for every start year.

The floor in the later-year branch matters only when last year's base is below this year's floor,
which a simulated path never produces (its base starts at `F` and the rule keeps it there or above).
It happens in January mode when the reader raises the floor or enters a base from an earlier plan:
for example a $2,500,000 portfolio with a $75,000 floor and last year's base of $30,000 gets a base
of $75,000, not one near $32,000 with a failed year. (Fixed 2026-12-31, before release; version 1.0.0.)

With the floor switch off, `F = 0`, the base stays 0 and the rule is plain amortisation; the shock
rule is then off as well, because there is no base to fall back to. The test is `F > 0`, so a floor
switched on at exactly $0 behaves as floor off (question 4).

## 8. Shock rule

**Default: off.** When the reader switches it on, the default variant is `graduated` on the
`nominal` basis. `cliff` ("all or nothing") is the other variant offered on the page. `half` and
`cliff-drawdown` stay in the engine for the version 2 sandbox and are not offered on the page.

`fall = -retPrev` (so a 25% loss is `fall = 0.25`). Each variant gives a share of the bonus from last
year's fall (`fallShare`) and a share from the year before's fall (`recShare`):

```
recShare  = 0.5   if retPrev2 present and -retPrev2 >= deep           (recovery year)
          = 1     otherwise

graduated (default when on; gradStart 0.10, deep 0.30):
fallShare = 1                                          if retPrev absent or fall <= 0.10
          = 1 - (fall - 0.10) / (0.30 - 0.10)          if 0.10 < fall < 0.30
          = 0                                          if fall >= 0.30

cliff ("all or nothing"; bunker 0.20, deep 0.30):
fallShare = 0   if retPrev present and fall >= 0.20,   else 1

half (sandbox; bunker 0.20, deep 0.30, halfShare 0.5):
fallShare = 0 if fall >= 0.30;  0.5 if fall >= 0.20;  else 1

cliff-drawdown (sandbox): cliff, applied only when the start balance is at least 20% below the
highest earlier start-of-year balance (shock.drawdown 0.20); otherwise every year is normal.
off: every year is normal (the same as the switch off).

status = "shock"     if shock rule on, F > 0, fallShare < 1 and fallShare <= recShare
status = "recovery"  else if shock rule on, F > 0 and recShare < 1
status = "normal"    otherwise

share  = fallShare (shock), recShare (recovery), 1 (normal)
spend  = base + share * bonus
```

So under `graduated` a 15% fall pays three-quarters of the bonus, a 20% fall half and a 25% fall a
quarter; a fall of 30% or more pays the base only, and the year after it pays half the bonus. Under
`cliff` a fall of 20% or more pays the base only. When a fall rule and a recovery year both apply,
the smaller share wins; for `cliff` this is exactly "a new shock takes precedence over a recovery
year" (D8). The base still updates by section 7 in shock and recovery years. For `cliff-drawdown`,
"highest earlier start-of-year balance" is the maximum of the start balances of the earlier simulated
years, not including this year; in January mode the caller passes it as `peak`, and the gate applies
to the recovery year as well (question 5).

**Return basis: nominal**, what a statement shows. In the simulation the nominal return is
`(1 + realReturn) * (1 + inflation) - 1`, with the real return after fees and haircut. The `real`
basis stays as a parameter. This formula does not round-trip exactly: a real return of exactly
`-0.20` with zero inflation gives a nominal `-0.19999999999999996`, which is not a 20% fall. Both
implementations use the same formula, so they agree; hand-made test paths at exactly -20% behave
accordingly (question 17).

**Why off by default (research B1).** On the shipped data a portfolio year of -20% or worse
(nominal) happened in five calendar years, 1920, 1930, 1931, 1937 and 2008, and those five carry the
whole effect. For the default plan (age 40, Social Security on, no haircut, fee 0.10%; rule 1.0.0,
so without the limit on cuts, which brings both cut rows of the "off" column to 25.0% and leaves the
other figures in the first two rows unchanged; the base grew 4% a year then, see the note on 1.2.0
below):

| | off | `cliff` | `graduated` |
| --- | --- | --- | --- |
| Highest floor that never failed | $31,500 | $31,500 | $31,600 |
| Lifetime spending, 10th percentile, discounted at 4% | $44,169 | $44,229 | $44,229 |
| Largest one-year cut in spending | 39.0% | 65.3% | 48.9% |
| 90th percentile of each start year's worst cut | 36.2% | 53.3% | 41.2% |

Across 36 situations (ages 40, 55, 65; with and without Social Security; haircut 0 to 2 points; two
ex-US constructions) no variant added a failing start year, and none removed one at haircut 0. The
highest floor rose by up to $600 under `graduated` ($261 on average) and up to $700 under `cliff`,
about what asking for a floor a few hundred dollars lower buys. The largest cut rose by 7 points on average under `graduated` and by
16 points under `cliff`, and by more the shorter the horizon (74% under `cliff` at age 65). The
small gains come from the rebounds after 1931 and 2008 and mostly disappear once later spending is
discounted. Read literally, the brief's decision rule picks `graduated`, so that is the variant
offered when the switch is on; `cliff` stays as the plan's original all-or-nothing form.

**With the limit on cuts (version 1.1.0; question 24).** The order of operations is unchanged: the
limit acts on the total (section 6), the base and bonus are split from the limited total (section
7), and then the shock rule withholds part or all of the bonus. So the shock rule's reduction is
**not** stopped by the limit: after a fall of 30% or more a shock year can still pay the base only,
more than 25% below last year. In the default plan with `graduated` on, the largest one-year cut is
48.9% with or without the 25% limit (research B5) under 1.1.0, and 84.1% under 1.2.0. The limit was not made to act after the shock
rule, because that would change the shock rule too and was not tested. The page says so next to the
shock switch.

**With a level base (version 1.2.0; question 28).** The shock rule pays down to the base, and the base
no longer grows, so after many good years a shock year falls much further. With a $30,000 floor the
largest one-year cut with `graduated` on rises from 48.9% to 84.1%; with the worked-out floor it is
83.2% with `graduated` ($31,600) and 81.5% with `cliff` ($31,500). With the rule off it stays at
25.0%. This makes the case for leaving it off by default stronger.

**`cliff-drawdown` is not offered on the page.** With a non-negative withdrawal, a fall of 20% or
more from last year's start balance always leaves this year's balance at least 20% below that
balance, so the drawdown gate can only bite in recovery years, under deflation on the nominal basis,
or when money arrives before the fall (question 18). In the default plan it differs from `cliff` in
one year of one start year (1931 for the 1930 start) on the nominal basis and in none on the real
basis. The engine keeps it, with the January `peak` input, for the sandbox.

## 9. Withdrawal and the next balance

```
need        = spend - income[k] - oneOff[k]          may be negative: surplus is added to the portfolio
withdrawal  = min(need, P)
unpaid      = need - withdrawal                      zero unless the portfolio is exhausted
shortfall   = min(unpaid, spend)                     the part of planned spending that was not paid
spendActual = spend - shortfall                      never below 0
failed      = spendActual < F - 0.005                the floor could not be paid
ranOut      = unpaid > 0.005                         the portfolio could not pay what was needed
realReturn  = s * (wUS * rUS + wEx * rEx) + (1 - s) * rBondYear - fee - haircut
P_next      = (P - withdrawal) * (1 + realReturn)
```

- `haircut` is the "what if the future is worse" slider: 0 to 0.02, subtracted from every simulated
  year's return, bonds included. It does not change `r`.
- The unpaid part of a one-off cost beyond the year's planned spending is not spending, so
  `spendActual` never goes below 0. A plan with `F = 0` therefore cannot fail; a year in which the
  portfolio could not pay what was needed, including a cost larger than everything available, is
  reported as "ran out of money" (`ranOut`). (Before version 1.0 the shortfall was not capped, so a
  one-off cost larger than the portfolio made `spendActual` negative and "failed" a plan with no
  floor; question 16.)
- After a failed year the path continues (balance 0, spending = outside income).
- `spendPrev` for next year's limit on cuts (and the sandbox guardrails) is `spend`, the planned
  spending, in real terms, also after a year that ran out of money. Because the limit never holds
  spending above `A` (section 6), a planned amount the portfolio could not pay comes only from the
  floor (before version 1.3.0 also from a target that counted future income).

## 10. Simulations

**Historical start years.** For each start year `y0` from 1881 to `lastYear - H0 + 1` (1961 for a
60-year horizon with data through 2020), run years `k = 0 .. H0-1` using the returns, inflation and
January CAPE of calendar year `y0 + k`. Year 0 has no `retPrev`, unless the caller passes the plan's
real last-year values (January mode), in which case year 0 uses them.

If `H0` is longer than the data allows for any start year (fewer than 20 start years available),
the caller is told how many windows were used; partial windows are never used in percentile results.
A named-year replay may run a partial window (for example 2000 with 21 years of data) and must be
labelled as partial. Reference cases that run past 2020 (the 60-year 1966 cases run 55 years) carry
`"partial": true` and fewer than `horizon` rows (question 13).

**Fixed-return path.** Every year's real return equals that year's `r` (so fees are already inside
it; no haircut), CAPE inputs stay at today's values, inflation is 0 (so the nominal return equals
the real return; income that does not rise with inflation still shrinks by `g` a year, section 5) and no shocks occur. With a stock-share glide, `r` changes from year to year and
the path uses each year's own `r_k` (questions 3 and 15). With tilt 1.00, and no limit from money
that has not arrived yet (section 6), the total is level until
the ten-year minimum horizon begins, that is for `k = 0 .. H0 - 10`; after that the rule keeps
planning for 10 more years, so the total falls by 4% to 9% a year over the last nine years
(question 2). This is a test.

**Stock share.** `s` is a constant in version 1, default 1.0 (100% stocks), and the page offers no
glide. Research B2 found that holding 10-40% US bonds made the largest cuts smaller but lowered
median lifetime spending by 10-25% and did not make the floor more secure; spending a little less
while staying in stocks protected the floor better in every equal-cost comparison; and the two
late-life glides tested did worse than staying in stocks. The engine keeps `stockShare` as an array
(a glide by year index) for the version 2 sandbox; when the plan holds bonds, results come from the
real bond series in the data file.

**January mode.** A returning reader enters last year's base and spending in last year's dollars,
last year's and the year before's returns as a statement shows them (nominal), and last year's
inflation. Last year's base and spending are converted to today's dollars with last year's
inflation (`basePrev = lastYearBase * (1 + lastYearInflation)`). Last year's planned spending (plan
field `january.lastYearPlanned`, in last year's dollars) is carried the same way,
`spendPrev = lastYearPlanned * (1 + lastYearInflation)`; the page pre-fills it from the yearly log's
planned spending for last year when there is one. When it is blank there is no `spendPrev`, the
limit on cuts cannot apply this year, and the page says so. The optional "what you actually spent"
field (`january.lastYearSpend`) is kept for the log only and is not read by the rule. On the `real` basis, last year's
return is converted with last year's inflation and the year before's with that year's inflation
(plan field `inflationYearBefore`; last year's inflation is used, with a note, when it is blank)
(question 22).

## 11. Comparison rules

Each comparison rule is run through the same harness: same returns, fees, haircut, income and
one-offs. Each decides only the portfolio withdrawal `w`; then

```
available = max(P + oneOff[k], 0)
w         = min(scheduled, available)
spend     = w + income[k]                                recurring income is spent on top
P_next    = max(P - w + oneOff[k], 0) * (1 + realReturn)
failed    = w < scheduled - 0.005
```

The balance never goes negative (question 6). A rule fails in a year when it cannot pay its own
scheduled amount; `ranOut` equals `failed`. Definitions and standard parameters are in
`docs/research/comparison-rules.md` (fixed 4%, Vanguard dynamic spending, Guyton-Klinger, VPW).

- Vanguard and Guyton-Klinger carry `wPrev`, last year's **scheduled** withdrawal, not the smaller
  amount actually paid once the money ran out (question 7).
- Guyton-Klinger with an empty portfolio treats `w / P` as infinite, so the freeze and
  capital-preservation tests are true (question 8).
- VPW uses the younger person's age (`youngerAge`, default `age`) (question 9).
- Rows: `spend = spendActual = w + income`; the rule's own amount is the row's `scheduled`; `pv`,
  `base` and `bonus` are 0 and `target` / `total` repeat the scheduled amount (question 19).

## 12. Results the engine returns

Per simulated path, per year: calendar year, age, start balance, `r`, `H`, PV of outside money,
target, base, bonus, planned spend, actual spend, withdrawal, outside income, one-off, status, real
return, nominal return, end balance, failed flag, ran-out flag.

Across start years, per age: 10th, 50th and 90th percentile of actual spending and of start balance
(linear interpolation between order statistics, the method of numpy's default `percentile`).

Risk summary: start years that touched the floor and for how many years each; start years that
failed; the largest one-year fall in actual spending (as a share of the prior year, with its start
year and age); number of shock and recovery years per start year; the lowest yearly spending.
Definitions (question 10):

- "Touched the floor" uses actual spending: `spendActual <= F + 0.005`.
- The largest one-year fall is `1 - spendActual[k] / spendActual[k-1]` over `k >= 1` where
  `spendActual[k-1] > 0`. It includes outside income, so Social Security starting raises spending and
  never creates a fall. Falls within 1e-9 of each other are ties, and a tie goes to the earliest
  start year, then the earliest year (version 1.1.0: with the limit on cuts many years fall by
  exactly 25%, and rounding in the last digit would otherwise pick the year).
- Decade bands are by age (`floor(age / 10) * 10`, "40s", "50s", ...) and average the 10th-percentile
  and median series over the ages in the band that the plan covers.

The replay view's representative bad start year is the one whose lifetime average actual spending is
nearest the 10th percentile (numpy linear) of lifetime averages; ties go to the lower average
(question 23).

## 13. Solvers

- Highest floor that never failed: the largest `F` (to the nearest $100) for which no historical
  start year fails, holding every other input fixed. Search by bisection between 0 and the first-year
  target, worked out from the plan's own inputs (today's CAPE values, not a historical year). If even
  that floor never fails, the result is reported as capped. The bisection assumes failures only grow
  with the floor; the claims check scanned every $100 from $20,000 to the target for four set-ups and
  found it monotone (question 11).
- Portfolio needed for a floor: the smallest `P` (to the nearest $1,000) for which a given `F` never
  fails.

The first is also the default floor (section 7). It was found with the same start years it is then
tested on, so its record is perfect by construction and it has no margin: the page shows beside it the
same figure with returns one percentage point a year lower.

Both respect the current haircut, fee and shock settings and must report the number of start years
tested.

## 14. Rule interface (version 2 sandbox)

Every rule, the combined rule included, is an object with `init(context) -> state` and
`step(context, state) -> { decision, state }`; the harness in section 9 to 11 runs any of them over
any return path. The combined rule's components (return estimate, horizon, floor, base and bonus,
shock, collar, guardrails) are separate pure functions selected by parameters, so the sandbox can
switch them one at a time.

## 15. Not in the rule: a cash buffer

Version 1 has no cash buffer and gives no advice to spend one. The build plan's "buffer check"
(spend a T-bill buffer when stocks are more than 10% below their peak) was never defined or tested
in the plan. Research B4 tested two years of the floor held in bills beside the portfolio, spent
whenever the balance was more than 10% below its peak and topped up at a new high. It moved the
highest floor that never failed by $0 to $300 and the largest one-year cut by 1 to 2 points, because
a retiree's balance is below its earlier peak in most years, so the buffer is spent at once and then
sits empty. Cash held unspent lowered the highest floor by a median of $3,100. The engine's
`bufferCheck` helper and the January `peakBalance` field stay for compatibility; the page does not
show them.

## 16. Version 1 defaults

The page's default plan (`defaultPlan` in `src/engine/plan.ts`):

| Input | Default |
| --- | --- |
| Portfolio | $1,000,000 |
| Person | age 40, planning to 100 (60 years) |
| Stocks | 100% of the portfolio, 60% of them US and 40% ex-US |
| Valuation readings | dated values in `src/data/defaults.json` (December 2026: US CAPE 38.33, ex-US CAPE 19.12) |
| Bond real return | `defaults.json` (2.5%); used only when the stock share is below 100% |
| Fee | 0.10% a year |
| Floor (fixed costs, the base) | on, the highest that never failed, worked out from the plan until the reader types one (version 1.2.0; before, 3% of the starting portfolio) |
| Tilt | 100% |
| Base growth | 0 (version 1.2.0; before, 4% a year), so the base stays level in today's dollars |
| Shock rule | off; when on, `graduated` on the nominal basis (gradStart 0.10, deep 0.30, recovery share 0.5) |
| Limit on cuts | on, 25% (version 1.1.0); the page allows 5% to 50% and warns below 10% |
| Cap on rises | none, not offered |
| Guardrails | off, not offered |
| Social Security | $1,800 a month from 67, counted at 80% |
| Haircut | 0 |

The engine's own defaults (`src/engine/defaults.ts`, `research/rule.py` `default_plan`) match this
except where a reference case sets its own values (CAPE 39.8 / 21.5, `rBond` 0.02).

## 17. The spec questions and where they are answered

`docs/research/spec-questions.md` lists 23 questions raised while the two implementations were
written; questions 24 to 26 came with the limit on cuts (version 1.1.0),
question 27 with fixed-dollar income, question 28 with the worked-out base (version 1.2.0), and
question 29 with money that has not arrived yet (version 1.3.0). Each is answered above:

| Question | Section | Answer in short |
| --- | --- | --- |
| 1. Guardrails with the collar off | 6 | `c = spendPrev` (changed in 1.0) |
| 2. Fixed path level only until the 10-year minimum | 10 | reworded; level for `k = 0 .. H0 - 10` |
| 3. Fixed path with a glide | 10 | each year's own `r_k` |
| 4. Floor off means shock off | 7 | the test is `F > 0` |
| 5. Shock variants | 8 | defined; smaller share wins; earlier peak excludes this year |
| 6. Comparison harness when a cost exceeds the money | 11 | `available = max(P + oneOff, 0)`, balance never negative |
| 7. `wPrev` after a failure | 11 | last scheduled withdrawal |
| 8. Guyton-Klinger with an empty portfolio | 11 | ratio infinite |
| 9. VPW for two people | 11 | `youngerAge` |
| 10. Risk summary definitions | 12 | actual spending; falls over `k >= 1`; age bands |
| 11. Solver upper bound | 13 | first-year target from today's inputs; capped flag |
| 12. This-year horizon | 4 | `max(horizon, 10)` |
| 13. Partial windows in the reference file | 10 | `"partial": true` |
| 14. Historical CAPE inputs | 3 | January US CAPE for both |
| 15. Nominal return on the fixed path | 10 | inflation 0 |
| 16. One-off cost larger than the portfolio | 9 | shortfall capped at `spend`; reported as ran out (changed in 1.0) |
| 17. Exact thresholds and the nominal formula | 8 | same formula in both; noted |
| 18. `cliff-drawdown` barely differs from `cliff` | 8 | not offered on the page |
| 19. Comparison-rule rows | 11 | `spend = w + income`; `scheduled` |
| 20. Valuation parts under a return override | 3 | display only |
| 21. Valuation signals `none` and `blended` | 3 | sandbox only; `valuationEx` not shipped |
| 22. January mode, real basis | 10 | conversions defined |
| 23. Representative bad start year | 12 | nearest the 10th percentile of lifetime averages |
| 24. Limit on cuts and the shock rule | 8 | limit first, shock rule after; the shock rule's cut is not stopped (48.9% with `graduated` under 1.1.0, 84.1% under 1.2.0) |
| 25. How the amount the limit adds is shown | 6 | its own line, `spend` minus the same year with the limit off; not part of the bonus |
| 26. Limit on cuts when the money runs low | 6, 9 | never above `A`, the money available; the floor still wins upward |
| 27. Income that does not rise with inflation | 5 | paid in the dollars of its year, divided by the path's own price level; valued ahead at `g` |
| 28. What the base is | 7, 13 | a constant amount for fixed costs: the most that never failed, unless carried forward in January or typed |
| 29. Spending money before it arrives | 6 | never more than the money there is, or that arrives in time, spread over the years until the next arrival |
