# B3: the valuation signal in the backtest

Written 2026-12-31. Brief section B3 (`docs/research/2026-12-31-research-brief.md`). Today's
formula blends a US CAPE and an ex-US CAPE; the backtest uses the US CAPE of each January for the
whole 60/40 US/ex-US stock holding, because the JST data has no earnings. This page asks whether the
valuation term earns its place, whether a constructed ex-US signal is better, how much the formula's
constants matter, how well the signal predicted past returns, and whether the constants were fitted
on the same history.

## Recommendation

**Keep the signal as it is (`us` in the backtest, two CAPEs live, constants unchanged). Do not adopt
`blended`.** Describe the valuation term modestly: in this data it made spending smoother and moved
today's number toward current valuations. It did not reduce failures or floor-years compared with a
constant at the same average level, and it predicted 10-year returns only weakly.

1. `blended` changes almost nothing. The best proxy JST allows (ex-US dividend yields relative to US)
   moves the stock return estimate by 0.12 points on average. The highest floor that never failed
   moves by $300 at most, and failures and floor-years by one or two. It predicted the mix's returns
   *worse* than the US CAPE alone. The brief's test ("adopt only if it clearly improves the bad-case
   measures or the forecast") fails.
2. The valuation term against a constant (`none`). At the same average level (4.77%, the mean of the
   `us` estimate over 1881-2020), the constant does about as well on the bad cases. It does slightly
   better on the highest floor ($32,000 against $31,500) and on 10th-percentile lifetime spending
   ($43,960 against $42,765). It is worse on the smoothness measures: mean yearly change 10.8%
   against 9.2%, worst cut 68.9% against 65.3%, first-decade 10th percentile $41,286 against $42,546.
   What drives failures is the *level* of the assumed return, not the signal. A constant 4.0% cuts
   failures at a 1-point haircut from 11 to 2.
3. The constants matter mainly through the level they set. Within plausible ranges (intercept ±0.5
   points, slope 0.4-0.6, anchor 4-5%, either clamp) the highest floor moves between $30,700 and
   $32,400, and the 1-point-haircut failures between 10 and 13. Only a slope of 1.0 or dropping the
   anchor does clear harm.
4. Look-ahead: **yes, partly.** The 1.75% and 0.5 are Early Retirement Now's, calibrated on US data
   from 1871 on, which is the US 60% of this backtest. The 4.5% anchor sits near the historical mean
   of the estimate. The clamp's source is not recorded. The constants were not tuned to *this*
   backtest, though: the spec's values are not the best on its bad-case measures (lower intercepts,
   slopes and anchors all do better), so the look-ahead flatters the story rather than the results.
   The forecast statistics are the place where look-ahead shows. Fitted with hindsight, CAPE explains
   about a quarter of 10-year returns. Tested year by year with only the data available at the time,
   it did no better than the historical average over 10 years.

**Spec change needed:** none to the formula. Section 3's "(research: blended signal)" can be closed:
the historical simulation keeps `capeUS = capeEx = ` January US CAPE. `valuationEx` is not added to
`src/data/returns.json` (data-format.md can drop the sentence or keep it as a version 2 option).
Spec question 21 stands as implemented.

## Methodology page wording

The plain-language text the page may use about the live rule and the tested rule, with the numbers
as of the December 2026 inputs (update the three figures when the defaults change):

> **The rule you run is slightly different from the rule we tested.** This year's return estimate
> uses two valuation readings, the US CAPE and an ex-US CAPE, weighted by your stock mix. The
> historical data we test against (the Jordà-Schularick-Taylor database) has no company earnings for
> countries outside the US, so in the backtest the US CAPE of each January stands in for the whole
> stock holding. With today's values the two-CAPE estimate is 4.04% before fees. With the US CAPE
> standing in for both, it would be 3.78%, which would make this year's default figure about $1,700
> (4%) lower. We also tested an ex-US valuation measure built from dividend yields in its place. It
> changed the backtest results very little (the highest floor that never failed moved by $300 on
> $1,000,000) and it explained past returns less well than the US CAPE alone, so the backtest keeps
> the US CAPE.

