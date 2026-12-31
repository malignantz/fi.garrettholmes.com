# Comparison rules

The four standard rules the site runs beside the combined rule. All are stated in real terms
(today's dollars), stepped yearly, withdrawing at the start of the year, through the harness in
`docs/spec/rule-v1.md` section 11. `P` is the start-of-year balance, `w` the portfolio withdrawal,
`P0` and `w0` their first-year values.

Status: definitions written 2026-12-31 from the published descriptions; the source check is recorded
at the end of this page.

All three rate-based rules start from the same rate (default 4.0%, one shared setting on the site),
so differences in the results come from the rules and not from the starting point.

## Fixed (the "4% rule")

`ruleParams: { "rate": 0.04 }`

```
w = rate * P0          every year, constant in real terms
```

## Vanguard dynamic spending

`ruleParams: { "rate": 0.04, "ceiling": 0.05, "floor": 0.025 }`

```
year 0:  w = rate * P
later:   w = clamp(rate * P, wPrev * (1 - floor), wPrev * (1 + ceiling))
```

`wPrev` is last year's withdrawal in real terms.

## Guyton-Klinger decision rules

`ruleParams: { "rate": 0.04, "upper": 1.2, "lower": 0.8, "cut": 0.10, "raise": 0.10, "inflationCap": null, "noCutFinalYears": 15 }`

The 2006 rule set: no cap on the inflation adjustment (`inflationCap: null`). A number there (0.06)
gives Guyton's 2004 variant. Revised 2026-12-31 after the source check below; the first draft had
the 6% cap on by default and held the nominal amount in deflation years.

```
year 0:  w = rate * P ;  iwr = rate
later, with infl = last year's inflation and nomRet = last year's nominal portfolio return:
  1. withdrawal rule. The nominal withdrawal follows inflation, up or down; the rise is capped only
     when inflationCap is a number; a rise is skipped after a losing year if the withdrawal rate
     is above its starting level. In real terms:
       adj       = inflationCap is null ? infl : min(infl, inflationCap)     the nominal change
       candidate = wPrev * (1 + adj) / (1 + infl)
       freeze    = nomRet < 0 and adj > 0 and candidate / P > iwr
       w         = freeze ? wPrev / (1 + infl) : candidate
     (with no cap and no freeze, w = wPrev: the real amount is unchanged, in deflation years too)
  2. capital preservation rule (skipped when fewer than noCutFinalYears + 1 years remain, that is
     when H0 - k <= noCutFinalYears):
       if w / P > upper * iwr:  w = w * (1 - cut)
  3. prosperity rule:
       if w / P < lower * iwr:  w = w * (1 + raise)
```

Rules 2 and 3 are tested on the value after rule 1; at most one of them applies in a year.

## Variable percentage withdrawal (VPW, Bogleheads)

`ruleParams: { "stockGrowth": 0.05, "bondGrowth": 0.019, "toAge": 100, "maxRate": 0.10 }`

As the Bogleheads worksheet (v2.9) does it: the payment is worked out to age 100 whatever the plan-to
age, and the yearly percentage never exceeds 10%, so VPW does not empty the portfolio. Revised
2026-12-31 after the source check below; the first draft ran to the plan-to age with no cap.

```
g    = s * stockGrowth + (1 - s) * bondGrowth        s = stock share this year
a    = age in year k (the younger person's age when there are two people)
n    = max(toAge - a, 1)
rate = g / ((1 - (1 + g)^-n) * (1 + g))              start-of-year payment rate over n years
       (when g = 0: rate = 1 / n)
w    = P * min(rate, maxRate)
```

## What the comparison reports

For each rule, across the historical start years: average spending in the first ten years (median
and 10th percentile across start years), the lowest single year of spending (worst across start
years and the median start year's lowest), the largest one-year cut, the end balance (median and
10th percentile) and the number of start years that failed.

## Source check

Checked 2026-12-31 against the papers and against FI Calc and cFIREsim. "Read" means the page or PDF
itself was loaded that day. Recommended changes to the definitions above are listed at the end;
the definitions themselves were not edited.

### Fixed 4% (Bengen 1994)

Source: William P. Bengen, "Determining Withdrawal Rates Using Historical Data", *Journal of
Financial Planning*, October 1994; FPA reprint, March 2004, read:
https://www.financialplanningassociation.org/sites/default/files/2021-04/MAR04%20Determining%20Withdrawal%20Rates%20Using%20Historical%20Data.pdf

- Method: a first-year withdrawal as a percentage of the starting portfolio, "followed by
  inflation-adjusted withdrawals each succeeding year", for retirements starting each 1 January from
  1926 (Ibbotson data). Illustration portfolio 50% stocks, 50% intermediate-term Treasuries.
- Finding: "a first-year withdrawal of 4 percent … followed by inflation-adjusted withdrawals in
  subsequent years, should be safe. In no past case has it caused a portfolio to be exhausted before
  33 years". 4.25% could fail in 28 years. Recommended stock share: as close to 75% as possible,
  never below 50%.
- Matches our definition (`w = rate * P0`, constant real). Differences are of context, not of rule:
  Bengen's test was 30 years on a stock/Treasury mix; ours is up to 60 years and 100% stocks by
  default. The withdrawal timing within the year was not found in the text extract (**unverified**);
  our harness withdraws at the start of the year, as FI Calc and Guyton-Klinger do.

### Vanguard dynamic spending

Sources read:
- Vanguard Research, "From assets to income: A goals-based approach to retirement spending",
  Australian edition, August 2018 (Smart, Zahm, Geysen, Jaconetti):
  https://www.firstlinks.com.au/uploads/whitepapers/Vanguard-assets-to-income-wp.pdf. Uses
  "a 5% ceiling (increase) and a –2.5% floor (decrease)". The rule: "a retiree calculates each year's
  spending by taking a stated percentage of the prior year-end's real portfolio balance. The retiree
  then calculates a ceiling and a floor by applying chosen percentages to the previous year's real
  spending", and "withdrawals are kept within a maximum percentage increase and minimum percentage
  decrease in real (inflation-adjusted) spending".
- Vanguard client piece "Dynamic spending: A better way to budget in retirement" (2020), citing
  Jaconetti, DiJoseph, Kinniry, Pakula and Lobel, 2020, *From assets to income* (US revision):
  https://static1.squarespace.com/static/5a29de13e5dd5b5fb7021e6c/t/5f24496b6a74cc6a86087807/1596213612245/Vanguard+-+Dynamic+Spending.pdf.
  Its diagram labels the rule "5.0% ceiling/–1.5% floor"; its worked example uses "a 5% ceiling and a
  2.5% floor".
- The original US paper is dated September 2016 (AAII and PR Newswire coverage, search extracts);
  not read directly. No Vanguard paper titled "Vanguard's dynamic approach to retirement spending"
  (2017) was found; the brief's citation should point to *From assets to income*.

Which floor is standard: **−2.5%** is the figure in the 2016 paper, the 2018 edition and Vanguard's
2021 note "Sustainable spending rates in turbulent markets" (search extract), and it is FI Calc's
default (rate 4%, floor 2.5%, ceiling 5%, read from the FI Calc app bundle). −1.5% is the 2020 US
revision's illustrative starting point. Keep −2.5% as the default so results line up with FI Calc;
−1.5% can be a labelled variant.

Matches our definition (`clamp(rate * P, wPrev * (1 - floor), wPrev * (1 + ceiling))`, in real
terms). One note: the 2020 client piece's arithmetic ($40,000 → ceiling $42,000, floor $39,000 "with
a 3% rate of inflation") applies the percentages to the nominal prior amount, which contradicts the
research papers' "real spending". We follow the papers.

### Guyton-Klinger decision rules

Source: Jonathan T. Guyton and William J. Klinger, "Decision Rules and Maximum Initial Withdrawal
Rates", *Journal of Financial Planning*, March 2006; FPA copy read:
https://www.financialplanningassociation.org/sites/default/files/2021-10/MAR06%20JFP%20Guyton%20PDF.pdf

What the paper says, rule by rule:

- **Withdrawal timing:** "Each year's entire withdrawal was made on the first day of that year …
  Withdrawals rose annually by the prior year's inflation rate and were modified by any decision rules
  in effect." Matches.
- **Inflation rule (6% cap): dropped in the final rule set.** The executive summary says the paper
  "eliminates the inflation rule (which caps annual inflationary adjustments)", and the text: "we
  found that removing the inflation rule increased the purchasing power maintained by more than 10
  percent without reducing the probability of success. Accordingly, we will no longer apply the
  inflation rule when the capital preservation rule is also in force." The 6% cap ("The maximum
  annual inflationary increase is 6 percent", no make-up) is Guyton's 2004 rule. **Our definition
  keeps the cap (`inflationCap: 0.06`); the 2006 standard has none.** FI Calc has no cap setting
  either.
- **Withdrawal rule (freeze), modified version:** "there is no increase following a year where the
  portfolio's total return is negative and when that year's withdrawal rate would be greater than the
  initial withdrawal rate. There is no make-up for a missed increase." Matches our `freeze`
  (`nomRet < 0 and candidate / P > iwr`). FI Calc states the same three conditions (negative return,
  "Inflation would increase the amount of money that you withdraw", rate above the initial rate) and
  has the rule on by default.
- **Deflation:** the paper is silent. Our definition holds the nominal amount in a deflation year
  (`raise = max(infl, 0)`), so the real amount rises. A literal reading ("rose … by the prior year's
  inflation rate") and cFIREsim's code move the withdrawal with CPI both ways, so the real amount is
  unchanged. Deflation years are common in the data before 1940, so this choice changes results.
- **Capital preservation rule:** "applies when a current year's withdrawal rate—using the decision
  rules in effect—has risen more than 20 percent above the initial withdrawal rate", and then "the
  current year's withdrawal is reduced by 10 percent". It "expires 15 years before the maximum age to
  which the retiree wishes to plan; for example, a retiree assuming she would not live beyond age 100
  would discontinue the capital preservation rule after age 85." Matches, with one ambiguity: with a
  plan-to age of 100 (last withdrawal at 99), "after age 85" means the rule still applies at 85 and is
  skipped for the 14 withdrawals at ages 86-99; our "last 15 years" also skips age 85. cFIREsim-open
  does what we do (applies only while more than 15 years remain). FI Calc's "ignore last fifteen
  years" switch is **off by default**, so FI Calc's default GK applies the cut to the end.
- **Prosperity rule:** "applies in years with a withdrawal rate more than 20 percent below the initial
  withdrawal rate"; the withdrawal "is increased by 10 percent". No time limit. Matches.
- **Portfolio management rule:** decides which assets fund the withdrawal (sell over-weight classes
  first; no equity sales after a losing year if cash and bonds suffice). It does not change the
  amount. It does change returns slightly in a multi-asset portfolio, because it acts as a rebalancing
  rule; our harness rebalances every year instead. With 100% stocks it has no effect.
- **Published initial rates:** "initial withdrawal rates of 5.2–5.6 percent are sustainable at the 99
  percent confidence standard for portfolios containing at least 65 percent equities"; "with 50
  percent equities, maximum initial withdrawal rates drop to as low as 4.6 percent". These are for
  40 years, from Monte Carlo runs (lognormal returns, 14,000 trials) with means and deviations from
  1973-2004 and 1928-2004, on multi-asset portfolios. They are not historical-sequence results, and
  they allow the cuts. Our shared 4.0% starting rate is below them; the site should say so.

FI Calc's implementation (read 2026-12-31): the docs page
(https://ficalc.app/docs/withdrawal-strategies/guyton-klinger) gives no formulas, and the engine now
ships as WebAssembly with no public source. From the app's help text and default settings in its
JavaScript bundle: initial withdrawal $40,000 on the default $1,000,000 (4%), upper and lower
guardrails 20%, cut and raise 10%, modified withdrawal rule on, "ignore last fifteen years" off, no
inflation cap. Their worked example tests the guardrail on the inflation-adjusted withdrawal divided
by the current portfolio, as ours does.

cFIREsim-open (`boknows/cFIREsim-open`, `js/spendingModule.js`, Apache-2.0, last pushed 2022) has a
simpler GK: guardrails tested on last year's spending over this year's portfolio, before the
inflation step; no freeze; no cap; cut skipped in the last 15 years. Its live site (cFIREsim 3.0) was
rewritten in Python/Django and the current code is not published, so its present GK is unknown.

### Variable percentage withdrawal (Bogleheads)

The wiki page https://www.bogleheads.org/wiki/Variable_percentage_withdrawal **could not be loaded**
(Cloudflare challenge: HTTP 403 to curl, 402 to the fetch tool, challenge page in headless Chrome;
the Wayback Machine returned 429). The points below come from FI Calc's VPW page, which says it follows
"the Bogleheads VPW Retirement Worksheet v2.9" (read: https://ficalc.app/docs/withdrawal-strategies/vpw),
and from Bogleheads forum posts seen only as search extracts.

- **Growth rates:** 5.0% real for stocks and 1.9% real for bonds, weighted by the allocation (FI Calc:
  "expected real returns of 5% for stocks and 1.9% for bonds, weighted by their allocation"; forum
  extract: 60/40 gives 3.76%). One older forum post used 1.8% for bonds. Matches our `stockGrowth`
  and `bondGrowth`.
- **Payment timing:** start of year. Forum extracts give the worksheet formula as
  `PMT(rate, 100 − age, −1, 0, 1)`, where the final `1` means a payment at the beginning of the period.
  Matches our formula.
- **Horizon:** to age 100 (`n = 100 − age`), using the younger spouse's age for a couple. FI Calc:
  "The calculation plans to age 100". Our `n = max(H0 − k, 1)` is the same only when the plan-to age
  is 100.
- **The last years: a 10% cap.** FI Calc: "The annual withdrawal percentage is capped at 10%,
  including at ages 100 and older" and "VPW does not aim to empty your portfolio in the final
  simulated year". Forum extracts agree that the worksheet caps the percentage at 10% in old age, and
  that the wiki table gives no percentage above about age 88. Older table versions ran to 100% at age
  99 (forum extract). **Our definition has no cap and empties the portfolio in the final year.** With
  100% stocks the cap binds from 13 years left (our formula gives 10.1% at n = 13 and 10.7% at
  n = 12), so this changes the last 13 years and the end balance.
- Worksheet range: ages 18-120, stock shares 30-90% in 10-point steps (FI Calc docs). 100% stocks is
  an extension of the formula, as in FI Calc.

### Recommended changes to the definitions

Made on 2026-12-31: items 1, 2 (the withdrawal follows CPI both ways) and 4. Items 3, 5 and 6 need
no change.

1. **Guyton-Klinger: drop the 6% inflation cap** (set `inflationCap` to none by default), to match
   the 2006 rule set and FI Calc. Keep 0.06 only as a "Guyton 2004" variant.
2. **Guyton-Klinger: decide deflation.** Either keep the nominal floor and say so, or let the
   withdrawal follow CPI down (`raise = infl`, real amount unchanged). The second is the literal
   reading and what cFIREsim does. Record the choice.
3. **Guyton-Klinger, final years:** keep `noCutFinalYears: 15`, but note that FI Calc's default does
   not use it (its switch is off), so default-to-default comparisons with FI Calc differ late in the
   plan. The paper's age-85 example suggests 14 skipped withdrawals for a plan to 100; minor.
4. **VPW: add `maxRate: 0.10`** (`w = P * min(pmtRate, 0.10)`), and fix the horizon at age 100
   (`n = max(100 − age, 1)`) instead of the plan-to age, to match the worksheet. Then VPW does not
   empty the portfolio, and the comparison's end balance for VPW becomes meaningful.
5. **Vanguard: keep 5% / −2.5%.** Cite *From assets to income* (2016; 2018 and 2020 editions) and
   mention −1.5% as Vanguard's 2020 illustration.
6. Fixed 4%: no change.
