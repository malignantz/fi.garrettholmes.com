# B6: does an age shape raise lifetime utility for the same portfolio?

Written 2027-01-01. The question: real spending tends to fall with age (Blanchett, and the "smile").
Could the rule plan for less at, say, 75 to 85 and give it to 40 to 50, and come out ahead with no
extra money? The ages were an illustration. Nothing here changes the live rule.

Tables: `python3 -I research/partb/b6_age_shape.py`, with `--second`, `--claim` and `--check`.

## Answer

- **From 40, no, not by enough to matter.** The 75–84 to 40–49 move lost 0.2% to 3.8% of lifetime
  spending in the main run (aversion 2). The best falling shape gained about 1%, and only for someone who
  strongly prefers money sooner.
- **From about 65, yes, a little, for one person.** A plan falling 1% a year gained 0.7% to 2.8%. For
  a couple, where either may live long, it was between -0.5% and nothing. A plan that follows the
  odds of being alive, above the floor, did best: 2.0% to 3.8% for one person, 0.4% for a couple.
- **If a falling shape is ever offered, set the floor aside first** and shape only what is above it.
  That removed the extra failed start years in the main run.
- **Two other changes gained a little under every view in most runs**: claiming Social Security at
  70, and holding a smaller reserve for the years past the plan-to age. Together they gained about
  1% from 60 (0.7% to 3.6%), and 0.2% to 1.6% from 40.
- **Recommendation: keep the level default.** No change tested is worth more than a few percent, and
  the sign of the age shapes depends on the reader's tastes.

## Why the early money is so small

Money moved earlier gives up its growth. At a 4% real return, a 20% cut at 75–84 pays for about a 5%
rise at 40–49 (7% at a 3% return, 10% at 2%). To break even in the past, a year at 40–49 had to count
for 3 to 4 times as much as the same spending in a later year after allowing for the odds of being
alive, and 6 to 8 times as much without that.

Survival odds do not close the gap. Of those alive at 40, 57% reach 80 on the 2022 US life table.

The live rule's spending does rise with age in the middle case ($54,800 in the 40s, $80,300 in the
80s), which is a fair reason to ask. But in the worst tenth it is flat ($42,600 and $43,000). The
late extra comes from good markets nobody could count on at 40, and the rule passes those on as they
arrive.

## Method

Each age gets a weight `w`, and the target becomes `W × w_k / Σ w_{k+j}/(1+r)^j`. With every weight at
1 this is the live rule. The floor (except "floor first"), limit on cuts, fees and markets are unchanged.

