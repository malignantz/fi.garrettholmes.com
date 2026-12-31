# B1: the shock rule

Written 2026-12-31. Part B, section B1 of `docs/research/2026-12-31-research-brief.md`. The question:
should the default plan drop to the base (or part of the bonus) after a bad market year, and if so,
in which form?

## Recommendation

**Ship with the shock rule off by default.** If the site keeps it as an option, offer `graduated` on
the nominal basis, not the plan's `cliff`, and drop `cliff-drawdown`.

What the rule buys over `off` is small. It never adds a failing start year. It saves one to three
start years in 7 of the 36 situations, all of them with a haircut of 1 or 2 points. It raises the
highest floor that never failed by $100 to $600, and lifetime spending at the 10th percentile by
about 0.4%. What it costs is the thing the reader feels: the largest one-year cut in spending rises
from 39% to 65% (`cliff`) or 49% (`graduated`) in the default plan, and from 40% to 74% / 61% for a
65-year-old.

Four numbers carry the case (default plan: age 40, Social Security on, haircut 0, fee 0.10%):

| | `off` | `cliff` (plan) | `graduated` |
| --- | --- | --- | --- |
| Highest floor that never failed | $31,500 | $31,500 | $31,600 |
| Lifetime spending, 10th percentile, discounted at 4% | $44,169 | $44,229 (+0.14%) | $44,229 (+0.14%) |
| Largest one-year cut in spending | 39.0% | 65.3% | 48.9% |
| 90th percentile of each start year's worst cut | 36.2% | 53.3% | 41.2% |

**The evidence against this recommendation.** Read literally, the decision rule fixed in the brief
picks `graduated` (nominal basis), not `off`. That rule says the shock rule earns its place if it
improves the bad-case measures, and `graduated` does. Across the 36 situations it never does worse
than `off` on failures. It does better on floor-years in 31, on 10th-percentile lifetime spending in
27, and on the highest floor in 35. The brief set no minimum size for an improvement. I depart from
the literal rule because the improvements are about the size of a $100-$300 change in the floor
and rest on five crash years. A 4% discount removes most of them. And the cost lands in the one
measure the page will show most plainly. If the lead prefers to apply the rule exactly as written,
the answer is `graduated`/nominal, and `cliff` should go in either case.

## What was run

- **Variants.** `off`; `cliff`, `graduated`, `half` and `cliff-drawdown`, each on the nominal and
  the real basis; and 28 parameter variations: bunker 0.15, 0.25 or 0.30; deep 0.40; no recovery
  year; a recovery share of 0; graduated starting at 5% or 20%, or ending at 40%; half shares of 0.25
  or 0.75; drawdown gates of 10% or 30%. Definitions are in `research/rule.py` `shock_status` and in
  `docs/research/spec-questions.md` item 5.
- **Situations.** Ages 40, 55 and 65, each planning to 100 (60, 45 and 35 years; 81, 96 and 106
  start years). Social Security on ($1,800 a month at 67, 80% counted) and off. Haircut 0, 1 and 2
  points. Fee 0.10%. $1,000,000, a $30,000 floor, 60/40 US/ex-US, 100% stocks. Ex-US stocks either
  GDP-weighted (the shipped `src/data/returns.json`) or equal-weighted (`exUsEqual` from
  `research/out/series.csv`, rounded to 6 places and written to
  `research/out/b1/returns-exus-equal.json`; the shipped file is not touched). That makes
  3 × 2 × 3 × 2 = 36 situations and 37 variants, 1,332 runs in all. The highest-floor search was run
  for the 9 core variants everywhere and for every variant on the GDP-weighted data.
- **Measures.** The brief's common measures. Added, for what the reader lives through: the share of
  years spent in a shock; the share of start years with at least one; cuts of 20% or more and 30% or
  more per start year; the worst cut in a year the floor was still paid; lifetime spending against
  `off`, start year by start year; and lifetime spending discounted at 4% real, expressed as a level
  yearly amount. The discounted measure matters because withheld bonus stays invested and earns a
  return. Any rule that spends later therefore shows a higher undiscounted total, whether or not it
  protects anyone.

