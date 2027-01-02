# B9: is VISTA smooth, and does CAPE let it spend sooner and stay smoother?

Written 2027-01-02. Garrett asked whether VISTA loses on smoothness to Vanguard and Guyton-Klinger (GK),
and whether its valuation reading (CAPE) is what lets it spend more, sooner, and still stay smoother.
No rule changed. Tables: `python3 -I research/partb/b9_smoothness.py`, and `--check`.

## Answer

- **Yes, VISTA loses on smoothness** to both, on every measure. It is smoother than VPW.
- **CAPE makes VISTA smoother than it would otherwise be.** It does not make it smoother than the others.
- **CAPE is not why VISTA spends sooner.** With CAPE off and the same average assumed return, spending by
  70 was 1% lower on the record, level in reshuffled history and 1% higher from 65. The early spending
  comes from spreading the whole portfolio, and Social Security to come, over the years left.
- **CAPE did not prevent failures**, as B3 also found.
- **The dislike of cuts narrows VISTA's lead but does not remove it, if people get used to a cut within
  a year.** If a cut hurts three times over, or the old level is missed for years, Vanguard draws level
  or wins.

## Smoothness: age 40, $1M, $30,000 floor, Social Security counted, 81 start years

Medians over start years, after inflation, each ranked on its own.

| Strategy | First year | Spent by 70 | Average yearly change | Cuts over 10% | Largest one-year cut | Largest fall from a peak | Years below the first | Lowest, any start | Failed |
|---|---|---|---|---|---|---|---|---|---|
| VISTA | $52,235 | $1.87m | 7.7% | 8 | 25% | 52% | 12 | $30,000 | 0 |
| VISTA, CAPE off | $52,834 | $1.85m | 9.1% | 10 | 25% | 55% | 16 | $30,000 | 0 |
| Vanguard 4% | $40,000 | $1.59m | 3.9% | 0 | 2.5% | 20% | 3 | $25,266 | 0 |
| Vanguard, VISTA's first year | $52,235 | $1.75m | 3.5% | 0 | 2.5% | 38% | 15 | $17,280 | 33 |
| GK 4% | $40,000 | $1.55m | 5.3% | 2 | 16% | 32% | 6 | $17,238 | 0 |
| GK, VISTA's first year | $52,235 | $1.72m | 4.7% | 3 | 20% | 41% | 11 | $18,233 | 0 |
| VPW | $50,313 | $1.79m | 11.3% | 12 | 34% | 62% | 11 | $15,207 | 0 |
| Fixed 4% | $40,000 | $1.25m | 0.7% | 0 | 0% | 0% | 0 | $17,280 | 13 |

Smoother strategies can start as high as VISTA, at a price. Vanguard then ran short in 33 of 81 start
years. GK did not, but its worst year was $18,233 and it still spent less by 70.

"CAPE off" gives VISTA 4.90% before fees every year, the average it used over the record. A constant that
matches the median first year instead (4.82%) gives the same picture. Without the limit on cuts, CAPE
lowers the largest cut in the median start year from 28% to 25%.

## Does it still pay once cuts hurt?

Each dollar a year falls below what the person is used to takes away extra dollars of enjoyment. "1 extra"
makes a fall count twice, which is about what the evidence on income suggests. Gain over VISTA at
aversion 2 (minus: VISTA did better):

| How a fall is felt | Vanguard, one person | GK, one person | VPW, one person | CAPE off, one person | Vanguard, couple | GK, couple | Vanguard, every year equal | GK, every year equal |
|---|---|---|---|---|---|---|---|---|
| No worse than the lower spending | -8.8% | -11.8% | -0.3% | -0.3% | -6.6% | -8.5% | -0.2% | +1.4% |
| 1 extra, used to it in a year | -5.6% | -9.7% | -5.2% | -1.8% | -3.2% | -6.2% | +4.0% | +4.5% |
| 2 extra, used to it in a year | +0.5% | -6.1% | -13.1% | -5.1% | +3.1% | -2.2% | +11.7% | +10.1% |
| 1 extra, half used to it in 3 years | -0.4% | -10.6% | -8.8% | -2.5% | +2.1% | -6.9% | +12.1% | +6.5% |
| 2 extra, half used to it in 3 years | +18.0% | -0.9% | -9.0% | -6.8% | +21.4% | +3.8% | +41.5% | +26.6% |

