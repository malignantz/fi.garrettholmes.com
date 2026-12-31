# Spec questions

Questions about `docs/spec/rule-v1.md` and `docs/research/comparison-rules.md` found while
implementing them. Each entry gives the question, the choice made and where it shows. The Python
reference and the TypeScript engine must make the same choice; the lead decides and the spec is
updated.

**Status 2026-12-31: all 23 resolved in `docs/spec/rule-v1.md` version 1.0.0** (index in its section 17).
The text of each question is kept as it was asked.

## Python reference

Written 2026-12-31 while building `research/rule.py`. Every choice below is what the reference files
in `tests/reference/` encode.

1. **Guardrails do nothing while the collar is off (section 6).** The spec says that with the collar
   off, `c = target` in the guardrail test. Then `c > 1.25 * target` and `c < 0.80 * target` can never
   be true, so guardrails alone never change anything. Guardrails are usually tested on last year's
   spending against the new target, which would mean `c = spendPrev` with the collar off.
   *Choice:* implemented as written (a no-op without the collar). Case `guardrails-1966` therefore
   equals the default path, and this-year case `guardrails-only-no-op` shows it. *Suggest:* use
   `c = spendPrev` when the collar is off, if guardrails are meant to work on their own.
   *Resolved in `docs/spec/rule-v1.md` §6 (changed in 1.0.0: `c = spendPrev`).*

2. **The fixed-return path is level only until the 10-year minimum horizon starts (section 10).**
   In year `k`, `H = max(H0 - k, 10)`. Once `H0 - k < 10`, the rule keeps planning for 10 more years,
   so the total falls by 4% to 9% a year over the last 9 years (default plan with Social Security:
   from $46,426 to $30,537 in the final year; without Social Security it falls to the $30,000 floor
   by age 94). "Level for the whole plan" holds for `k = 0 .. H0 - 10` only.
   *Choice:* the unit test checks level spending for those years and a fall afterwards. *Suggest:*
   reword the spec's test sentence.
   *Resolved in `docs/spec/rule-v1.md` §10 (reworded).*

3. **Fixed-return path with a glide (section 10).** "Every year's real return equals `r` from
   year 0": with a stock-share glide, `r` changes each year. *Choice:* the real return in year `k`
   is that year's `r_k` (the rate the rule itself assumes that year).
   *Resolved in `docs/spec/rule-v1.md` §10.*

4. **Floor off means shock off (section 7).** *Choice:* the shock rule is active only when it is
   enabled and `F > 0`. A plan with the floor switched on at exactly $0 cannot be told apart from
   floor off.
   *Resolved in `docs/spec/rule-v1.md` §7.*

5. **Shock refinement variants (section 8, brief B1).** The brief describes them in words.
   *Choices:* `graduated` pays `1 - (fall - 0.10) / (deep - 0.10)` of the bonus for falls between 10%
   and 30% (`shock.gradStart`, default 0.10); `half` pays `shock.halfShare` (0.5) after a fall of 20%
   or more and nothing after 30% or more. When a fall rule and a recovery year both apply, the
   **smaller** bonus share wins; for `cliff` this is exactly "a new shock takes precedence". Status
   is "shock" when the fall rule binds, "recovery" when the recovery share binds. `cliff-drawdown`:
   "highest earlier start-of-year balance" is the maximum of the start balances of the previous
   simulated years (not including this year; in January mode the caller passes `peak`). The drawdown
   test (balance at least 20% below that peak, `shock.drawdown`) gates both the shock and the recovery
   year. `off` is the same as `enabled: false`.
   *Resolved in `docs/spec/rule-v1.md` §8.*

6. **Comparison harness when a cost exceeds the money available (section 11).** "`w` is limited to
   the money available (`P + oneOff[k]` if positive)". *Choice:* `available = max(P + oneOff, 0)`,
   `w = min(scheduled, available)`, `P_next = max(P - w + oneOff, 0) * (1 + realReturn)`, so the
   balance never goes negative. Failure: `w < scheduled - 0.005`.
   *Resolved in `docs/spec/rule-v1.md` §11.*

7. **`wPrev` after a failure (Vanguard, Guyton-Klinger).** *Choice:* `wPrev` is last year's
   **scheduled** withdrawal (the rule's own amount), not the smaller amount actually paid once the
   money ran out. Only matters after a failure; neither rule fails on the shipped data.
   *Resolved in `docs/spec/rule-v1.md` §11.*

8. **Guyton-Klinger with an empty portfolio.** `w / P` when `P = 0`. *Choice:* the ratio is treated
   as infinite (freeze and capital-preservation tests are true). Only matters after a failure.
   *Resolved in `docs/spec/rule-v1.md` §11.*

9. **VPW for two people.** `comparison-rules.md` says VPW uses the younger person's age. The
   reference inputs have one `age`. *Choice:* an optional plan key `youngerAge` (default `age`); no
   reference case uses it.
   *Resolved in `docs/spec/rule-v1.md` §11.*

10. **Risk summary definitions (section 12).** *Choices:* "touched the floor" uses actual spending
    (`spendActual <= F + 0.005`); the largest one-year fall is `1 - spendActual[k] / spendActual[k-1]`
    over `k >= 1` and includes outside income (Social Security starting raises spending, it never
    creates a fall); decade bands are by age (`floor(age / 10) * 10`) and average the percentile
    series over the ages in the band that the plan covers.
    *Resolved in `docs/spec/rule-v1.md` §12.*

11. **Solver upper bound (section 13).** "Between 0 and the first-year target". *Choice:* the
    first-year target from the plan's own inputs (today's CAPE values, not a historical year). If
    even that floor never fails, the result is reported with `capped: true`. The bisection assumes
    failures only grow with the floor; the claims check scanned every $100 from $20,000 to the target
    for four set-ups and found it monotone.
    *Resolved in `docs/spec/rule-v1.md` §13.*