**Sanity check first.** `b1_sanity.py` reproduces every figure in `claims-check.md` for the default
case. At fee 0 with SS: no failures, 23 start years touch the floor (83 floor-years), highest floor
$31,900, worst cut 65.9% (1921). On the real basis: 24 (77), 64.6% (1933), and 3.73/1.48 shock and
recovery years per start year. At fee 0.10%: 25 (98), $31,500, 65.3%, and lifetime $42,765 /
$66,166. Without SS: failures in 1906 and 1907. Equal-weighted: $36,300. The variant numbers below
come from the same code path.

## How the rule works, and why it buys so little

The rule acts only after a portfolio year of −20% or worse (nominal). On the GDP-weighted data,
from 1881 to 2020, that happened in **five calendar years: 1920, 1930, 1931, 1937 and 2008**. Falls
of 30% or more, which trigger a recovery year, happened only in 1931 and 2008. On the real basis,
1917, 1946 and 1974 join the list (seven years), because inflation no longer hides those losses. The
equal-weighted data trigger in exactly the same years, which is why its shock counts match.

When the rule acts it withholds the bonus. The money stays in the portfolio, and the next year's
target, worked out from a larger balance, pays it back over the remaining horizon. So the rule is a
bet that the years just after a crash pay well. In this sample they did, though not in the first
year. The mix's real return in the shock year itself averaged 5.8%, against 7.5% for all years. The
1931 shock year lost a further 30%. The pay-off came later: 1933 (+53%) and 2009 (+26%). Five events
in 140 years carry the whole effect.

The floor itself is protected mainly by the base, not by the shock rule. The base never falls unless
the total drops below it. A shock year cuts the bonus, the part above the base. A plan close to its
floor, which is the plan at risk of failing, has little bonus left to cut. That is why failures
hardly move.

Worked example (default plan, 1921 start, actual spending):

| Year | Mix real return | `off` | `cliff` | `graduated` | `half` |
| --- | --- | --- | --- | --- | --- |
| 1930 | −15.5% | $128,099 | $128,099 | $125,466 (shock) | $128,099 |
| 1931 | −30.2% | $110,895 | **$44,407** (shock) | $72,950 (shock) | $77,651 (shock) |
| 1932 | +7.3% | $87,640 | $46,184 (shock) | $46,184 (shock) | $46,184 (shock) |
| 1933 | +53.0% | $88,912 | $71,188 (recovery) | $70,620 (recovery) | $70,470 (recovery) |
| 1934 | +3.8% | $115,272 | $124,282 | $122,742 | $122,336 |
| 1938 | +9.6% | $126,324 | **$58,437** (shock) | $84,390 (shock) | $96,272 (shock) |
| 1939 | +3.5% | $127,753 | $142,222 | $138,931 | $137,777 |

Over the whole 60 years the 1921 start spends 7.7% more under `cliff` than under `off`, and it ends
with $671,000 against $593,000. That is the in-sample rebound paying for the cut. A reader living
through it goes from $128,000 to $44,000 in one January.

## Results

### Default plan (age 40, SS on, haircut 0, fee 0.10%, GDP-weighted)

