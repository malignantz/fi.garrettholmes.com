# B8: which strategy gives the most enjoyment for the same portfolio, once age is counted?

Written 2027-01-01. The question: Guyton-Klinger (GK) ends with more spending in total and more left
over than VISTA, but the extra comes after 80. What does the evidence say about the value of a dollar
by age, and about experiences that keep paying back? No rule changed.

Tables: `python3 -I research/partb/b8_strategy_utility.py`, with `--caps` and `--check`.

## Answer

- **VISTA beats GK at 4% once the odds of being alive are counted**: by 8%, 12% or 19% of every year's
  spending (aversion 1.26, 2, 4). Less enjoyment after 70, and memories, widen the gap.
- **If every year to 100 counts the same, GK is ahead** by 9% at aversion 1.26 and 1% at aversion 2, and
  behind by 12% at aversion 4. So the case against GK rests on not everyone living to 100.
- **For a couple, where either may live long, the gap is smaller**: 4%, 9% and 17%.
- **Starting GK higher helps.** At 5% it trails by 4%, 7% and 13% for one person.
- **VPW is VISTA's real rival, not GK.** It is 2.5% ahead at aversion 1.26, level at 2, and 9% behind at
  4. Its worst year was $15,207, against VISTA's $30,000 floor.
- The size of a memory payoff is **not measured anywhere we found**. The answer does not depend on it.

## Results: age 40, $1M, Social Security counted, 81 start years

Medians over start years, each ranked on its own. "While alive" weighs each year by one person's odds
of being alive.

| Strategy | First year | Spent by 70 | Total to 100 | Spent while alive | Lowest year, any start | Balance at 83 |
|---|---|---|---|---|---|---|
| VISTA | $52,235 | $1.87m | $3.96m | $2.58m | $30,000 | $0.67m |
| GK 4% | $40,000 | $1.55m | $4.83m | $2.59m | $17,238 | $2.69m |
| GK 5% | $50,000 | $1.67m | $4.32m | $2.59m | $19,392 | $1.65m |
| Vanguard 4% | $40,000 | $1.59m | $4.21m | $2.55m | $25,266 | $2.24m |
| Fixed 4% | $40,000 | $1.25m | $2.97m | $1.86m | $17,280 | $3.15m |
| VPW | $50,313 | $1.79m | $4.25m | $2.75m | $15,207 | $0.86m |

83 is the first age that fewer than half of those alive at 40 reach.

Gain over VISTA, aversion 2 (minus: VISTA did better):

| What counts | GK 4% | GK 5% | Vanguard 4% | VPW |
|---|---|---|---|---|
| Every year to 100 the same | +1.4% | +2.5% | -0.2% | +4.7% |
| Odds either of two is alive | -8.5% | -4.5% | -6.6% | +1.5% |
| Odds one person is alive | -11.8% | -6.5% | -8.8% | -0.3% |
| Alive, enjoys 3% less a year from 70 | -13.9% | -7.9% | -10.2% | -1.5% |
| Alive, memories 5% a year, fading 5% | -14.0% | -7.8% | -10.4% | -1.6% |
| Alive, memories 10% a year, no fade | -17.5% | -9.5% | -13.1% | -3.5% |
| Only the years before 70 | -21.5% | -13.4% | -15.9% | -7.0% |

Returns 1% a year lower: GK 4% is +8.8% with every year equal and -9.0% with one person's odds.
Reshuffled history: +1.5% and -12.0%. From 65, GK 4% is behind under every view.

## Evidence used

