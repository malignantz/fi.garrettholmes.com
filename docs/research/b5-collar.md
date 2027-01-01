# B5: a collar on year-to-year changes in spending

Written 2026-12-31. The question, from the owner: "I think we should test with the collar. Let's not
unnecessarily limit our spending increases if it won't change our success rate much. Consider
sensible defaults for up and down. Use 5% / 3% if you think that's reasonable based on success %'s."

The rule works out spending from scratch every year, `max(amortised target, floor)`, so nothing
limits the change from one year to the next. In the default plan the largest one-year cut is 39.0%
(1951 start, in 2009). The engine already has a collar (spec section 6, off and not offered): this
year's spending may not fall more than `d` or rise more than `u` from last year's, in real terms,
and is still never below the floor. The spec's constants are `d = 3%`, `u = 5%`.

## Recommendation

**Do not use 3% down / 5% up, or any limit on cuts tighter than about 7.5%.** With this rule they
cause failures. The spec's collar makes 34 of the 81 start years fail with Social Security counted
(none fail today) and 33 without it, and the highest floor that never failed falls from $31,500 to
$17,200. Vanguard's own settings do worse here: −2.5%/+5% fails 49 start years and −1.5%/+5% fails
64.

**If a collar is wanted, make it a limit on cuts only, of 25% a year, and leave rises uncapped.**
It is the tightest limit tested that cost nothing in any of the 16 situations run: the same failing
start years and the same highest floor in every one, with the largest one-year cut down from 39.0%
to 25.0%. A 20% limit halves the worst cut and costs nothing with Social Security counted. Without
it, it costs $100 to $300 of highest floor, and in one situation (65 to 95, no Social Security) two
failing start years.

**On by default, offered, or left out:** I recommend switching a 25% limit on cuts **on** by default
in the next rule version. It costs nothing measurable in this backtest and it lowers the number the
page must show most plainly (D36). It needs a new rule version (results change), and the gain is
modest. Left off and unoffered is a defensible choice too. What should not happen is offering the
collar with the spec's 3%/5%. Whatever is decided, the spec's constants should change.

**The cap on rises: drop it from the default.** It does earn something. With a 5% cap the highest
floor never falls in any of the 16 situations, and rises by up to $1,100 ($100 in most). The largest fall of
spending from an earlier peak drops from 74% to 54%. But it gets there by withholding spending. The
cap binds in 57% of all years, median spending in the first ten years falls 1.3%, and the median
balance left at 100 rises from $282,000 to $503,000. The money held back comes out mostly after age
90 or goes to heirs. That is the trade the owner said not to make for a small change in success.
Most of it is not about crashes either: only 11% of the spending held back falls in years when
spending is recovering from a fall. A 10% cap withholds much less (first-decade median −0.6%) and
buys almost nothing.

Side by side (default plan: $1,000,000, age 40 to 100, $30,000 floor, fee 0.10%, shock rule off;
81 start years 1881-1961):

| | none (rule 1.0.0) | −3% / +5% (spec) | −2.5% / +5% (Vanguard) | up cap only, +5% | **−25% / none** | −20% / none | −20% / +5% | mix 50/50 |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| Failing start years, SS on | 0 | 34 | 49 | 0 | **0** | 0 | 0 | 0 |
| Highest floor that never failed, SS on | $31,500 | $17,200 | $0 | $31,600 | **$31,500** | $31,500 | $31,600 | $30,800 |
| Failing start years, SS off | 2 | 33 | 50 | 2 | **2** | 2 | 2 | 3 |
| Highest floor, SS off | $28,300 | $0 | $0 | $28,500 | **$28,300** | $28,200 | $28,400 | $27,700 |
| Floor-years (SS on) | 84 | 580 | 751 | 75 | **84** | 85 | 76 | 67 |
| Largest one-year cut | 39.0% | 84.8% | 100% | 42.0% | **25.0%** | 20.0% | 20.0% | 21.7% |
| 90th percentile of each start year's worst cut | 36.2% | 58.3% | 77.2% | 29.5% | **25.0%** | 20.0% | 20.0% | 20.2% |
| Largest fall from earlier peak spending | 73.8% | 91.5% | 100% | 53.8% | **70.7%** | 71.2% | 53.8% | 66.7% |
| Lifetime spending, discounted at 4%, 10th pct | $44,169 | $40,637 | $39,216 | $44,077 | **$44,169** | $44,169 | $44,077 | $43,844 |
| Median spending, first 10 years | $54,769 | $55,530 | $55,567 | $54,050 | **$54,769** | $54,769 | $54,050 | $54,047 |
| Median spending, last 10 years | $66,399 | $55,712 | $50,119 | $89,436 | **$66,399** | $66,482 | $89,323 | $68,210 |
| Median balance left at 100 | $281,762 | $8,033 | $0 | $503,111 | **$276,545** | $272,446 | $476,568 | $251,787 |
| Worst drift (spending / what the rule alone would pay) | 1.00 | 5.37 | 9.39 | 1.00 | **1.23** | 1.31 | 1.38 | 1.38 |
| Highest floor across 16 situations, change from none | | to $0-17,200 | (not run) | 0 to +$1,100 | **0 in all 16** | −$300 to 0 | 0 to +$1,100 | −$2,700 to −$400 |