On how much the valuation term can be trusted (replaces the CAPE half of the sentence in
`reference-figures.md` section 5):

> In past US data, the CAPE reading explained about a quarter of the differences between one
> 10-year return and the next, and about half for 20-year returns, judged with hindsight. Used year
> by year with only the data available at the time, it did little better than the long-run average
> over 10 years. Over the next 10 years, actual returns differed from the estimate by about 5 points
> a year on average. The estimate was also lower than what the mix went on to return, by about 1.5
> points a year, which in the past meant spending rose later. The constants come from a published US
> rule (Early Retirement Now) that was fitted on much of the same US history. Treat the estimate as a
> cautious planning number, not a forecast.

Do not say that the valuation term "protects" the plan or "reduced failures": in this data it did
not, against a constant at the same level.

## Reproduce

From the repo root (needs `research/raw/` from `fetch_data.py` and `research/out/exus_countries.csv`
from `build_series.py`):

```sh
research/.venv/bin/python -I research/partb/b3_signal.py research/raw/jst/JSTdatasetR6.xlsx  # -> research/out/b3/valuation_ex.csv, returns-b3.json
research/.venv/bin/python -I research/partb/b3_sanity.py      # default case against claims-check.md
research/.venv/bin/python -I research/partb/b3_backtest.py    # -> research/out/b3/backtest.{txt,json}, about 3 minutes
research/.venv/bin/python -I research/partb/b3_forecast.py    # -> research/out/b3/forecast.{txt,json}
```

`b3_lib.py` holds the set-up. It swaps `rule.assumed_return` for a version with parameterised
constants while a variant runs, and restores it afterwards. `rule.py`, `harness.py` and
`src/data/returns.json` are not changed.

**Sanity check (passes).** Through the wrapper with the spec's constants, the default case is
identical to `rule.py` and matches `claims-check.md`. At fee 0: no failures, 23 start years touch
the floor (83 floor-years), worst cut 65.9%, highest floor $31,900. At fee 0.10%: 25 (98), lifetime
10th percentile / median $42,765 / $66,166, worst cut 65.3%, highest floor $31,500.

## The ex-US proxy (`blended`)

JST release 6 gives each country's dividend yield, `eq_dp[t] = dividend[t] / price[t]`, with the
price at the end of year t. The construction was fixed before any backtest was run:

1. **Ex-US dividend yield for January y:** the GDP-weighted mean of `eq_dp[y-1]` over the ex-US
   countries in the return series that year. The weights are the same as `exUsStock`'s for year y
   (previous-year GDP in dollars), renormalised over the countries that have a yield. Switzerland
   (1930s-1950s) and the Netherlands (1920s-1940s) have gaps.
2. **US dividend yield** on the same basis: JST's `eq_dp` for the USA (taken from Shiller).
3. **Smoothing:** trailing 5-year mean (variants: 1 and 10 years).
4. **Main mapping, "relative":** assume ex-US firms paid out the same share of cyclically adjusted
   earnings as US firms in the same year, so `valuationEx = capeUS × dyUS / dyEx`. No fitted
   constant and no future data. It is the move `current-values.md` already makes for today's
   values. Comparison mappings: "scaled", `1 / valuationEx = k × dyEx`, with `k` the ratio of mean
   US 1/CAPE to the mean smoothed US yield: over the whole sample (k = 1.60, look-ahead) or over the
   years up to y (real time).

The series is in `research/out/b3/valuation_ex.csv` (every construction, unrounded). The main one is
also in `research/out/b3/returns-b3.json` as `valuationEx`, rounded like `capeUS`. Some values:

| January | US CAPE | US yield (5y) | Ex-US yield (5y) | Proxy ex-US CAPE (relative) | Scaled, expanding k |
| --- | ---: | ---: | ---: | ---: | ---: |
| 1900 | 18.67 | 4.18% | 3.94% | 19.8 | 21.0 |
| 1929 | 27.08 | 5.19% | 4.37% | 32.2 | 15.2 |
| 1950 | 10.75 | 5.02% | 2.57% | 21.0 | 26.1 |
| 1980 | 8.85 | 4.73% | 4.22% | 9.9 | 15.5 |
| 1990 | 17.05 | 3.78% | 2.46% | 26.2 | 25.9 |
| 2000 | 43.77 | 2.02% | 1.93% | 46.0 | 33.2 |
| 2020 | 30.99 | 1.99% | 3.00% | 20.6 | 20.9 |

The relative proxy tracks the US CAPE closely (correlation of earnings yields 0.80; 0.54 for the
scaled one). It moves the stock estimate by 0.12 points on average and by 0.45 at most (1949-1952,
when war-damaged ex-US dividends were low).

## Results: signal variants

Fee 0.10%, $1,000,000, 60/40 US/ex-US, 100% stocks, floor $30,000, Social Security $1,800 a month at
67 counted at 80%, shock rule `cliff` (nominal). "Today" is the first-year figure with the December
2026 inputs (US CAPE 38.33, ex-US 19.12); it is the same for `us` and `blended`, which differ only in
the past.

**Age 40, haircut 0 (81 start years)**

| Variant | Fail | Touch (floor-yrs) | Highest floor | Life p10 | Life median | Decade-1 p10 | Decade-1 median | Worst cut | p90 cut | Mean change | Median end | Today |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| `us` (spec) | 0 | 25 (98) | $31,500 | $42,765 | $66,166 | $42,546 | $54,623 | 65.3% | 53.3% | 9.23% | $286,199 | $46,905 |
| `blended`, relative 5y (main) | 0 | 24 (93) | $31,800 | $43,300 | $66,496 | $42,178 | $54,443 | 65.3% | 52.8% | 9.29% | $294,257 | $46,905 |
| `blended`, relative 1y | 0 | 24 (93) | $31,700 | $43,310 | $66,479 | $42,208 | $54,528 | 65.8% | 54.1% | 9.35% | $293,876 | $46,905 |
| `blended`, relative 10y | 0 | 25 (99) | $31,700 | $43,226 | $66,590 | $42,254 | $54,376 | 65.2% | 53.1% | 9.36% | $294,281 | $46,905 |
| `blended`, scaled full-sample k | 0 | 26 (93) | $31,600 | $43,015 | $65,865 | $42,249 | $54,890 | 66.5% | 55.2% | 9.69% | $291,682 | $46,905 |
| `blended`, scaled expanding k | 0 | 24 (88) | $32,000 | $43,379 | $66,719 | $42,056 | $54,362 | 66.3% | 55.2% | 9.72% | $294,881 | $46,905 |
| `none` 4.5% (spec) | 0 | 27 (99) | $32,700 | $45,200 | $67,583 | $40,351 | $53,483 | 68.3% | 56.6% | 10.91% | $330,676 | $50,021 |
| `none` 4.77% (level of `us`) | 0 | 27 (102) | $32,000 | $43,960 | $66,093 | $41,286 | $54,924 | 68.9% | 57.1% | 10.79% | $294,549 | $51,894 |
| `none` 4.0% (cautious) | 0 | 28 (101) | $34,000 | $47,535 | $71,864 | $38,664 | $50,799 | 67.7% | 56.9% | 11.10% | $411,258 | $46,644 |
| `none` 3.5% | 0 | 28 (106) | $35,300 | $50,146 | $76,253 | $37,075 | $48,110 | 67.0% | 55.2% | 11.29% | $506,729 | $43,402 |
| `none` 6.3% (realised mean, hindsight) | 5 | 34 (380) | $27,800 | $37,483 | $57,598 | $46,630 | $62,842 | 71.8% | 61.9% | 9.66% | $147,928 | $63,024 |

Shock and recovery years per start year are 2.59 and 0.77 in every row (they depend on returns,
not on `r`).

**All situations.** Each cell: failed start years / floor-years / lifetime 10th percentile /
first-decade median.