- **A dollar is worth less the more is spent.** Aversion 1.26
  ([Layard, Mayraz and Nickell 2008](https://eprints.lse.ac.uk/19745)) and 1.61
  ([Acland 2023](https://www.cambridge.org/core/product/D94D3809CDAB8437BCCB366D30337A6F/core-reader)).
- **Activity slows from about 70.** A Swedish study of 1,398 people over 17 years found all three kinds
  of leisure activity fell faster after about 70
  ([Finkel, Andel and Pedersen 2018](https://pmc.ncbi.nlm.nih.gov/articles/PMC6890525); read through
  search, the page refused us). US households with any travel spending: about 30% at 55–64, 29% at
  65–74, 18% at 75 and over (Social Security Administration, Expenditures of the Aged Chartbook 2015).
  Disability: 12.6% at 35–64, 24.3% at 65–74, 45.9% at 75 and over
  ([2022 ACS](https://www.census.gov/content/dam/Census/library/visualizations/2024/comm/disability-status-by-age.pdf)).
  The last two compare different people, not the same people over time.
- **Whether poor health lowers the value of spending is disputed.** US work found about 11% less for one
  standard deviation more chronic disease
  ([Finkelstein, Luttmer and Notowidigdo](https://www.nber.org/papers/w14089)). European work found
  [the opposite for physical decline](https://link.springer.com/article/10.1007/s40797-022-00208-0),
  and care can make a late dollar worth more.
- **Memories are modelled, not measured.** Economists have written the idea down, but we found no
  estimate of a yearly payoff or its fade. One study of 1,530 Dutch adults found most travellers no
  happier after a holiday than people who stayed home
  ([Nawijn and others 2010](https://pmc.ncbi.nlm.nih.gov/articles/PMC2837207/)).

## Does happiness top out near $100,000 at 85?

Asked by Garrett after the first version. Tables: `--caps`.

**Evidence.** The direction is supported. The $100,000 figure at 85 is not: we found no study that
measures a ceiling at that age.

- The best-known "no ceiling" result leaves retirees out. It studied 33,391 employed US adults aged 18
  to 65, median age 33: happiness kept rising with income, except for the least happy 15%, where it
  levelled off at about $100,000 of household income before tax
  ([Killingsworth, Kahneman and Mellers 2023](https://andrewmbailey.com/money/readings/killingsworth.pdf)).
- A worldwide study put the ceiling at $95,000 for how people rate their lives and $60,000 to $75,000
  for day-to-day feeling, later in richer regions
  ([Jebb and others 2018](https://www.nature.com/articles/s41562-017-0277-0)). A reanalysis of the same
  data found none (search summary only).
- In Europe, income's effect was almost flat above middle incomes for older people
  ([Toshkov 2021](https://link.springer.com/article/10.1007/s10902-021-00445-7); search summary only).
- In Germany, lasting income gains had no measurable long-run link to life satisfaction among older people
  ([SOEP, 1993-2023](https://www.diw.de/de/diw_01.c.1022425.de/s_16291.html); summary page).
- In the US, people spend less at older ages while feeling less constrained and more satisfied with their
  finances, as enjoyment of several activities falls. Close to 20% of those over 80 were still not
  satisfied ([Rohwedder, Hurd and Hudomiet 2022](https://www.nber.org/papers/w30460); abstract).

These measure income, mostly before tax and in older dollars. The model measures spending in today's.

**Model.** From 80 on, a year's spending above the cap adds nothing. Gain over VISTA, aversion 2:

| Cap from 80 | GK 4%, every year equal | GK 4%, one person's odds | VPW, every year equal | VPW, one person's odds |
|---|---|---|---|---|
| None | +1.4% | -11.8% | +4.7% | -0.3% |
| $150,000 | -0.2% | -12.2% | +4.6% | -0.4% |
| $100,000 | -2.2% | -12.7% | +4.4% | -0.6% |
| $75,000 | -4.5% | -13.2% | +3.7% | -0.9% |
| $60,000 | -7.1% | -13.9% | +2.5% | -1.3% |

- **A $100,000 cap removes GK's lead when every year counts the same** at aversion 2. At 1.26 the lead
  shrinks from 9.1% to 1.4%, and a $75,000 cap turns it to -1.9%.
- **Once survival odds count, the cap moves little** (about 1 point at aversion 2, 2 at 1.26, none at 4).
  Diminishing value and survival odds had already discounted that money.
- GK 4% spends more than $100,000 in 57% of its years at 80 and over, weighed by survival odds, against
  35% for VISTA. That excess is 10% of GK's lifetime spending and 4% of VISTA's.
- A cap counts care costs as worth nothing, which is wrong for anyone who needs paid care late in life.

**Conclusion.** Leave the cap out of the site. It would put an unmeasured number in front of readers and
does not change the ranking once survival odds count.

## Limits

- The health and memory sizes are assumptions, set wide on purpose.
- Money left at death counts for nothing here. Anyone who values leaving money, or wants a reserve for
  care, should rate GK higher than these tables do.
- VISTA's $30,000 floor is the default plan's and was met in every start year on the record. It was
  not met with returns 1% lower or in reshuffled history.
- The start years overlap. They are a handful of independent eras.