"Largest one-year cut" includes years in which the money ran out (a cut to Social Security alone or
to nothing), hence 100%. "Drift" compares planned spending with `max(target, floor)`, the most the
rule without a collar would pay from the same balance. Above 1 the collar is holding spending above
what the portfolio supports, which is where a limit on cuts gets its risk.

## What was run

`research/partb/b5_collar.py` (one process, about 4 minutes). It runs the frozen rule 1.0.0 with the
collar step replaced by a "smoother": a function of this year's amortised target and last year's
planned spending that returns `T`, the value the base and bonus are worked out from (spec sections 6
and 7). With the shock rule off, planned spending is `max(T, F)`, so the floor always wins.

- **Checks first.** The Python collar follows the spec exactly. It acts on the target before the base
  and bonus, so the floor wins over it. The first year has no `spendPrev` and pays the target. After
  a failed year `spendPrev` stays the planned spending, and the base is worked out from the collared
  value. The reference files cover the collar binding up and down (`collar-1966`,
  `collar-guardrails-1929`). No reference path has the collar meeting the floor or the money running
  out, so `research/test_rule.py` now has a test on hand-made paths for both. The script's
  simulator equals `rule.simulate_combined` on 6,100 paths (every grid cell, with and without Social
  Security, shock rule on and off, plus the guardrails). The baseline reproduces the published
  $31,500, 39.0% (1951, 2009) and the 1906/1907 failures without Social Security.
- **Grid.** Down limit `d` ∈ {none, 1.5%, 2.5%, 3%, 5%, 7.5%, 10%, 15%, 20%, 25%} × up limit
  `u` ∈ {none, 3%, 5%, 10%, 15%, 25%}, with and without Social Security. 2.5% was added for Vanguard.
- **Alternatives.** (a) A limit on cuts with a safety valve: spending is never held above `ratio` ×
  target (`cap`), or the limit is dropped for the year once it would be (`release`). (b) A limit on
  cuts with no cap on rises. (c) Averaging: `T = a · last year + (1 − a) · target`, the Yale
  endowment's smoothing, `a` = 0.3, 0.5, 0.7. (d) The engine's guardrails (hold last year's spending
  inside 0.80-1.25 × target, otherwise move 10% down or 15% up).
- **Robustness**, for 13 candidates: haircut 1 and 2 points; fee 0 and 0.5%; floors $25,000 and
  $35,000, and each candidate at its own highest floor; ages 55 and 65 to 100 and 65 to 95; stocks
  80% and 60% (with US bonds); the shock rule on (`graduated`); and no Social Security at haircut 1
  and at 65 to 95.
- **Paths** for the 1929, 1966, 1951 (2009) and 1906 start years, year by year around the crash.
- **Where the cap on rises binds**, and the age at which tight limits fail.
- The highest-floor search is the engine's bisection. For every candidate it was checked by scanning
  every $100 from $3,000 below to $3,000 above the answer, and failures grew with the floor in every
  scan.

Measures follow B1. Lifetime spending discounted at 4% real matters here for the same reason as in
B1: spending held back stays invested, so any rule that defers spending shows a higher
undiscounted total. The cap on rises adds 8.9% to undiscounted lifetime spending on average, but only
0.6% once it is discounted, and it lowers the worst start year by 0.8%.

## Why a tight limit on cuts fails with this rule

Vanguard's dynamic spending clamps a fixed percentage of the balance (4%), a withdrawal with slack
built in that never tries to empty the portfolio. This rule's target is the most the balance can
pay level to the end of the plan; the median start year leaves only $282,000 at 100. Holding
spending above the target means spending money the rule has already allotted to later years, and
there is no slack to absorb it. After a 40% fall a 3% limit takes about 17 years to bring spending
down to the new target (0.97^17 ≈ 0.6). Meanwhile the overspending is withdrawn from a shrunken
portfolio. In the worst years the 3%/5% collar planned 5.4 times what the rule alone would pay.

