# Claims check: the build plan's backtest figures

Written 2026-12-31. Part A item 3 of `docs/research/2026-12-31-research-brief.md`. The plan's figures
came from scripts we no longer have. Here they are rerun on the rebuilt data (`src/data/returns.json`,
`docs/research/data-construction.md`) with the reference implementation (`research/rule.py`).

Reproduce: `research/.venv/bin/python -I research/claims_check.py` (output in
`research/out/claims-check.txt` and `.json`).

**Set-up (the brief's):** fee 0, haircut 0, age 40, plan to 100 (60 years), $1,000,000, 60% US and
40% ex-US stocks, 100% stocks, floor $30,000 (3%), base growth 4% up to two-thirds of the total, tilt
1.00, shock rule `cliff`. Social Security $1,800 a month from 67 counted at 80% ($17,280 a year), and
again without it. Today's CAPE inputs 39.8 (US) and 21.5 (ex-US). In the backtest the US CAPE of each
January stands in for both. There are 81 sixty-year start years, 1881 to 1961.

## Verdicts

| Plan claim | Verdict | What we found (fee 0) |
| --- | --- | --- |
| The 60/40 stock series returned 6.7% real, 1880-2020 | **Not reproduced by the shipped series; reproduced by equal weighting** | 6.47% geometric (GDP-weighted, shipped). Equal-weighted: 6.83% (1880-2020), 6.70% (1881-2020) |
| A 3% floor never fails in the 81 start years | **Reproduced with Social Security; not without it** | With SS: no failures. Without SS: fails in the 1906 start year (spending reaches $0 at age 89) |
| 3% is the highest floor that never fails | **Not reproduced** | With SS: $31,900 (3.19%). Without SS: $28,700 (2.87%) |
| Fixed 4% fails in 6 start years | **Not reproduced** | Fails in 13: 1899, 1902, 1905, 1906, 1907, 1909, 1910, 1911, 1912, 1913, 1914, 1916, 1929 |
| Tilt 100%, 105% and 110% all pass at a 3% floor | **Not reproduced** | With SS: 100% and 105% pass; 110% fails in 3 (1899, 1906, 1907). Without SS: 100% fails in 1 (1906), 105% in 4, 110% in 16 |
| The shock rule produces one-year cuts of up to 65% | **Reproduced** | 65.9%: 1921 start, in 1931 at age 50, $130,048 to $44,407. 20 cuts of 50% or more, all in 1931 and 1938 |
| Historical median 6.7% real (the "rosier than 4.0%" line) | **Not reproduced** | Median 60-year annualised real return of the 60/40 mix across the 81 start years: 6.38% (range 4.34% to 8.33%) |
| Default first-year spending $42,273 / $47,109 | **Arithmetic reproduced; inputs differ slightly** | With CAPE 39.8 and 21.5 exactly: $42,249.84 and $47,089.04 (PV of SS $114,537.72). The plan's figures come out at r = 3.97004% instead of 3.96700% |

## Detail

### 1. Mean returns

Geometric (annualised) and arithmetic means of yearly real returns, 60/40 rebalanced yearly.

| Series | 1880-2020 geometric | arithmetic | 1881-2020 geometric | arithmetic |
| --- | --- | --- | --- | --- |
| US | 6.76% | 8.34% | 6.59% | 8.16% |
| Ex-US, GDP-weighted (shipped) | 5.19% | 6.59% | 5.12% | 6.52% |
| Ex-US, equal-weighted | 6.12% | 7.44% | 6.06% | 7.39% |
| 60/40, GDP-weighted (shipped) | **6.47%** | 7.64% | 6.33% | 7.50% |
| 60/40, equal-weighted | 6.83% | 7.98% | **6.70%** | 7.85% |

The plan's 6.7% is a geometric mean. Equal weighting over 1881-2020 matches it exactly, so that is
probably what the old scripts did (or they used JST's exchange rates as recorded: 6.78% for
1880-2020). The shipped GDP-weighted series is 0.23 points lower over 1880-2020 and 0.37 points lower
over 1881-2020. Why GDP weighting is kept: `data-construction.md`.

### 2. The 3% floor and the highest floor

| | SS on, nominal basis | SS on, real basis | SS off, nominal | SS off, real |
| --- | --- | --- | --- | --- |
| First-year target today | $47,089 | $47,089 | $42,250 | $42,250 |
| $30,000 floor: start years failing | none | none | 1906 | 1906 |
| Start years touching the floor (floor-years) | 23 (83) | 24 (77) | 41 (420) | 41 (415) |
| Highest floor never failing | $31,900 | $31,900 | $28,700 | $28,700 |

- The highest floors were found by bisection and confirmed by trying every $100 from $20,000 up to
  the first-year target. Failures only grow as the floor rises; the first start year to fail is 1906
  in all four set-ups.
- Without Social Security, the 1906 start (60/40 mix through the 1910s and 1929-1932) spends its last
  dollar at age 89. With Social Security counted at 80% the plan holds the floor throughout.
- **Nominal or real basis for the shock test: it does not change any pass/fail result here.** The real
  basis triggers more shock and recovery years (3.73 and 1.48 per start year against 2.59 and 0.77),
  because inflation no longer hides real losses (1917-1920, 1946, 1973-1974). It slightly lowers
  floor-years with SS and moves the largest cut to 64.6% (1933 start, 1938).

### 3. Fixed 4%

$40,000 a year, constant in real terms, through the section 11 harness. Social Security does not change
the withdrawal, so the count is the same with and without it.

- Fee 0: **13 of 81** start years run out: 1899, 1902, 1905, 1906, 1907, 1909, 1910, 1911, 1912, 1913,
  1914, 1916, 1929. Fee 0.10%: the same 13.
- The plan's 6 is not matched by any construction tried (fee 0, SS on):

  | Data | Fixed 4% failures |
  | --- | --- |
  | Shipped (GDP-weighted ex-US) | 13 |
  | GDP-weighted, JST exchange rates as recorded | 7 (1906, 1907, 1909-1913) |
  | Equal-weighted ex-US | 4 (1906, 1907, 1911, 1912) |
  | US stocks only | 4 (1906, 1907, 1929, 1930) |

- The other comparison rules (revised definitions of 2026-12-31: Guyton-Klinger without an inflation
  cap, VPW to age 100 with a 10% cap) fail in no start year. Lowest spending, fee 0, with SS: Vanguard
  $25,996, Guyton-Klinger $17,238, VPW $15,446.

### 4. Tilt at a 3% floor

| Tilt | SS on: failed | floor-years | first-decade median | SS off: failed |
| --- | --- | --- | --- | --- |
| 1.00 | none | 83 | $55,322 | 1906 |
| 1.05 | none | 110 | $57,336 | 1899, 1902, 1906, 1907 |
| 1.10 | 1899, 1906, 1907 | 241 | $59,388 | 16 start years (1892-1912) |

Tilt 1.10 costs more than it gives. With SS it adds about $4,000 a year to median first-decade
spending and fails three start years.

### 5. Largest one-year cut

- SS on, nominal basis: **65.9%**, start 1921, in 1931 at age 50: from $130,048 (a large bonus after the
  1920s boom) to the $44,407 base. There are 20 cuts of 50% or more, all in 1931 and 1938, the years
  after the 1930-31 and 1937 crashes, and all from rich start years in the 1920s and 1930s. The plan's
  "up to 65%" is reproduced.
- Real basis: 64.6% (1933 start, 1938). 16 cuts of 50% or more, in 1932, 1938 and 1975.
- Without SS the worst cut is 100%: the 1906 start runs out at 89.

### 6. Median lifetime return

The median, across the 81 start years, of each window's 60-year annualised real return on the 60/40
mix is **6.38%** (fee 0; range 4.34% to 8.33%). With the 0.10% fee: 6.28%. The plan's "historical
median (6.7% real)" is the whole-period mean of the old series, not a median of windows. On the
shipped data both figures are below 6.7%.

## With the default fee of 0.10%

The fee comes off `r` and off every year's return (spec section 3 and 9).

| | SS on | SS off |
| --- | --- | --- |
| First-year target today | $46,425.69 | $41,489.02 |
| $30,000 floor: failing start years | none | 1906, 1907 |
| Touching the floor (floor-years) | 25 (98) | 43 (457) |
| Highest floor never failing | $31,500 | $28,300 |
| Portfolio needed for a $30,000 floor | $945,000 | not run |
| Tilt 1.05 | fails 1906 | fails 5 |
| Tilt 1.10 | fails 4 | fails 19 |
| Largest one-year cut | 65.3% (1921 start, 1931) | 100% (1906 start runs out at 87) |
| Median 60-year real return | 6.28% | 6.28% |
| Lifetime spending, 10th percentile / median | $42,765 / $66,166 | $37,287 / $61,345 |
| Fixed 4% failures | 13 | 13 |

## What this means for the site

- With the default Social Security, a $30,000 floor on $1,000,000 never failed in the past, with or
  without the fee. The margin is thin: $31,500 with the fee. Without Social Security it would have
  failed (1906, and also 1907 with the fee). The page must not say "3% never failed" without the
  Social Security condition.
- Tilt 1.05 is borderline (it fails in 1906 once the fee is on), and 1.10 fails. "100/105/110% all
  passed" cannot be printed.
- The fixed 4% rule failed far more often on this data (13 of 81) than the plan said (6). The
  comparison will look more favourable to the combined rule than the plan's wording suggests, so the
  page must give the actual number.
- The 65% cut is real and comes from rich start years in 1931 and 1938. It must be shown.

## Limits

81 overlapping sixty-year windows contain only two or three independent histories. The ex-US series
keeps only markets that survived. The plan's old scripts are gone, so the differences cannot be
traced line by line; the sensitivity table shows that the ex-US construction alone moves the fixed-4%
count from 4 to 13 and the highest floor from $31,900 to $36,300.

## After the rule was frozen

Added 2026-12-31, when rule version 1.0.0 was frozen (`docs/spec/rule-v1.md`, `CHANGELOG.md`). The
default case under the frozen defaults: shock rule off, fee 0.10%, haircut 0, the brief's set-up
otherwise ($1,000,000, age 40 to 100, 100% stocks 60/40 US/ex-US, $30,000 floor, tilt 100%, CAPE
39.8 / 21.5 for today's figure). The two right-hand columns switch the shock rule on in its
default form, `graduated` on the nominal basis, for comparison. Computed by the last block of
`research/claims_check.py` (`research/out/claims-check.txt`, key `frozen` in the JSON).

| | Shock off, SS on | Shock off, SS off | Graduated, SS on | Graduated, SS off |
| --- | --- | --- | --- | --- |
| First-year target today | $46,426 | $41,489 | $46,426 | $41,489 |
| $30,000 floor: failing start years | none | 1906, 1907 | none | 1906, 1907 |
| Touching the floor (floor-years) | 23 (84) | 42 (462) | 24 (84) | 42 (445) |
| Highest floor never failing | $31,500 | $28,300 | $31,600 | $28,400 |
| Largest one-year cut | 39.0% (1951 start, 2009) | 100% (1906 start runs out in 1953, at 87) | 48.9% (1921 start, 1938) | 100% (1906 start runs out in 1954, at 88) |
| Largest cut in a year the portfolio still paid | 39.0% (1951 start, 2009) | 43.4% (1951 start, 2009) | 48.9% (1921 start, 1938) | 48.8% (1921 start, 1938) |
| Lifetime spending, 10th percentile / median | $42,265 / $65,986 | $37,103 / $61,063 | $42,796 / $66,316 | $37,229 / $61,218 |

- With Social Security the default plan never failed in the 81 start years, and the highest floor
  that never failed is $31,500, the same as under the old `cliff` default. Without Social Security
  it fails in the 1906 and 1907 start years. The "never failed" claim on the page keeps the
  Social Security condition and the 81-overlapping-windows caveat.
- The largest one-year cut in the default is now 39.0% (1951 start, 2009), not 65.3% (1921 start, 1931),
  which was the `cliff` shock rule's. It comes from amortising a balance that has just fallen, and
  the page shows it whatever the shock setting.
- The verdict table above is unchanged: it describes the build plan's set-up (shock rule `cliff`),
  which `research/claims_check.py` still runs through `harness.make_brief_plan`.

## Rule 1.1.0: the limit on cuts

Added 2026-12-31, when rule version 1.1.0 switched on a limit on year-to-year cuts of 25% with no cap
on rises (`docs/spec/rule-v1.md` section 6, decision D38, research B5). Same set-up as the table
above; computed by `frozen_block(data, "1.1.0")` in `research/claims_check.py` (key `v110` in the
JSON). The table above stays as the rule 1.0.0 record (`harness.make_plan_100`).

| | Shock off, SS on | Shock off, SS off | Graduated, SS on | Graduated, SS off |
| --- | --- | --- | --- | --- |
| First-year target today | $46,426 | $41,489 | $46,426 | $41,489 |
| $30,000 floor: failing start years | none | 1906, 1907 | none | 1906, 1907 |
| Touching the floor (floor-years) | 23 (84) | 41 (458) | 24 (84) | 40 (436) |
| Highest floor never failing | $31,500 | $28,300 | $31,600 | $28,400 |
| Largest one-year cut | 25.0% (first in the 1881 start, 1932) | 100% (1906 start runs out in 1953, at 87) | 48.9% (1921 start, 1938) | 100% (1906 start runs out in 1954, at 88) |
| Largest cut in a year the portfolio still paid | 25.0% (1881 start, 1932) | 25.0% (1881 start, 1932) | 48.9% (1921 start, 1938) | 48.8% (1921 start, 1938) |
| Lifetime spending, 10th percentile / median | $42,265 / $65,986 | $37,103 / $61,030 | $42,796 / $66,316 | $37,229 / $61,219 |

- The failing start years and the highest floor are unchanged in every column, as B5 found. The
  largest one-year cut with the shock rule off falls from 39.0% to 25.0%; many years tie at exactly
  25%, and the earliest (the 1881 start, in 1932) is reported (spec section 12).
- With the shock rule on, the largest cut stays 48.9%: the shock rule acts after the limit (spec
  section 8, question 24).
- The first-year target does not change, because the limit needs last year's spending.