12. **This-year horizon.** *Choice:* `H = max(horizon, 10)`, where `horizon` is the years left as
    entered (plan-to age minus age, or the two-person maximum passed directly).
    *Resolved in `docs/spec/rule-v1.md` §4.*

13. **Partial windows in the reference file.** The brief asks for 60-year cases starting in 1966;
    data end in 2020, so those run 55 years. Section 10 allows a partial named-year replay. *Choice:*
    such cases carry `"partial": true` and fewer than `horizon` rows. They are never used in
    percentile results.
    *Resolved in `docs/spec/rule-v1.md` §10.*

14. **Historical CAPE inputs.** *Choice:* in historical paths `capeUS = capeEx =` the January US CAPE
    of the simulated year (signal `us`); the case inputs `capeUS` / `capeEx` (39.8 / 21.5) are
    carried for the fixed path and this-year cases only. Reference cases never read
    `src/data/defaults.json`.
    *Resolved in `docs/spec/rule-v1.md` §3.*

15. **Nominal return on the fixed path.** Inflation is "irrelevant" there. *Choice:* inflation 0,
    so `nominalReturn = realReturn` in fixed-path rows.
    *Resolved in `docs/spec/rule-v1.md` §10.*

## TypeScript engine

Written 2026-12-31 while building `src/engine/`. On items 1-15 above the engine makes the same
choice as the Python reference (parameter names `gradStart`, `halfShare`, `drawdown`, `youngerAge`,
January `peak`), and `tests/reference.test.ts` passes on all 88 reference cases to the cent and 1e-9.
Additional points:

16. **A one-off cost larger than the portfolio makes `spendActual` negative (section 9).** With
    `need = spend - income - oneOff` and the cost unpaid, `spendActual = spend - shortfall` goes below
    zero, so the year "fails" even at `F = 0`, against the sentence "a plan with `F = 0` cannot fail".
    *Choice:* implemented as written. *Suggest:* either cap the shortfall at `spend` (the unpaid part
    of a cost is not spending) or say that an unpayable cost is a failure.
    *Resolved in `docs/spec/rule-v1.md` §9 (changed in 1.0.0: the shortfall is capped at `spend` and the year is reported as ran out of money).*

17. **Exact thresholds and the nominal formula (section 8).** `(1 + real)(1 + inflation) - 1` does
    not round-trip: a real return of exactly -0.20 with zero inflation gives a nominal
    -0.19999999999999996, which is not a 20% fall. Both implementations use the same formula, so they
    agree; noted because hand-made test paths at exactly -20% behave unexpectedly.
    *Resolved in `docs/spec/rule-v1.md` §8.*

18. **`cliff-drawdown` barely differs from `cliff` in shock years (brief B1).** With a non-negative
    withdrawal, a fall of 20% or more from last year's start balance always leaves this year's balance
    at least 20% below that balance, which is itself an earlier start-of-year balance. So the gate can
    only bite in recovery years, under deflation on the nominal basis, or when money arrives (income
    surplus, one-off) before the fall. Worth knowing before reading the B1 backtest.
    *Resolved in `docs/spec/rule-v1.md` §8 (`cliff-drawdown` is not offered on the page).*

19. **Comparison-rule rows (section 11).** `spend = w + income[k]` with `w` already limited to the
    money available, as the section says (so `spend = spendActual`); the rule's own amount is the
    row's `scheduled`. `pv`, `base`, `bonus` are 0 and `target`/`total` repeat the scheduled amount.
    *Resolved in `docs/spec/rule-v1.md` §11.*

20. **Valuation parts under a return override.** The engine still reports `ey`, `rVal`, `rStock`
    (so the page can show the calculated value beside the override); the Python reference reports
    them as null. Display only; `r` is the same.
    *Resolved in `docs/spec/rule-v1.md` §3.*

21. **Valuation signals not yet specified.** *Choices:* `none` sets the stock estimate to the 4.5%
    anchor (so `r = s * 0.045 + (1 - s) * rBond - fee`); `blended` reads `valuationEx` from the data
    file and starts at the first year where both readings exist. Neither is used in version 1.
    *Resolved in `docs/spec/rule-v1.md` §3.*

22. **January mode, real basis.** A statement shows nominal returns. On the `real` basis the plan
    converts last year's return with last year's inflation, and the year before's return with that
    year's inflation (a new plan field `inflationYearBefore`; last year's inflation is used, with a
    note, when it is blank). Last year's base and spending are converted to today's dollars with
    `lastYearInflation` (`basePrev = lastYearBase * (1 + lastYearInflation)`).
    *Resolved in `docs/spec/rule-v1.md` §10.*

23. **Representative bad start year (replay view).** *Choice:* the start year whose lifetime average
    actual spending is nearest the 10th percentile (numpy linear) of lifetime averages; ties go to the
    lower average.
    *Resolved in `docs/spec/rule-v1.md` §12.*