Two features of the rule make it worse:

- **The wind-down after 90.** The horizon is never below 10 years, so from age 91 the target falls 4%
  to 9% a year even with steady returns (spec section 10). A limit of 5% or less overrides this
  designed wind-down. On the fixed-return path the 3%/5% collar still pays $35,294 at 99 instead of
  $30,537, and leaves $66,987 instead of $103,009. In history the failures cluster there. With a 5%
  limit and Social Security counted, all 12 failing start years first fail at 90-99. Under 3%/5%, 19
  of the 34 do, and the rest at 70-89.
- **No reserve to borrow from.** In the 1929 start, the 3%/5% collar paid $44,188 in 1931 and $42,863
  in 1932, where the rule alone paid $36,819 and the $30,000 floor. That start year ran out of money.
  Without the collar it spent at the floor for three years and never failed.

A cap on rises partly offsets the danger, because it keeps spending below the target in good years.
That is why −3%/+3% fails 25 start years, −3%/+5% 34 and −3% with no cap 56. Nothing tighter than
7.5% down was free of failures with Social Security counted. Without it, a limit on cuts with no
cap on rises kept the baseline's two failures only at 20% or wider (10% adds 1896 and 1899, 15% adds
1899); with a 3% or 5% cap, 10% was enough.

## Results

### The grid, default plan, Social Security on

Failing start years (rows: limit on cuts; columns: cap on rises):

| down \ up | none | 3% | 5% | 10% | 15% | 25% |
| --- | --- | --- | --- | --- | --- | --- |
| none | 0 | 0 | 0 | 0 | 0 | 0 |
| 1.5% | 75 | 44 | 64 | 75 | 75 | 75 |
| 2.5% | 63 | 34 | 49 | 61 | 63 | 63 |
| 3% | 56 | 25 | 34 | 52 | 56 | 56 |
| 5% | 12 | 1 | 2 | 7 | 12 | 12 |
| 7.5% | 0 | 0 | 0 | 0 | 0 | 0 |
| 10% | 0 | 0 | 0 | 0 | 0 | 0 |
| 15% | 0 | 0 | 0 | 0 | 0 | 0 |
| 20% | 0 | 0 | 0 | 0 | 0 | 0 |
| 25% | 0 | 0 | 0 | 0 | 0 | 0 |

Highest floor that never failed ($17.2k is where Social Security alone, $17,280 a year from 67,
covers the floor once the portfolio is empty; $0 means a failure before 67):

| down \ up | none | 3% | 5% | 10% | 15% | 25% |
| --- | --- | --- | --- | --- | --- | --- |
| none | 31.5k | 31.7k | 31.6k | 31.6k | 31.5k | 31.5k |
| 1.5% | 0 | 0 | 0 | 0 | 0 | 0 |
| 2.5% | 0 | 0 | 0 | 0 | 0 | 0 |
| 3% | 17.2k | 17.2k | 17.2k | 17.2k | 17.2k | 17.2k |
| 5% | 17.2k | 29.8k | 24.1k | 17.2k | 17.2k | 17.2k |
| 7.5% | 30.8k | 31.0k | 30.9k | 30.8k | 30.8k | 30.8k |
| 10% | 31.2k | 31.4k | 31.3k | 31.2k | 31.2k | 31.2k |
| 15% | 31.4k | 31.6k | 31.5k | 31.5k | 31.4k | 31.4k |
| 20% | 31.5k | 31.7k | 31.6k | 31.6k | 31.5k | 31.5k |
| 25% | 31.5k | 31.7k | 31.6k | 31.6k | 31.5k | 31.5k |

Largest one-year cut:

| down \ up | none | 3% | 5% | 10% | 15% | 25% |
| --- | --- | --- | --- | --- | --- | --- |
| none | 39.0% | 28.5% | 42.0% | 39.7% | 39.2% | 39.0% |
| 3% | 92.1% | 50.8% | 84.8% | 88.5% | 92.3% | 92.1% |
| 5% | 91.3% | 40.4% | 50.4% | 76.1% | 91.6% | 91.3% |
| 7.5% | 34.4% | 7.5% | 7.5% | 18.1% | 36.3% | 34.6% |
| 10% | 10.0% | 10.0% | 10.0% | 10.0% | 10.0% | 10.0% |
| 15% | 15.0% | 15.0% | 15.0% | 15.0% | 15.0% | 15.0% |
| 20% | 20.0% | 20.0% | 20.0% | 20.0% | 20.0% | 20.0% |
| 25% | 25.0% | 25.0% | 25.0% | 25.0% | 25.0% | 25.0% |