| Variant | 40, hc 0 | 40, hc 1 | 55, hc 0 | 55, hc 1 | 65, hc 0 | 65, hc 1 | 40, hc 0, no SS |
| --- | --- | --- | --- | --- | --- | --- | --- |
| `us` (spec) | 0 / 98 / $42.8k / $54.6k | 11 / 656 / $33.1k / $52.3k | 0 / 5 / $50.8k / $61.0k | 0 / 72 / $44.5k / $59.0k | 0 / 1 / $59.5k / $73.9k | 0 / 15 / $53.7k / $71.4k | 2 / 457 / $37.3k / $50.6k |
| `blended` relative 5y | 0 / 93 / $43.3k / $54.4k | 11 / 645 / $33.2k / $52.3k | 0 / 4 / $50.9k / $60.8k | 0 / 66 / $44.5k / $58.8k | 0 / 1 / $59.5k / $73.5k | 0 / 14 / $53.7k / $71.1k | 1 / 448 / $38.2k / $50.4k |
| `blended` scaled expanding | 0 / 88 / $43.4k / $54.4k | 10 / 633 / $33.3k / $52.2k | 0 / 4 / $50.9k / $60.5k | 0 / 66 / $44.6k / $58.5k | 0 / 1 / $59.6k / $73.5k | 0 / 13 / $53.7k / $71.0k | 1 / 424 / $38.5k / $49.9k |
| `none` 4.5% | 0 / 99 / $45.2k / $53.5k | 8 / 581 / $34.2k / $51.4k | 0 / 4 / $51.7k / $60.5k | 0 / 62 / $45.2k / $58.4k | 0 / 1 / $59.8k / $73.2k | 0 / 14 / $54.3k / $70.9k | 1 / 428 / $40.3k / $49.1k |
| `none` 4.77% | 0 / 102 / $44.0k / $54.9k | 10 / 659 / $33.0k / $52.8k | 0 / 6 / $51.3k / $61.7k | 0 / 76 / $44.8k / $59.5k | 0 / 1 / $59.7k / $74.4k | 0 / 17 / $54.2k / $72.1k | 1 / 489 / $38.7k / $50.8k |
| `none` 4.0% | 0 / 101 / $47.5k / $50.8k | 2 / 397 / $35.7k / $48.9k | 0 / 8 / $52.7k / $58.2k | 0 / 38 / $45.8k / $56.2k | 0 / 0 / $60.2k / $71.0k | 0 / 9 / $54.4k / $68.7k | 0 / 347 / $43.5k / $46.0k |
| `none` 3.5% | 0 / 106 / $50.1k / $48.1k | 1 / 310 / $37.4k / $46.3k | 0 / 12 / $53.8k / $55.9k | 0 / 32 / $46.3k / $54.0k | 0 / 0 / $60.5k / $68.8k | 0 / 5 / $54.5k / $66.6k | 0 / 333 / $47.2k / $42.8k |

Highest floor at age 40 with a 1-point haircut: `us` $26,100, `blended` $26,300 (relative) or $26,500
(scaled expanding), `none` 4.77% $26,700, `none` 4.5% $27,300, `none` 4.0% $28,300.

Where the failures are: at age 40 with a 1-point haircut, `us` fails in 1899, 1901-1903, 1905-1907
and 1909-1912. These are the start years that meet the First World War's ex-US losses and 1929-1932.
None of them began at a high US CAPE, so no valuation signal could have warned of them. `none` 4.0%
fails only 1906 and 1907, because it spends less early.

The full tables (all columns, all situations) are in `research/out/b3/backtest.txt`.

### What the variants show

- **`blended` against `us`:** differences of $300 in the highest floor, about $500 in lifetime 10th
  percentile, one failure fewer in two of the seven situations, and slightly lower first-decade
  spending. This is not a clear improvement, and it holds for every construction and smoothing.
- **The level of `r` decides the bad cases.** Lower constant returns reduce failures and raise the
  highest floor, because the rule then spends less in the first decade and more later. The cost
  shows in first-decade spending: median $50,799 at 4.0% against $54,623 for `us` at age 40.