A **gain** is the equal percentage rise in every year's spending that would make the live rule as
good as the alternative. Utility has constant relative risk aversion of 1.26
([Layard, Mayraz and Nickell 2008](https://eprints.lse.ac.uk/19745)), 2 and 4. The tables use 2.
Survival odds are from the United States Life Tables, 2022 (NVSR 74-2), everyone. "Impatience" means a
year's enjoyment counts that much less for each year it is further away.

## Age 40, $1M, Social Security counted, 81 start years

| Plan | Failed | Lifetime average, worst tenth / middle | Middle, 40s / 80s |
|---|---|---|---|
| Level (live rule) | 0 | $42,265 / $65,986 | $54.8k / $80.3k |
| Falls 0.5% a year | 1 | $39,303 / $61,132 | $58.1k / $66.8k |
| Falls 1% a year | 12 | $36,468 / $57,541 | $61.6k / $54.7k |
| Level, falls 1% from 65 | 2 | $39,253 / $61,492 | $56.4k / $64.4k |
| Smile from 65 | 6 | $38,334 / $60,353 | $56.9k / $58.8k |
| 75–84 down 20%, 40–49 up 5% | 1 | $40,839 / $63,764 | $57.2k / $71.1k |
| Floor first, falls 1% from 65 | 0 | $41,591 / $64,241 | $55.6k / $74.9k |
| Floor first, 75–84 to 40–49 | 0 | $41,809 / $65,212 | $56.0k / $77.4k |
| Rises 1% a year | 0 | $48,824 / $73,718 | $47.8k / $108.9k |

Gains over the live rule, aversion 2:

| How the years are counted | Falls 1% from 65 | 75–84 to 40–49 | Floor first, falls 1% from 65 | Rises 1% |
|---|---|---|---|---|
| Every year the same | -6.6% | -3.8% | -2.6% | +9.2% |
| Odds one person is alive | -1.4% | -2.4% | -0.5% | +1.9% |
| Odds either of two is alive | -2.7% | -3.2% | -1.0% | +4.0% |
| One alive, 2% impatience | +0.1% | -0.9% | +0.1% | -1.6% |
| One alive, 3% impatience | +0.7% | -0.2% | +0.4% | -3.1% |
| One alive, wants 1% less a year from 65 | -0.5% | -1.7% | -0.1% | +0.5% |

Level sits between the two: a patient reader would do better with spending that rises, an impatient
one with spending that falls. That is the case for level as a default.

With returns 1% a year lower, the live rule fails 12 start years, a 1% fall from 65 fails 25, and the
same fall with the floor first fails 13. Start years from 1921 to 1961 were kinder to falling shapes
than those from 1881 to 1920, so the sign also depends on the era. 400 reshuffled pasts (20-year
blocks) gave the same picture as the main run.

## Age 65, 106 start years

No plan below failed. Gains at aversion 2:

| How the years are counted | Falls 1% a year | Floor first, falls 1% | Floor first, follows survival odds (aversion 3) |
|---|---|---|---|
| Every year the same | -4.6% | -2.6% | -6.7% |
| Odds one person is alive | +1.0% | +0.7% | +2.0% |
| Odds either of two is alive | -0.5% | -0.1% | +0.4% |
| One alive, 2% impatience | +2.2% | +1.4% | +3.2% |

The plain 1% fall raised the middle first year from $71,724 to $80,946. Following survival
odds spent the floor or less in 24 start years (1 under the live rule), all after 90. Without the
floor set aside first it failed 33 of 106. From 40 the same shape was worth between -0.6% and +0.7%
when the odds of being alive are counted for one person, and -1.4% for a couple.

## Gains that do not depend on moving money by age

Against claiming at 67 under the live rule, aversion 2. The range covers all eight views.

| Change | From 40 | From 60 | From 60, returns 1% lower |
|---|---|---|---|
| Claim at 62 | -0.3% to +0.1% | -1.6% to -1.2% | -2.5% to -1.8% |
| Claim at 70 | 0.0% to +0.1% | +0.4% to +0.7% | +0.8% to +1.5% |
| Reserve: 5-year shortest horizon, not 10 | +0.1% to +1.8% | +0.3% to +3.2% | +0.3% to +3.2% |
| Both | +0.2% to +1.6% | +0.7% to +3.6% | +1.0% to +4.3% |

- **Claiming at 70** was never a big gain in the past because portfolio returns were high. It did
  more when they were lower, which is when it is needed. It assumes a full retirement age of 67,
  $1,800 a month at 67, and that 80% of the benefit is paid.
- **The reserve.** The rule always plans at least 10 more years, so from 91 it holds money for after
  100. Planning 5 more spends it sooner. Failures did not rise in the main runs, and the middle balance
  at 100 fell from $277k to $130k (from 40). The gain is overstated: nothing here values living past
  100 or money left to others.

## What the research says

Read in full or in the main part:

- [Blanchett 2014](https://www.financialplanningassociation.org/article/journal/MAY14-exploring-retirement-consumption-puzzle):
  real spending fell about 1% a year over ages 60 to 90, in 591 households. It could not separate
  choosing to spend less from having to.
- [IFS 2022, UK](https://ifs.org.uk/sites/default/files/2022-09/IFS-Report-R209-How-does-spending-change-through-retirement.pdf)
  (key findings): spending per person was roughly constant, rising slightly to about 80. It reports a US
  study finding falls of 0.7% to 0.8% a year, but almost none for wealthy and healthy households.
- Milevsky and Huang 2011: the best plan does fall, but slowly at first. At aversion 4 and a 2.5% real
  return, $4.61 per $100 at 65, $4.44 at 75, $3.59 at 90. It sets impatience equal to the return.

Abstract or summary only, because the full text could not be opened:

- [Tharp 2026](https://ideas.repec.org/p/osf/socarx/ctu3g_v1.html): following the same households over
  time, the smile "is not statistically detectable"; a steady fall of about 1% (0% to 2%) fits better.
- Blanchett 2026, through
  [ThinkAdvisor](https://www.thinkadvisor.com/2026/06/30/retiree-spending-doesnt-rise-in-lockstep-with-inflation-blanchett-finds/):
  better-off retirees cut back too, and planning for it could allow a 20% higher starting rate. A higher
  start is paid for by less later, so it is not by itself a gain in utility.
- [Havranek 2015](https://econpapers.repec.org/RePEc:bla:jeurec:v:13:y:2015:i:6:p:1180-1204): estimates
  that imply an aversion of roughly 2.5 to 3.3 for people who own shares (our inference).

No study was found that follows people who stop work at 40. Everything here about 40 to 60 is a model.

## Limits

- One history, with start years that overlap heavily. The reshuffled pasts reuse it.
- Spending is the only thing valued: not money left behind, health costs or care.
- The "wants less" views assume part of the answer. A year under $10,000 counts as $10,000.
- The combination of a smaller reserve and age 70 was chosen after seeing the separate results.
- Not tested: a lifetime annuity bought late in life, which pools the risk of living long instead of
  each reader holding a reserve for it.