Median spending in the first 10 years / last 10 years / balance left at 100, for the rows that never
fail:

| down \ up | none | 3% | 5% | 10% |
| --- | --- | --- | --- | --- |
| none | $54,769 / $66,399 / $281,762 | $52,406 / $102,992 / $1,438,186 | $54,050 / $89,436 / $503,111 | $54,459 / $70,614 / $296,879 |
| 10% | $55,255 / $62,485 / $209,571 | $53,288 / $101,138 / $1,164,972 | $54,076 / $82,009 / $358,631 | $54,934 / $65,822 / $231,596 |
| 15% | $54,769 / $65,779 / $264,321 | $52,993 / $102,667 / $1,413,458 | $54,050 / $87,840 / $452,906 | $54,459 / $69,464 / $273,483 |
| 20% | $54,769 / $66,482 / $272,446 | $52,883 / $102,769 / $1,438,186 | $54,050 / $89,323 / $476,568 | $54,459 / $70,548 / $286,773 |
| 25% | $54,769 / $66,399 / $276,545 | $52,406 / $102,992 / $1,438,186 | $54,050 / $89,436 / $484,493 | $54,459 / $70,614 / $291,209 |

Worst drift (planned spending / `max(target, floor)`):

| down \ up | none | 3% | 5% | 10% | 15% | 25% |
| --- | --- | --- | --- | --- | --- | --- |
| 3% | 8.19 | 1.75 | 5.37 | 7.13 | 8.38 | 8.21 |
| 5% | 7.61 | 1.57 | 4.70 | 7.32 | 7.94 | 7.64 |
| 7.5% | 4.97 | 1.50 | 1.64 | 3.27 | 5.09 | 4.98 |
| 10% | 2.48 | 1.41 | 1.55 | 1.93 | 2.52 | 2.49 |
| 15% | 1.44 | 1.22 | 1.46 | 1.43 | 1.44 | 1.44 |
| 20% | 1.31 | 1.12 | 1.38 | 1.32 | 1.31 | 1.31 |
| 25% | 1.23 | 1.05 | 1.29 | 1.24 | 1.23 | 1.23 |

The full grid, every measure, with and without Social Security, with the failing start years listed,
is in `research/out/partb/b5-collar.md` after a run.

### Without Social Security

The default plan fails in 1906 and 1907 with no collar (highest floor $28,300). Limits on cuts cost
more here because no income catches the plan once the portfolio runs low:

| down \ up | none | 5% | 10% |
| --- | --- | --- | --- |
| none | 2, $28,300 | 2, $28,500 | 2, $28,400 |
| 3% | 66, $0 | 33, $0 | 60, $0 |
| 5% | 47, $0 | 14, $0 | 28, $0 |
| 7.5% | 14, $0 | 5, $18,900 | 7, $0 |
| 10% | 4, $27,700 | 2, $28,100 | 3, $27,900 |
| 15% | 3, $28,100 | 2, $28,300 | 2, $28,200 |
| 20% | 2, $28,200 | 2, $28,400 | 2, $28,300 |
| 25% | 2, $28,300 | 2, $28,500 | 2, $28,400 |

(failing start years, highest floor). The worst cut in a year the floor was still paid is 43.4%
with no collar and equals the limit for every limit of 10% or more.

### The alternatives (default plan, Social Security on)