- **"Lifetime average spending" rewards a low `r` in this data.** The realised mix return (6.3%) was
  well above every assumption, so a low `r` leaves money that is spent later and lifts the lifetime
  average and the end balance. Read it next to first-decade spending, not alone.
- **What the signal does buy:** smoother spending. Against the same average level (4.77%), `us`
  lowers the mean yearly change from 10.8% to 9.2%, the worst cut from 68.9% to 65.3% and the
  90th-percentile cut from 57.1% to 53.3%, and it raises the first-decade 10th percentile by about
  $1,260. After a crash the CAPE is low, so `r` rises and partly offsets the lower balance.

## Results: sensitivity to the constants

Signal `us`, one constant changed at a time. Each cell: failed / floor-years / lifetime p10 /
first-decade median. Highest floor at age 40.

| Variant | Hi floor hc 0 | Hi floor hc 1 | 40, hc 0 | 40, hc 1 | 55, hc 1 | 65, hc 1 | 40, no SS | Today |
| --- | ---: | ---: | --- | --- | --- | --- | --- | ---: |
| Spec: 1.75% + 0.5 EY, clamp 3-7%, half 4.5% | $31,500 | $26,100 | 0 / 98 / $42.8k / $54.6k | 11 / 656 / $33.1k / $52.3k | 0 / 72 / $44.5k / $59.0k | 0 / 15 / $53.7k / $71.4k | 2 / 457 / $37.3k / $50.6k | $46,905 |
| Intercept 1.25% | $32,200 | $26,700 | 0 / 88 / $43.7k / $53.4k | 10 / 603 / $33.5k / $51.3k | 0 / 63 / $44.6k / $57.9k | 0 / 13 / $53.7k / $70.4k | 1 / 385 / $39.1k / $49.1k | $45,261 |
| Intercept 2.25% | $30,900 | $25,600 | 0 / 116 / $41.9k / $55.8k | 12 / 707 / $32.5k / $53.7k | 0 / 85 / $44.4k / $59.9k | 0 / 18 / $53.6k / $72.5k | 3 / 559 / $35.9k / $52.1k | $48,583 |
| Slope 0.4 | $32,400 | $26,900 | 0 / 84 / $44.3k / $53.0k | 10 / 579 / $33.7k / $51.0k | 0 / 60 / $44.7k / $57.5k | 0 / 13 / $53.8k / $70.2k | 1 / 369 / $40.0k / $48.6k | $45,699 |
| Slope 0.6 | $30,700 | $25,400 | 0 / 126 / $41.6k / $55.9k | 13 / 734 / $32.4k / $53.7k | 0 / 89 / $44.3k / $60.1k | 0 / 21 / $53.6k / $72.7k | 4 / 595 / $35.0k / $52.3k | $48,129 |
| Slope 1.0 (1.75% + EY) | $29,500 | $24,500 | 1 / 203 / $40.2k / $59.9k | 21 / 906 / $31.0k / $57.6k | 0 / 131 / $44.0k / $63.2k | 0 / 35 / $53.6k / $75.9k | 18 / 860 / $32.6k / $56.5k | $53,186 |
| No clamp | $31,100 | $25,800 | 0 / 103 / $42.0k / $54.8k | 12 / 683 / $32.4k / $52.6k | 0 / 73 / $44.1k / $59.0k | 0 / 15 / $53.1k / $71.7k | 3 / 496 / $36.4k / $50.6k | $46,905 |
| Clamp 2-8% | $31,400 | $26,000 | 0 / 93 / $42.5k / $54.8k | 12 / 659 / $33.0k / $52.6k | 0 / 71 / $44.3k / $59.0k | 0 / 14 / $53.5k / $71.5k | 2 / 455 / $36.8k / $50.6k | $46,905 |
| Clamp 3.5-6% | $31,700 | $26,300 | 0 / 97 / $43.2k / $54.5k | 11 / 659 / $33.2k / $52.3k | 0 / 72 / $44.7k / $58.6k | 0 / 15 / $53.9k / $71.4k | 2 / 483 / $38.0k / $50.1k | $46,905 |
| Valuation term only (no anchor) | $30,000 | $24,900 | 0 / 135 / $40.5k / $55.6k | 15 / 763 / $31.5k / $53.5k | 0 / 97 / $43.9k / $60.5k | 0 / 21 / $53.0k / $72.5k | 9 / 632 / $34.2k / $51.8k | $43,903 |
| Anchor weight 0.25 | $30,800 | $25,500 | 0 / 115 / $41.6k / $55.1k | 12 / 703 / $32.3k / $53.0k | 0 / 85 / $44.2k / $59.7k | 0 / 16 / $53.3k / $71.9k | 3 / 530 / $35.9k / $51.4k | $45,389 |
| Anchor weight 0.75 | $32,200 | $26,700 | 0 / 91 / $44.0k / $54.1k | 10 / 636 / $33.3k / $52.0k | 0 / 66 / $44.7k / $58.4k | 0 / 14 / $54.0k / $71.1k | 1 / 436 / $39.3k / $49.9k | $48,450 |
| Anchor 4.0% | $32,200 | $26,700 | 0 / 87 / $43.9k / $53.4k | 10 / 597 / $33.6k / $51.2k | 0 / 63 / $44.7k / $57.9k | 0 / 13 / $53.8k / $70.4k | 1 / 389 / $39.3k / $49.1k | $45,261 |
| Anchor 5.0% | $30,800 | $25,600 | 0 / 112 / $41.8k / $55.8k | 13 / 713 / $32.4k / $53.7k | 0 / 87 / $44.3k / $60.1k | 0 / 20 / $53.5k / $72.5k | 4 / 563 / $35.8k / $52.2k | $48,583 |
| Anchor only (= `none` 4.5%) | $32,700 | $27,300 | 0 / 99 / $45.2k / $53.5k | 8 / 581 / $34.2k / $51.4k | 0 / 62 / $45.2k / $58.4k | 0 / 14 / $54.3k / $70.9k | 1 / 428 / $40.3k / $49.1k | $50,021 |

