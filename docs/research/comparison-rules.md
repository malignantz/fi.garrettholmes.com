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

`ruleParams: { "rate": 0.04, "upper": 1.2, "lower": 0.8, "cut": 0.10, "raise": 0.10, "inflationCap": 0.06, "noCutFinalYears": 15 }`

```
year 0:  w = rate * P ;  iwr = rate
later, with infl = last year's inflation and nomRet = last year's nominal portfolio return:
  1. inflation rule (the nominal withdrawal rises with inflation, capped, and is frozen after a
     losing year if the withdrawal rate is above its starting level), in real terms:
       raise     = min(max(infl, 0), inflationCap)            the nominal raise
       candidate = wPrev * (1 + raise) / (1 + infl)
       freeze    = nomRet < 0 and candidate / P > iwr
       w         = freeze ? wPrev / (1 + infl) : candidate
     (with 0 <= infl <= inflationCap and no freeze, w = wPrev; in a deflation year the nominal
      amount is held, so the real amount rises)
  2. capital preservation rule (skipped in the last noCutFinalYears years of the plan):
       if w / P > upper * iwr:  w = w * (1 - cut)
  3. prosperity rule:
       if w / P < lower * iwr:  w = w * (1 + raise)
```

Rules 2 and 3 are tested on the value after rule 1; at most one of them applies in a year.

## Variable percentage withdrawal (VPW, Bogleheads)

`ruleParams: { "stockGrowth": 0.05, "bondGrowth": 0.019 }`

```
g = s * stockGrowth + (1 - s) * bondGrowth          s = stock share this year
n = max(H0 - k, 1)                                  years left to the plan-to age
w = P * g / ((1 - (1 + g)^-n) * (1 + g))            start-of-year payment that empties the portfolio in n years
```

## What the comparison reports

For each rule, across the historical start years: average spending in the first ten years (median
and 10th percentile across start years), the lowest single year of spending (worst across start
years and the median start year's lowest), the largest one-year cut, the end balance (median and
10th percentile) and the number of start years that failed.

## Source check

To be filled in by the research pass: the published source for each rule's parameters, and any
place this page departs from it.