| Variant | Fail | Touch (floor-years) | Highest floor | Life p10 | Life median | Disc. 4% p10 | First decade p10 / median | Worst cut | p90 cut | Mean \|change\| | Shock / rec. per start | Median end |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `off` | 0 | 23 (84) | $31,500 | $42,265 | $65,986 | $44,169 | $42,572 / $54,769 | 39.0% | 36.2% | 7.91% | 0 / 0 | $281,762 |
| `cliff` nominal | 0 | 25 (98) | $31,500 | $42,765 | $66,166 | $44,229 | $42,546 / $54,623 | 65.3% | 53.3% | 9.23% | 2.59 / 0.77 | $286,199 |
| `cliff` real | 0 | 27 (99) | $31,500 | $42,817 | $66,182 | $44,228 | $41,764 / $54,623 | 64.0% | 53.3% | 9.54% | 3.73 / 1.48 | $288,797 |
| `graduated` nominal | 0 | 24 (84) | $31,600 | $42,796 | $66,316 | $44,229 | $42,572 / $54,492 | 48.9% | 41.2% | 9.08% | 5.44 / 0.77 | $293,097 |
| `graduated` real | 0 | 26 (91) | $31,600 | $42,778 | $66,218 | $44,234 | $41,960 / $54,618 | 50.2% | 45.0% | 9.25% | 7.32 / 1.48 | $296,286 |
| `half` nominal | 0 | 25 (85) | $31,500 | $42,595 | $66,086 | $44,219 | $42,572 / $54,752 | 41.5% | 38.6% | 8.68% | 2.59 / 0.77 | $286,199 |
| `half` real | 0 | 26 (92) | $31,500 | $42,619 | $66,055 | $44,225 | $42,077 / $54,752 | 58.4% | 45.7% | 8.82% | 3.73 / 1.48 | $287,498 |
| `cliff-drawdown` nominal | 0 | 25 (97) | $31,500 | $42,765 | $66,166 | $44,229 | $42,572 / $54,623 | 65.3% | 53.3% | 9.23% | 2.58 / 0.77 | $286,199 |
| `cliff-drawdown` real | 0 | 27 (99) | $31,500 | $42,817 | $66,182 | $44,228 | $41,764 / $54,623 | 64.0% | 53.3% | 9.54% | 3.73 / 1.48 | $288,797 |

Lowest yearly spending is $30,000 (the floor) for every variant. Under `off` the worst cut is 39.0%,
in 2009 for the 1951 start. Without any shock rule the amortisation alone already cuts hard after a
crash.

### What the reader lives through (default plan)

| Variant | Years in a shock | Start years with a shock | Cuts ≥20% per start | Cuts ≥30% per start | Average cut in a shock year | Lifetime spending vs `off` (mean / worst start) | Discounted 4% vs `off` (mean / worst) | Median end balance vs `off` |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `off` | 0% | 0% | 1.99 | 0.21 | | | | |
| `cliff` nominal | 4.3% | 85% | 3.05 | 1.41 | 25% | +1.48% / −0.14% | +0.55% / −0.08% | +$13,779 |
| `cliff` real | 6.2% | 100% | 3.35 | 1.96 | 30% | +1.76% / 0.00% | +0.73% / −0.02% | +$17,760 |
| `graduated` nominal | 9.1% | 100% | 3.21 | 1.20 | 22% | +1.39% / +0.11% | +0.52% / −0.03% | +$14,216 |
| `graduated` real | 12.2% | 100% | 3.21 | 1.62 | 21% | +1.73% / +0.01% | +0.69% / −0.03% | +$18,977 |
| `half` nominal | 4.3% | 85% | 2.96 | 0.77 | 23% | +0.98% / −0.04% | +0.39% / −0.04% | +$7,792 |
| `half` real | 6.2% | 100% | 3.09 | 1.43 | 27% | +1.32% / +0.01% | +0.58% / 0.00% | +$11,607 |

- **How often.** A 60-year plan spends about one year in 23 in a shock under `cliff` (2.6 shock
  years), and 85% of start years see at least one. `graduated` acts more often (5.4 years per start,
  every start year), but each cut is smaller.
- **Lifetime spending given up: none on average, and little in any start year.** Across all 36
  situations, no variant costs any start year more than 0.7% of lifetime spending, discounted or not.
  The worst case is `cliff`, at age 65; `graduated` costs at most 0.5%. The rule moves spending from the years
  after a crash to later years. It does not lose spending, but it does not add any to speak of once
  the deferral is discounted.
- **Cuts of 30% or more** go from 0.21 per start year (`off`) to 1.41 (`cliff`), 1.20 (`graduated`)
  or 0.77 (`half`).

### Across all 36 situations: scorecard against `off`

Each cell gives the number of situations where the variant does better / the same / worse than
`off`. Lifetime p10 counts as "the same" within ±0.1%.