The 55 and 65 situations at haircut 0 barely move: 0 failures and 0-12 floor-years in every row.

- **Moderately sensitive, mostly through the level.** Every change that lowers the average `r`
  (lower intercept, lower slope, lower anchor) improves the bad cases and lowers first-decade
  spending; every change that raises it does the reverse. The swing in today's figure ($45,261 to
  $48,583 for the ±0.5-point changes) is larger than the swing in the backtest's bad cases.
- **The clamp barely matters.** Under `us` the 3% floor binds in two Januaries (1999, 2000) and the
  7% ceiling in 16 (1918-1924, 1932-1933, 1975, 1978-1983). Removing it costs $400 of highest floor
  and makes the 1921 and 1982 estimates very high. It is harmless and guards against absurd inputs
  (a reader typing CAPE 5), so keep it.
- **The anchor is the part that protects.** Dropping it (valuation term only) gives the worst
  results among the plausible variants: 15 failures at a 1-point haircut and 9 without Social
  Security. The valuation term alone swings `r` too much (from 3% to 7%). Halving its weight is what
  makes it usable.
- **Slope 1.0 is clearly worse** (21 failures at a 1-point haircut, 18 without Social Security).
- The spec's constants are a middle choice, not the best on bad-case measures. Nothing here argues
  for changing them; a change would mostly be a change of level, which is a judgement about how
  cautious the default should be rather than something this backtest can settle.

## How well the signal predicted returns

For each January from 1881, the signal known then against the annualised real return of the next 10
or 20 years. Fee 0. The windows overlap, so 131 ten-year windows hold about 13 independent decades,
and 121 twenty-year windows about 6 independent periods. "t (NW)" is a Newey-West t-statistic, which
allows for the overlap. "Real-time R²" re-fits the line each year using only windows already
complete and compares it with the average of those windows (Goyal-Welch). Positive means the signal
beat the historical average in real time. The full table is in `research/out/b3/forecast.txt`.