One person and a couple are weighed by the odds that the person, or either of two, is alive. At one
person's odds and aversion 1.26, 1 extra gives Vanguard -5.5% and GK -5.7%. With returns 1% a year lower
the first two rows are -3.7% and -0.6% for Vanguard, and -9.0% and -7.5% for GK (one person).

CAPE's worth in this measure is small (0.3%) until cuts hurt in their own right, then about 2% to 7%.

## Can you budget on it?

Garrett's point on reading the first draft: cuts sting, and a budget has to work in the worst year. VPW's
gain over VISTA at aversion 2, in the same order as the rows above: -0.3%, -5.2%, -13.1%, -8.8%, -9.0% for
one person, and +1.5%, -3.3%, -11.4%, -6.9%, -7.8% for a couple. So VPW is level only if a cut hurts no more than
the lower spending itself. With every year equal and a fall counting twice it is still level (+0.3%).

Start years, of 81, with any year below each level (age 40, no change to returns):

| | Below $30,000 | Below $25,000 | Below $20,000 | Lowest in the typical start year | Lowest of all |
|---|---|---|---|---|---|
| VISTA | 0 | 0 | 0 | $36,115 | $30,000 |
| Vanguard 4% | 12 | 0 | 0 | $38,309 | $25,266 |
| GK 4% | 34 | 23 | 11 | $32,800 | $17,238 |
| VPW | 37 | 25 | 18 | $32,202 | $15,207 |

Two cautions. VISTA's zero is by design: $30,000 is a base the record could carry. With returns 1% a year
lower, VISTA fell below it in 12 start years, typically first at 86 and down to Social Security alone;
Vanguard did in 24, GK in 43 and VPW in 52, mostly in their 50s. And most low spells were short: VPW's
typical one totalled 5 years under $30,000.

The page counts against its own worked-out base, so its counts are a little higher.

## Evidence on cuts

- **A fall in income is felt about twice as strongly as an equal rise**, in German and UK panels
  ([Boyce and others 2013](https://www.stir.ac.uk/research/hub/file/670973); full text). Household income,
  not spending, and not retirees in particular. National downturns show a similar pattern
  ([De Neve and others 2018](https://eprints.whiterose.ac.uk/113532); full text).
- **Habit looks weak at household level**: about 0.1 in household data against 0.6 in national data, across
  69 studies ([Havranek, Rusnak and Sokolova](https://econpapers.repec.org/RePEc:fau:wpaper:wp2015_15); abstract).
- **People adapt, at least to rises**: about 65% of income's effect on happiness faded within four years
  in Germany ([Di Tella, Haisken-De New and MacCulloch](https://www.nber.org/papers/w13159); search summary
  only). Whether falls fade as fast is not confirmed.
- **Many expect to cope.** Of 1,500 US savers aged 50 to 70, 85% said a 20% fall in spending would be
  something they could accommodate or less; 15% said substantial or devastating
  ([Blanchett 2023](https://rpc.cfainstitute.org/blogs/enterprising-investor/2023/redefining-the-retirement-income-goal)).
  A one-time, imagined cut.
- **Against spending early: many people prefer improving sequences.** 83% preferred pay rising from
  $23,000 to $27,000 over the same pay falling (Loewenstein and Sicherman 1991; search summary only).
- We found no direct test of steady lower income against higher variable income among retirees.

## The case for VISTA, and against it

**For.** More spent while most people are alive and active. The highest worst year of the five on the
record. Steadier than amortizing without CAPE, and than VPW. Plans to spend the money, not to leave it.

**Against.** Bumpier than Vanguard and GK. Lower typical lifetime total than Vanguard, GK and VPW. Least left
for late care or heirs. Its lead depends on weighing late years by the odds of being alive, and on cuts not
hurting much more than the evidence suggests. Less margin: with returns 1% a year lower it missed its floor in
12 of 81 start years, where Vanguard and GK from 4% never ran short. VPW is about level only if cuts hurt
no more than lower spending.

**How to tell it.** These studies were used to test and explain VISTA. It was not derived from them.

## Limits

- The size and length of the hurt are assumptions around one finding about income.
- A year felt as less than $10,000 counts as $10,000, which softens the strongest settings.
- The page's base is the worked-out one, not the $30,000 here, so its figures differ slightly.
- One market history, overlapping start years.