GDP-weighted data (18 situations):

| Variant | Failures | Floor-years | Lowest spending | Lifetime p10 | Highest floor | Discounted p10 | Worst cut |
| --- | --- | --- | --- | --- | --- | --- | --- |
| `cliff` nominal | 2/16/0 | 10/2/6 | 0/18/0 | 8/8/2 | 11/7/0 | 4/12/2 | 0/9/9 |
| `cliff` real | 1/17/0 | 11/2/5 | 0/18/0 | 10/8/0 | 11/7/0 | 6/12/0 | 0/9/9 |
| `graduated` nominal | 2/16/0 | 16/2/0 | 1/17/0 | 13/5/0 | 18/0/0 | 4/10/4 | 0/9/9 |
| `graduated` real | 2/16/0 | 16/1/1 | 1/17/0 | 14/4/0 | 17/1/0 | 5/11/2 | 0/9/9 |
| `half` nominal | 0/18/0 | 16/1/1 | 0/18/0 | 8/9/1 | 10/8/0 | 4/14/0 | 0/9/9 |
| `half` real | 1/17/0 | 14/1/3 | 0/18/0 | 9/9/0 | 11/7/0 | 5/13/0 | 0/9/9 |

Equal-weighted data (18 situations):

| Variant | Failures | Floor-years | Lowest spending | Lifetime p10 | Highest floor | Discounted p10 | Worst cut |
| --- | --- | --- | --- | --- | --- | --- | --- |
| `cliff` nominal | 5/13/0 | 11/3/4 | 1/16/1 | 8/9/1 | 13/5/0 | 8/6/4 | 0/6/12 |
| `cliff` real | 5/13/0 | 11/4/3 | 1/16/1 | 9/8/1 | 11/7/0 | 9/8/1 | 0/6/12 |
| `graduated` nominal | 5/13/0 | 15/2/1 | 1/16/1 | 14/4/0 | 17/1/0 | 7/8/3 | 0/6/12 |
| `graduated` real | 5/13/0 | 16/2/0 | 1/16/1 | 15/3/0 | 17/1/0 | 9/8/1 | 0/6/12 |
| `half` nominal | 4/14/0 | 14/3/1 | 1/16/1 | 8/10/0 | 11/7/0 | 7/10/1 | 1/8/9 |
| `half` real | 4/14/0 | 15/3/0 | 1/17/0 | 8/10/0 | 9/9/0 | 6/12/0 | 0/8/10 |

(`cliff-drawdown` matches `cliff` on the same basis in every cell except one: equal-weighted
nominal floor-years, 11/4/3. See the note on it below.) In the worst-cut column "the same" means
every variant ran out somewhere in that situation, so the worst cut is 100% for all of them.

Average change against `off`, over all 36 situations:

| Variant | Failing start years | Floor-years | Life p10 | Discounted p10 | Life median | First decade p10 | Highest floor (range) | Worst cut | p90 cut | Median end | Years in a shock |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `cliff` nominal | −0.33 | −1.6 | +0.34% | +0.10% | +0.68% | −1.30% | +$189 (0 to +700) | +16.0 pts | +14.0 pts | +$6,829 | 5.0% |
| `cliff` real | −0.22 | −3.3 | +0.44% | +0.18% | +0.79% | −2.19% | +$161 (0 to +600) | +15.6 pts | +12.9 pts | +$8,667 | 6.4% |
| `graduated` nominal | −0.33 | −9.9 | +0.39% | +0.07% | +0.58% | −1.01% | +$261 (0 to +600) | +7.4 pts | +4.9 pts | +$7,402 | 8.8% |
| `graduated` real | −0.28 | −10.3 | +0.45% | +0.12% | +0.73% | −1.70% | +$233 (0 to +700) | +8.7 pts | +7.9 pts | +$9,537 | 13.3% |
| `half` nominal | −0.14 | −4.6 | +0.24% | +0.09% | +0.41% | −0.79% | +$100 (0 to +400) | +5.9 pts | +2.8 pts | +$4,528 | 5.0% |
| `half` real | −0.19 | −4.0 | +0.26% | +0.12% | +0.44% | −1.13% | +$89 (0 to +400) | +10.0 pts | +7.5 pts | +$5,453 | 6.4% |