**10 years (start years 1881-2011)**

| Target | Signal | corr | R² | t (NW) | R² 1881-1939 | R² 1940+ | Real-time R² | Mean estimate | Mean realised | RMSE |
| --- | --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| US | 1/CAPE | 0.54 | 0.29 | 6.2 | 0.38 | 0.36 | −0.12 | | 6.58% | |
| US | rule's rStock from US CAPE | 0.52 | 0.27 | 5.4 | 0.20 | 0.38 | +0.06 | 4.82% | 6.58% | 5.19% |
| Ex-US | US 1/CAPE (what `us` assumes) | 0.31 | 0.10 | 2.1 | 0.04 | 0.29 | −0.42 | | 5.15% | |
| Ex-US | ex-US dividend yield (5y) | −0.05 | 0.00 | −0.3 | 0.20 | 0.00 | −0.66 | | 5.15% | |
| Ex-US | proxy earnings yield, relative | 0.14 | 0.02 | 0.9 | 0.04 | 0.03 | −0.34 | | 5.15% | |
| Ex-US | proxy, scaled expanding k | 0.05 | 0.00 | 0.3 | 0.08 | 0.00 | −1.42 | | 5.15% | |
| 60/40 | rStock, `us` | 0.51 | 0.26 | 5.2 | 0.12 | 0.45 | −0.04 | 4.82% | 6.32% | 4.81% |
| 60/40 | rStock, `blended` relative | 0.43 | 0.18 | 5.7 | 0.14 | 0.28 | −0.16 | 4.75% | 6.32% | 4.89% |
| 60/40 | rStock, `blended` scaled expanding | 0.45 | 0.20 | 5.4 | 0.19 | 0.33 | −0.35 | 4.71% | 6.32% | 4.91% |
| 60/40 | `none` 4.5% | | | | | | | 4.50% | 6.32% | 5.16% |
| 60/40 | `none` 4.77% | | | | | | | 4.77% | 6.32% | 5.07% |

**20 years (start years 1881-2001)**

| Target | Signal | corr | R² | t (NW) | R² 1881-1939 | R² 1940+ | Real-time R² | Mean estimate | Mean realised | RMSE |
| --- | --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| US | 1/CAPE | 0.62 | 0.39 | 2.8 | 0.33 | 0.64 | −1.37 | | 6.50% | |
| US | rule's rStock from US CAPE | 0.73 | 0.53 | 4.6 | 0.40 | 0.66 | +0.08 | 4.87% | 6.50% | 3.12% |
| Ex-US | US 1/CAPE | 0.46 | 0.21 | 3.6 | 0.31 | 0.48 | −1.16 | | 5.02% | |
| Ex-US | ex-US dividend yield (5y) | −0.08 | 0.01 | −0.4 | 0.22 | 0.11 | −2.59 | | 5.02% | |
| Ex-US | proxy earnings yield, relative | 0.34 | 0.12 | 2.4 | 0.18 | 0.29 | −0.01 | | 5.02% | |
| 60/40 | rStock, `us` | 0.72 | 0.52 | 5.7 | 0.42 | 0.75 | +0.16 | 4.87% | 6.26% | 2.88% |
| 60/40 | rStock, `blended` relative | 0.65 | 0.42 | 5.6 | 0.38 | 0.62 | +0.14 | 4.79% | 6.26% | 2.97% |
| 60/40 | `none` 4.5% | | | | | | | 4.50% | 6.26% | 3.38% |
| 60/40 | `none` 4.77% | | | | | | | 4.77% | 6.26% | 3.25% |

What this means:

- **US:** with hindsight, CAPE explained about 27-29% of the variation in 10-year US returns and
  about 40-53% of 20-year returns. That is in line with Siegel's published 0.35. The relationship
  held in both halves of the record. In real time it barely beat the historical average: −0.12 to
  +0.06 at 10 years. The clamped rule estimate does better than raw 1/CAPE because the clamp cuts
  off the 1920s and 1980s extremes. The clamp's limits have no recorded source, so treat that edge
  as hindsight.