| Smoother | Fail | Highest floor | Floor-years | Worst cut | p90 cut | Disc. 4% p10 | First 10 median | Last 10 median | Median at 100 | Drift max (years > 1.2) |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| none | 0 | $31,500 | 84 | 39.0% | 36.2% | $44,169 | $54,769 | $66,399 | $281,762 | 1.00 (0) |
| −3% / +5% (spec) | 34 | $17,200 | 580 | 84.8% | 58.3% | $40,637 | $55,530 | $55,712 | $8,033 | 5.37 (913) |
| −2.5% / +5% (Vanguard 2016) | 49 | $0 | 751 | 100% | 77.2% | $39,216 | $55,567 | $50,119 | $0 | 9.39 (1,209) |
| −1.5% / +5% (Vanguard 2020) | 64 | $0 | 1,105 | 100% | 100% | $37,185 | $56,228 | $39,926 | $0 | 8.23 (1,843) |
| (b) −10% / none | 0 | $31,200 | 76 | 10.0% | 10.0% | $43,820 | $55,255 | $62,485 | $209,571 | 2.48 (199) |
| (b) −15% / none | 0 | $31,400 | 83 | 15.0% | 15.0% | $44,148 | $54,769 | $65,779 | $264,321 | 1.44 (31) |
| (b) −20% / none | 0 | $31,500 | 85 | 20.0% | 20.0% | $44,169 | $54,769 | $66,482 | $272,446 | 1.31 (9) |
| up cap only +5% | 0 | $31,600 | 75 | 42.0% | 29.5% | $44,077 | $54,050 | $89,436 | $503,111 | 1.00 (0) |
| up cap only +10% | 0 | $31,600 | 81 | 39.7% | 36.7% | $44,161 | $54,459 | $70,614 | $296,879 | 1.00 (0) |
| −10% / +5% | 0 | $31,300 | 61 | 10.0% | 10.0% | $43,882 | $54,076 | $82,009 | $358,631 | 1.55 (118) |
| −15% / +5% | 0 | $31,500 | 75 | 15.0% | 15.0% | $44,056 | $54,050 | $87,840 | $452,906 | 1.46 (11) |
| −20% / +5% | 0 | $31,600 | 76 | 20.0% | 20.0% | $44,077 | $54,050 | $89,323 | $476,568 | 1.38 (7) |
| (a) valve −3%/+5%, at most 1.2× target | 0 | $30,100 | 97 | 32.0% | 25.9% | $43,401 | $54,249 | $76,136 | $242,802 | 1.20 (0) |
| (a) valve −3%/none, 1.2× | 1 (1906) | $29,800 | 140 | 36.1% | 30.8% | $43,086 | $55,595 | $57,725 | $167,108 | 1.20 (0) |
| (a) valve −3%/none, 1.1× | 0 | $30,500 | 101 | 37.4% | 32.0% | $43,863 | $55,260 | $62,292 | $226,200 | 1.10 (0) |
| (a) valve −10%/none, 1.2× | 0 | $31,200 | 78 | 28.0% | 26.1% | $43,820 | $55,166 | $62,569 | $252,932 | 1.20 (0) |
| (a) valve −3%/none, 1.2×, release | 0 | $30,700 | 119 | 43.2% | 39.8% | $43,933 | $55,207 | $62,288 | $234,873 | 1.20 (0) |
| (c) mix 30/70 (last year / target) | 0 | $31,200 | 80 | 28.7% | 26.3% | $44,026 | $54,172 | $68,141 | $270,303 | 1.21 (5) |
| (c) mix 50/50 | 0 | $30,800 | 67 | 21.7% | 20.2% | $43,844 | $54,047 | $68,210 | $251,787 | 1.38 (43) |
| (c) mix 70/30 | 1 (1906) | $29,800 | 87 | 32.1% | 13.5% | $43,249 | $53,337 | $68,780 | $203,297 | 1.77 (470) |
| (d) guardrails 0.80-1.25 | 4 (1906, 1907, 1911, 1912) | $27,600 | 236 | 42.2% | 10.0% | $43,123 | $51,152 | $75,814 | $297,698 | 2.38 (418) |

- **(a) A safety valve** rescues a tight limit from failure, but not for free. With a 3% limit and a
  5% cap, spending held to at most 1.2 × target never fails, yet the highest floor is $1,400 lower
  and floor-years rise. "Release" mode (drop the limit once it would hold spending above 1.2 ×
  target) brings back the big cut it was meant to prevent: 43.2%, worse than no collar. A wide plain
  limit does the valve's job without the extra rule: a 25% limit never holds spending above 1.23 ×
  target in the default plan.
- **(c) Averaging** smooths every change, not only the large ones. At 50/50 the worst cut is 21.7%
  but the highest floor is $700 lower, and $400 to $2,700 lower in every one of the 16 situations
  (the 65-to-95 plans lose the most). The Yale-like 70/30 fails 1906.
- **(d) Guardrails** fail four start years.

Vanguard's figures: `docs/research/comparison-rules.md` cites *From assets to income* (Vanguard,
2016; read in its 2018 Australian edition) for a **5% ceiling and a −2.5% floor**, and keeps −2.5% as
the comparison rule's default, in line with FI Calc. It notes −1.5% as the 2020 US revision's
illustrative figure. The spec's 3% matches neither. All three are far too tight for this rule (see
above). They suit Vanguard's rule because it withdraws a fixed 4% of the balance and keeps slack.

### Robustness: highest floor that never failed (failing start years when not 0)