(The worst-cut averages include situations where every variant runs out, at 100%. The table below
leaves those out.)

**Failures.** At haircut 0 no variant changes a single failure, in any situation, on either data
set. Every start year the rule saves is in a haircut-1 or haircut-2 run: GDP data, age 40 with SS,
1898 at haircut 1 (12 failures become 11), and one start year at haircut 2 (30 become 29);
equal-weighted, start years between 1892 and 1929, where up to 3 of 6-38 failures go. No variant ever
adds a failure.

**Worst cut in a year the floor was still paid** (run-out years left out), GDP data:

| Situation | `off` | `cliff` N | `cliff` R | `graduated` N | `graduated` R | `half` N | `half` R |
| --- | --- | --- | --- | --- | --- | --- | --- |
| 40, SS, hc 0 | 39.0% | 65.3% | 64.0% | 48.9% | 50.2% | 41.5% | 58.4% |
| 40, SS, hc 1 | 37.0% | 62.9% | 62.9% | 50.1% | 51.3% | 41.0% | 54.7% |
| 40, SS, hc 2 | 33.6% | 61.8% | 61.8% | 51.7% | 52.8% | 41.0% | 50.7% |
| 40, no SS, hc 0 | 43.4% | 64.5% | 63.4% | 48.8% | 49.8% | 43.4% | 56.9% |
| 40, no SS, hc 1 | 44.4% | 61.4% | 61.2% | 49.0% | 50.1% | 44.4% | 52.8% |
| 55, SS, hc 0 | 35.5% | 68.9% | 68.0% | 51.7% | 54.5% | 47.2% | 62.5% |
| 55, SS, hc 1 | 33.4% | 67.1% | 67.1% | 53.1% | 54.4% | 47.4% | 59.4% |
| 55, no SS, hc 0 | 43.4% | 68.1% | 66.9% | 51.9% | 52.9% | 44.5% | 60.1% |
| 65, SS, hc 0 | 39.7% | 74.0% | 72.7% | 60.6% | 60.9% | 59.8% | 67.1% |
| 65, SS, hc 1 | 39.7% | 71.4% | 71.4% | 56.2% | 58.0% | 55.7% | 64.5% |
| 65, no SS, hc 0 | 43.4% | 72.0% | 70.6% | 59.7% | 60.0% | 58.2% | 63.7% |
| 65, no SS, hc 2 | 45.3% | 66.8% | 66.8% | 56.3% | 57.5% | 45.4% | 56.6% |

The rule makes the worst cut deeper the shorter the horizon. At 65 the yearly total starts at about
twice the $30,000 floor, and the base grows toward it only 4% a year. The bonus is therefore a
larger share of spending, and taking all of it away cuts more.

**Highest floor that never failed**, GDP data, selected situations:

| Situation | `off` | `cliff` N | `graduated` N | `half` N |
| --- | --- | --- | --- | --- |
| 40, SS, hc 0 | $31,500 | $31,500 | $31,600 | $31,500 |
| 40, SS, hc 1 | $26,100 | $26,100 | $26,200 | $26,100 |
| 40, no SS, hc 0 | $28,300 | $28,300 | $28,400 | $28,300 |
| 55, SS, hc 0 | $37,600 | $37,800 | $37,700 | $37,700 |
| 55, SS, hc 2 | $27,300 | $28,000 | $27,900 | $27,700 |
| 65, SS, hc 0 | $45,900 | $45,900 | $46,100 | $45,900 |
| 65, no SS, hc 2 | $18,200 | $18,200 | $18,500 | $18,200 |

The largest gain anywhere is $700 (cliff, 55 with SS, haircut 2), 2.6% of that floor. The typical
gain is $100-$300 on floors of $20,000-$46,000. In plain words, the shock rule protects about as
much as asking for a floor $100-$300 a year lower.