- **Ex-US:** nothing JST allows predicts ex-US returns well. Dividend yields alone predicted nothing.
  The US CAPE predicted ex-US returns better than the ex-US proxy did (R² 0.10 against 0.02 at 10
  years, 0.21 against 0.12 at 20 years), probably because world markets fell and recovered together.
  So the `us` signal's simplification costs less than it seems in this data.
- **The mix:** `blended` predicts worse than `us` at both horizons. This, with the backtest, is why
  `blended` is not adopted.
- **Size of the errors:** even at its best, the estimate missed the next 10 years' return by about 5
  points a year (RMSE 4.8%, against 5.1% for a constant). Over 20 years the miss was about 3 points
  (2.9% against 3.3%). The signal narrows the error a little; it does not make the estimate a
  forecast.
- **Bias:** the estimate averaged 4.8% against a realised 6.3% for the mix (−1.5 points at both
  horizons). In the past that made the rule cautious early. This history is a survivors' sample
  (`data-construction.md`), so the gap should not be read as money left on the table.

So the page may say the estimate "leans with valuations" and "has explained part of the differences
in past 10- and 20-year US returns". It may not call it a forecast, cite an R² without "with
hindsight", or imply the ex-US half rests on tested evidence.

## Look-ahead

**Yes, there is look-ahead, and the page should say so.**

- **0.0175 and 0.5:** Early Retirement Now fitted these as a sustainable *withdrawal* rate on US
  data from 1871 (`reference-figures.md` section 5). The backtest's US half (60% of the mix) is the
  same history, so the formula is partly in-sample for it. The ex-US half and the way the rule uses
  the formula (inside an annuity, averaged with 4.5%) were not part of that fit.
- **4.5% anchor:** close to the 1881-2020 mean of the estimate itself (4.77%), which suggests it was
  chosen knowing roughly where history sits. No source is recorded.
- **Clamp 3%-7%:** no source is recorded. It binds in 18 of 140 Januaries, and in the forecast test
  it is what lets the rule's estimate beat raw 1/CAPE in real time. That advantage should be treated
  as hindsight.
- **Proxy constructions:** the main ("relative") and the expanding-k ones use no future data. The
  full-sample-k one does, and it is shown only for comparison. The smoothing window was fixed before
  any results were looked at.
- **Smaller timing points:** Shiller's January CAPE uses earnings that were not all published by
  that January (a reporting lag of a few months). JST's year-end dividends have a similar lag. Both
  flatter the signal slightly.

How much it matters: the constants were not optimised for this backtest. The spec's values are
mid-range, and lower values would have scored better on its bad cases. So the look-ahead mainly
inflates the *predictive* claims (in-sample R²), not the pass/fail results. The real-time test is
the honest number for the page: no better than the average over 10 years, slightly better over 20.

## Limits of the evidence

- 81 to 106 overlapping windows hold only a handful of independent histories: about 13 independent
  decades and 6 twenty-year periods.
- The ex-US proxy rests on an assumption that cannot be checked in this data (ex-US payout ratios
  equal to US ones in the same year). Dividend yields were distorted by wars, closures and
  hyperinflation (Germany 1922-1924 and 1945-1950, Spain 1937-1939, Portugal 1975-1976 and 2016-2020
  near zero). No historical ex-US CAPE before 1999 exists to check it against.
- Ex-US returns are a survivors' series, GDP-weighted, calendar-year; US returns run January to
  January (`data-construction.md`).
- The failing start years (1899-1912) come from ex-US war losses that no valuation reading
  anticipated. A signal cannot fix that, so the backtest can say little either way about the
  signal's value in a crash that valuations *did* foreshadow (1929, 2000). The 2000 start years have
  only partial windows.
- The comparison holds the rule's other parts at their provisional defaults (`cliff` shock rule,
  100% stocks). B1 and B2 may change them; the B3 conclusion (signal changes little, level matters)
  is unlikely to flip, but the exact numbers would move.