| Situation | none | −3%/+5% | +5% only | −10%/none | −15%/none | −20%/none | **−25%/none** | −20%/+5% | −20%/+10% | mix 50/50 |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| Default (40, SS) | $31,500 | $17,200 (34) | $31,600 | $31,200 | $31,400 | $31,500 | **$31,500** | $31,600 | $31,600 | $30,800 |
| No SS | $28,300 (2) | $0 (33) | $28,500 (2) | $27,700 (4) | $28,100 (3) | $28,200 (2) | **$28,300 (2)** | $28,400 (2) | $28,300 (2) | $27,700 (3) |
| Haircut 1 pt | $26,100 (12) | $0 (55) | $26,200 (11) | $25,600 (13) | $26,000 (12) | $26,100 (12) | **$26,100 (12)** | $26,200 (11) | $26,100 (12) | $25,200 (14) |
| Haircut 2 pts | $21,900 (30) | $0 (66) | $22,000 (28) | $21,400 (34) | $21,900 (31) | $21,900 (31) | **$21,900 (30)** | $22,000 (28) | $21,900 (30) | $21,100 (35) |
| Haircut 1, no SS | $20,600 (30) | $0 (63) | $21,700 (29) | $13,800 (35) | $19,800 (31) | $20,400 (30) | **$20,600 (30)** | $21,700 (29) | $20,900 (30) | $19,600 (32) |
| Fee 0 | $31,900 | $17,200 (35) | $32,000 | $31,500 | $31,700 | $31,900 | **$31,900** | $32,000 | $31,900 | $31,100 |
| Fee 0.5% | $30,300 | $17,200 (33) | $30,400 | $30,000 | $30,200 | $30,300 | **$30,300** | $30,400 | $30,300 | $29,600 (1) |
| Floor $25,000 | $31,500 | $17,200 (29) | $31,600 | $31,200 | $31,400 | $31,500 | **$31,500** | $31,600 | $31,600 | $30,800 |
| Floor $35,000 | $31,500 (8) | $17,200 (40) | $31,600 (6) | $31,200 (9) | $31,400 (8) | $31,500 (8) | **$31,500 (8)** | $31,600 (6) | $31,600 (8) | $30,800 (10) |
| Age 55 to 100 | $37,600 | $17,200 (35) | $37,900 | $36,700 | $37,400 | $37,600 | **$37,600** | $37,900 | $37,700 | $36,600 |
| Age 65 to 100 | $45,900 | $17,200 (35) | $46,200 | $44,500 | $45,800 | $45,900 | **$45,900** | $46,200 | $46,000 | $44,800 |
| Age 65 to 95 | $46,300 | $17,200 (40) | $46,400 | $44,700 | $46,000 | $46,300 | **$46,300** | $46,400 | $46,300 | $43,700 |
| Age 65 to 95, no SS | $30,100 | $0 (46) | $30,300 | $0 (6) | $28,900 (2) | $29,800 (2) | **$30,100** | $30,100 | $29,900 (1) | $27,400 (3) |
| Stocks 80% | $32,500 | $17,200 (14) | $32,500 | $32,300 | $32,400 | $32,500 | **$32,500** | $32,500 | $32,500 | $32,000 |
| Stocks 60% | $32,200 | $17,200 (10) | $32,200 | $32,000 | $32,200 | $32,200 | **$32,200** | $32,200 | $32,200 | $31,800 |
| Shock rule on | $31,600 | $20,800 (12) | $31,900 | $31,300 | $31,500 | $31,600 | **$31,600** | $31,900 | $31,700 | $31,100 |

The −25% limit matches `none` in every row, failing start years included. Its largest one-year cut
is 25% in every row except those where some start year runs out of money (the cut to what is left
counts) and the shock-rule row (below); with 60% stocks cuts never reached 25% (worst 22.7%). At
each candidate's own highest floor the picture holds: floor-years are 166 for `none` and −25% and
167 for −20%, and the worst cut stays at the limit.

**With the shock rule on**, a limit on cuts does not limit the shock rule's cut. The collar acts on
the target, and the shock rule then withholds the bonus from the base worked out from it. The worst
cut stays 48.9% under −20% or −25%. If both are offered, the spec must say which wins. The simplest
is to apply the limit to planned spending after the shock rule, but that changes the shock rule too
and was not tested here.

### The honest trade: what a limit on cuts costs

A limit on cuts creates no money. In a crash year it pays more than the target, and later years pay
for it through a smaller balance. How much depends almost entirely on how tight the limit is:

| Limit on cuts (no cap on rises) | Worst cut | Spending held above target, worst | Years above 1.2 × target | Highest floor, worst change over 16 situations | Discounted lifetime spending vs none (mean / worst start) | Median last 10 years | Median at 100 |
| --- | --- | --- | --- | --- | --- | --- | --- |
| none | 39.0% | 1.00 | 0 | | | $66,399 | $281,762 |
| 25% | 25.0% | 1.23 | 6 | $0 | (not computed; in the grid lifetime p10 is unchanged) | $66,399 | $276,545 |
| 20% | 20.0% | 1.31 | 9 | −$300, +2 failing start years (65 to 95, no SS) | −0.05% / −0.29% | $66,482 | $272,446 |
| 15% | 15.0% | 1.44 | 31 | −$1,200, +2 failing (65 to 95, no SS) | −0.27% / −0.88% | $65,779 | $264,321 |
| 10% | 10.0% | 2.48 | 199 | to $0, +6 failing (65 to 95, no SS) | −0.93% / −3.51% | $62,485 | $209,571 |
| 3% (with +5%) | 84.8% | 5.37 | 913 | 34-66 failing start years | −4.05% / −14.87% | $55,712 | $8,033 |

A 25% or 20% limit costs nothing that can be measured: it acts in a handful of years and holds
spending at most a quarter or a third above target for a year or two. From 15% the cost shows up,
first where no income backs the floor. From 10% it shows in lower late spending and smaller
balances. Below 7.5% the limit fails. (The "years above 1.2 × target" count is across all 81 start
years with Social Security on.)

### The cap on rises: catch-up after a crash, or ordinary years?

| SS | Cap | Years capped (share of all years) | Of which recovering | Spending held below its own target, mean per year | Share of that in recovering years |
| --- | --- | --- | --- | --- | --- |
| on | +5% | 2,792 (57%) | 1,106 (40%) | $20,719 | 11% |
| on | +10% | 1,045 (22%) | 510 (49%) | $1,855 | 36% |
| off | +5% | 2,996 (62%) | 1,107 (37%) | $35,165 | 11% |
| off | +10% | 1,431 (29%) | 721 (50%) | $3,573 | 40% |

"Recovering" means spending at the start of the year is at least 10% below the highest earlier
spending of the same path. The mean is dominated by start years that grew rich, where the held-back
money builds up for decades. A 5% cap binds in more than half of all years. Most of what it holds
back accumulates in long rises, not in the climb out of a crash. It does bind hard after crashes
too: in a capped recovering year spending is a median 10% below the rule's own figure (19% without
Social Security).

### Paths (default plan, SS on, actual spending)

1929 start, around the crash:

| Year | Age | Mix real return | Target (none) | none | −3/+5 | +5 only | −20/none | −20/+5 | mix 50/50 |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| 1930 | 41 | −15.5% | $42,186 | $42,186 | $45,555 | $42,186 | $42,186 | $42,186 | $44,575 |
| 1931 | 42 | −30.2% | $36,819 | $36,819 | $44,188 | $36,819 | $36,819 | $36,819 | $40,650 |
| 1932 | 43 | +7.3% | $29,321 | $30,000 | $42,863 | $30,000 | $30,000 | $30,000 | $34,871 |
| 1933 | 44 | +53.0% | $29,674 | $30,000 | $41,577 | $30,000 | $30,000 | $30,000 | $32,003 |
| 1934 | 45 | +3.8% | $37,921 | $37,921 | $40,329 | $31,500 | $37,921 | $31,500 | $34,512 |
| 1935 | 46 | +35.0% | $38,609 | $38,609 | $39,120 | $33,075 | $38,609 | $33,075 | $36,166 |
| 1936 | 47 | +25.2% | $44,271 | $44,271 | $40,703 | $34,729 | $44,271 | $34,729 | $39,818 |
| 1937 | 48 | −23.7% | $49,886 | $49,886 | $42,739 | $36,465 | $49,886 | $36,465 | $44,499 |
| 1938 | 49 | +9.6% | $41,330 | $41,330 | $41,457 | $38,288 | $41,330 | $38,288 | $42,718 |

The 1929 start under the spec's collar runs out of money; no cut in this window reaches 20%, so the
−20% limit never acts. With a 5% cap, spending climbs from the floor at 5% a year while the rule alone
pays up to $13,000 more (1937). This is the catch-up the owner asked about: real, but most of the
cap's effect lies elsewhere (table above). Whole path: lifetime average $48,704 (none), $52,630 (+5%
cap; money held back is spent later), $42,471 (−3%/+5%, failed).

1966 start: the wide limits do not act until 1975, after 1974's −27.6%. The rule alone cuts from
$46,370 to $36,580 (−21.1%); −20% gives $37,096, −15% $39,414, −3%/+5% $45,519. No candidate fails.
1906 start: no limit of 15% or wider changes the path before 1918, and they all reach the floor in
1920. The spec's collar fails in this start year (37 floor-years against 13).

1951 start, the year of the default's worst cut:

| Year | Age | Mix real return | none | −3/+5 | +5 only | −20/none | −15/none | −20/+5 |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| 2007 | 96 | +1.2% | $187,037 | $462,764 | $475,547 | $179,853 | $171,260 | $475,547 |
| 2008 | 97 | −37.3% | $169,462 | $485,902 | $499,324 | $163,022 | $155,318 | $499,324 |
| 2009 | 98 | +25.7% | $103,343 | $471,325 | $291,997 | $130,418 | $132,020 | $399,459 |
| 2010 | 99 | +10.5% | $110,709 | $457,185 | $306,597 | $104,334 | $112,217 | $319,567 |

The headline 39% cut belongs to a 98-year-old spending $169,000 a year. The 90th-percentile figures
show cuts of 30% or more are common in less lavish paths too (p90 36.2%). With a cap on rises the
1951 retiree reaches 2008 with spending $330,000 a year higher than the rule alone pays, because
withheld spending compounded for 57 years and is released at the end.

## What I would tell a lay reader

- *Limit on cuts:* "In a year after a bad market, your spending won't fall by more than a quarter
  from last year's, even if the plan's figure falls further. The next years catch up."
- *Why not tighter:* "This plan already spends everything it can. Holding spending up for long in a
  falling market spends money meant for later, and in the past a limit of a few percent would have
  run the money out in many start years."

## Limits of the evidence

- **81 overlapping start years are a small sample.** For a 60-year plan they hold two or three
  independent histories, and the cuts that a 20-25% limit stops come from a few crashes (1917-20,
  1930-31, 1937, 1974, 2008). A limit that holds spending above target is safe here because each
  crash was followed within a year or two by a recovery or by the floor taking over. A longer slide
  without a rebound would make a limit on cuts cost more than it does here. The wide limits hold
  spending at most 1.23-1.31 × target, which bounds that cost.
- The backtest values stocks with the US CAPE for both halves of the mix (spec section 3). The ex-US
  series keeps only surviving markets and is GDP-weighted.
- One portfolio size and one stock mix by default (80% and 60% were run). Social Security is the
  page's default $1,800 a month at 67, counted at 80%. The 65-to-95-without-Social-Security case is
  where limits on cuts first cost something. Plans with no outside income and short horizons deserve
  the most caution.
- The comparison-rule numbers (Vanguard) here apply Vanguard's limits to this rule's target, not
  Vanguard's own 4%-of-balance rule. They say the limits do not transfer, not that Vanguard's rule
  fails.
- The −25% limit was not run through the alternatives table's lifetime comparison. Its grid and
  robustness rows are identical to `none` on lifetime spending at the 10th percentile and
  discounted.

## Not changed by this note

**Adopted 2026-12-31 as rule 1.1.0** (decision D38, spec section 6): the 25% limit on cuts, on by
default, no cap on rises. One addition the tables above did not have: the limit never holds spending
above the money available that year (portfolio plus this year's income and one-offs). On the default
plan, ages 40 and 65, with and without Social Security and limits of 3% to 25%, it changed no actual
spending, failure or balance in any year; it changed only planned amounts and "ran out" flags in years
the money ran out, which happened only with limits of 5% or less. `b5_collar.py --check` compares with
the engine's collar with that stop switched off (`collar.limitToAvailable = False`) and still passes.
The note below is as written before adoption.

The spec, the defaults, the TypeScript engine, the page and `tests/reference/` are unchanged. If the
recommendation is taken:

1. Spec section 6: replace the collar's constants with `maxCut 0.25`, no `maxRaise` (or a value
   meaning none), and say how it meets the shock rule (section 8). Section 16: collar on. A new
   decision (D38) in `docs/01-decisions.md`.
2. Both implementations need "no cap on rises" (today `maxRaise` is a number). Then regenerate
   `tests/reference/`, bump `RULE_VERSION` and add a `CHANGELOG.md` line. The page's largest-cut
   figure (D36) becomes 25.0%, and the claims-check note should say where it comes from.
3. Whatever is decided, do not offer the collar at 3%/5%.

## Reproduce

From the repo root, with `research/.venv` built by `bash research/rebuild.sh`:

```sh
research/.venv/bin/python -I -m pytest -q research/test_rule.py      # includes the new collar test
research/.venv/bin/python -I research/partb/b5_collar.py --check     # identity checks, about 15 s
research/.venv/bin/python -I research/partb/b5_collar.py             # every table -> research/out/partb/b5-collar.md and .json, about 4 min
```

`--only grid|alt|robust|monotone|paths|catchup|mechanism` runs one section. The script imports
`research/rule.py` and `research/harness.py` and changes neither.