### Parameter variations (GDP data, average change against `off` over 18 situations)

| Variant | Failures | Floor-years | Life p10 | Disc. p10 | Highest floor | Worst cut (max, situations with no failure) | p90 cut | Years in a shock |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `off` (absolute) | 14.67 | 593.8 | | | $27,400 | 39.7% | | 0% |
| `cliff` nominal (plan) | −0.11 | −1.2 | +0.29% | +0.07% | +$211 | 74.0% | +14.2 pts | 5.2% |
| `cliff` bunker 0.15 | −0.39 | −7.0 | +0.58% | +0.01% | +$456 | 74.0% | +14.8 pts | 7.5% |
| `cliff` bunker 0.25 | 0.00 | +0.1 | +0.11% | +0.05% | +$56 | 70.6% | +7.3 pts | 1.6% |
| `cliff` bunker 0.30 | 0.00 | +0.3 | +0.12% | +0.06% | +$11 | 67.1% | +5.7 pts | 1.3% |
| `cliff`, no recovery year (= deep 0.40) | −0.11 | −0.6 | +0.25% | +0.05% | +$206 | 73.3% | +14.1 pts | 5.2% |
| `cliff`, recovery share 0 | −0.11 | +0.7 | +0.33% | +0.10% | +$211 | 74.6% | +14.3 pts | 5.2% |
| `graduated` nominal | −0.11 | −10.7 | +0.33% | +0.03% | +$283 | 60.6% | +6.4 pts | 9.0% |
| `graduated` from 5% | −0.33 | −18.2 | +0.52% | −0.01% | +$456 | 61.2% | +7.9 pts | 15.3% |
| `graduated` from 20% | 0.00 | −2.7 | +0.16% | +0.06% | +$89 | 63.6% | +4.4 pts | 5.2% |
| `graduated` to 40% | −0.11 | −7.6 | +0.21% | +0.02% | +$206 | 58.2% | +2.8 pts | 9.0% |
| `graduated`, no recovery year | −0.11 | −9.8 | +0.29% | +0.01% | +$278 | 60.6% | +6.3 pts | 9.0% |
| `half` share 0.25 | −0.06 | −7.6 | +0.25% | +0.07% | +$156 | 60.6% | +8.3 pts | 5.2% |
| `half` share 0.75 | 0.00 | −2.4 | +0.16% | +0.06% | +$72 | 60.3% | +3.5 pts | 5.2% |
| `cliff-drawdown` 10% | −0.11 | −1.2 | +0.29% | +0.07% | +$211 | 74.0% | +14.2 pts | 5.2% |
| `cliff-drawdown` 30% | −0.11 | −1.3 | +0.29% | +0.07% | +$211 | 74.0% | +10.6 pts | 4.9% |

All rows are on the nominal basis. The real-basis rows (in `research/out/b1/tables.md`) tell the
same story with slightly larger cuts. The pattern holds throughout. Triggering earlier or harder
(bunker 15%, graduated from 5%) buys a little more floor and costs more and deeper cuts. Triggering
later (bunker 25-30%) buys almost nothing and still leaves 67-71% cuts, because 1931 alone falls
far enough. The recovery year hardly matters: removing it or setting it to zero moves every measure
by less than the rounding.

### Nominal or real basis

The real basis triggers in more years (1917, 1946 and 1974 as well), so it spends more years in a
shock (6.4% against 5.0%). It does not protect more: failures change by −0.22 against −0.33 on
average, and its first-decade p10 is lower (−2.2% against −1.3%). For `graduated` and `half` it
also makes the worst cut deeper. If a shock rule is kept, use nominal, which is also what a
statement shows. The `half` real row in the default table (58% worst cut) is the clearest case.

### `cliff-drawdown`

As `spec-questions.md` item 18 predicted, the gate almost never bites. In the default plan,
`cliff-drawdown` differs from `cliff` in one year of one start year on the nominal basis (1931 for
the 1930 start, where deflation made a 20% nominal fall smaller in real terms), and in none on the
real basis. A 30% gate changes a little more, but not enough to matter. It adds a parameter and a
sentence of explanation for no effect. Drop it.

## Surprises

- **Without any shock rule, the default plan's worst cut is already 39%** (1951 start, 2009), and
  33-45% across the situations. Amortisation from a balance that has just fallen 37% does that on
  its own. The page must show this cut whatever the shock setting.
- **The shock rule raises lifetime spending slightly instead of costing it.** The money withheld in
  1931-32 and 2009 was invested at the bottom. That is an in-sample bet that paid off on five
  events, not protection, and most of it disappears once later spending is discounted.
- **A haircut of 1 point matters far more than any shock setting.** With SS at age 40, haircut 1
  takes the default $30,000 floor from 0 failing start years to 12 (GDP data) and the highest floor
  from $31,500 to $26,100. The shock rule changes that count by at most one. (This belongs to the
  haircut discussion more than to B1, but it puts the shock rule's effect in scale.)
- Equal-weighted ex-US data trigger shocks in exactly the same calendar years as GDP-weighted data,
  so the shock and recovery counts match. The rule saves a few more failing start years there
  (5 situations against 2), because more equal-weighted runs sit near the edge.

## Limits of the evidence

- **81 overlapping start years are a small sample.** For a 60-year plan they hold two or three
  independent histories. The rule's whole effect comes from five crash years (1920, 1930, 1931,
  1937, 2008), and the gains come from the rebounds after two of them (1933 and 2009). A different
  century with crashes and no quick rebound would turn the small gains into small losses. The
  larger cuts would stay.
- The ex-US series keeps only surviving markets, and it is GDP-weighted, not cap-weighted.
- US and ex-US years are timed differently (January to January against December to December), which
  moves a crash between years in the two halves of the mix.
- The discounted measure uses one rate (4% real, about the rule's own `r`). At 0% the comparison is
  the undiscounted one in the same tables. Neither changes the ranking.
- Only one portfolio was run (100% stocks, 60/40 US/ex-US) and one portfolio size. With bonds (B2)
  falls of 20% are rarer, so a shock rule would probably act even less (not tested here).

## Spec changes needed

1. `docs/spec/rule-v1.md` section 8: make the shock rule's default **off** (`shock.enabled: false`).
   Keep the section, since the engine still supports it as an option.
2. If the option is kept, make the option `graduated` on the nominal basis (bunker no longer used;
   share of bonus `1 - (fall - 0.10) / (0.30 - 0.10)` between 10% and 30%; half the bonus in the year
   after a fall of 30% or more). State the basis as nominal and remove "(research)".
3. Remove `cliff-drawdown` from the brief's variant list and the spec. Its parameter `shock.drawdown`
   and the January `peak` input can go from the engine unless B4 (cash buffer) needs a peak.
4. Following from 1: the default reference paths in `tests/reference/` change. Regenerate them with
   `export_reference.py`, bump `RULE_VERSION` and add a `CHANGELOG.md` line. The claims-check line
   "the shock rule produces one-year cuts of up to 65%" then describes the option, not the default.
   The default's worst cut is 39.0% (1951 start, 2009).

## Reproduce

From the repo root, after `bash research/rebuild.sh` (which provides `research/.venv` and
`research/out/series.csv`):

```sh
research/.venv/bin/python -I research/partb/b1_sanity.py          # claims-check figures, about 10 s
research/.venv/bin/python -I research/partb/b1_grid.py --procs 3  # 1,332 runs -> research/out/b1/grid.json, about 10 min
research/.venv/bin/python -I research/partb/b1_report.py          # -> research/out/b1/tables.md (every table, both data sets)
research/.venv/bin/python -I research/partb/b1_mechanism.py       # trigger years, worked paths -> research/out/b1/mechanism.txt
```

`b1_grid.py` also writes `research/out/b1/returns-exus-equal.json`, the equal-weighted copy of the
data. Scripts: `research/partb/b1_lib.py` (situations, variants, extra measures; it imports
`research/rule.py` and `research/harness.py` and changes neither).
