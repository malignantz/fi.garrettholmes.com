# B2. Bonds: fixed stock shares and late-life glides

Written 2026-12-31. Part B item B2 of `docs/research/2026-12-31-research-brief.md`. Question: does
holding 10-40% bonds, or gliding into bonds late in life, raise the floor the plan could have held,
make the largest cut smaller, or only lower spending? What may the page tell readers about 100%
stocks?

## Answer in short

- **Bonds did not make the floor more secure.** At best, a 10-30% bond holding raised the highest
  floor that never failed by $800 to $1,700 (2-6%) when the future is as good as the past. With a
  haircut of 1 or 2 points it raised it by up to $1,300 at age 55, and by little or nothing (or
  lowered it) at ages 40 and 65. Spending the same amount less while staying in
  stocks raised it more: in all 24 equal-cost comparisons with 80/20 and 60/40 it had a higher floor,
  no more failures and higher 10th-percentile lifetime spending (table 3).
- **Bonds did make spending smoother.** With 20% bonds the largest one-year cut fell from 65% to 53%
  (age 40, Social Security on), and the 90th-percentile worst cut from 53% to 36%. This held with
  the shock rule switched off as well (39% to 29%).
- **Bonds cost a lot of typical spending.** Median lifetime spending fell by 10% at 80/20 and by 24%
  at 60/40 (age 40, Social Security on; 7-12% and 15-31% across all 18 situations).
  10th-percentile lifetime spending fell too, by 4% and 10%.
- **The two late-life glides were worse than staying in stocks** for the 40- and 55-year-olds: a
  lower highest floor in all 24 cases, as many or more failing start years in 23, usually lower
  spending after 75, and about the same largest cut. For the 65-year-old they amount to holding 10-40% bonds from
  the start and behave like the fixed mixes.
- **Recommendation:** keep the stock share a plain constant input, default 100%. Do not offer a glide
  in version 1 and do not make one the default. Replace the "100% stocks is aggressive" warning with
  the wording under "What the page may say".

## Set-up

The brief's common plan (`research/harness.py`, `make_plan`): $1,000,000, plan to age 100, 60% US and
40% ex-US stocks, floor $30,000 (3%), tilt 1.00, shock rule `cliff` on the nominal basis, signal `us`,
fee 0.10%. Ages 40 (60 years, 81 start years 1881-1961), 55 (45 years, 96 start years) and 65 (35
years, 106 start years). Social Security $1,800 a month from 67 counted at 80% ($17,280 a year), or
none. Haircut 0, 1 and 2 points, subtracted from the whole portfolio's return (bonds included), as
the spec says.

Variants. The stock share `s` is rebalanced every year. The rest is in US 10-year bonds.

| Name | Stock share |
| --- | --- |
| s100 | 100% (today's default) |
| s90, s80, s70, s60 | 90%, 80%, 70%, 60% |
| glide60-75 | 100% to age 60, straight line to 70% at 75, then 70% |
| glide65-80 | 100% to age 65, straight line to 60% at 80, then 60% |

The rule plans with the bond share as the spec says: `rGross = s × rStock + (1 − s) × rBond`, with
`rBond` = 2%. More bonds therefore means a lower planned return and lower spending from the first
year. At today's CAPE values (39.8 and 21.5) the first-year total for a 40-year-old with Social
Security is $46,426 at s100, $43,870 at s80 and $41,407 at s60.

**Sanity check.** The s100 rows reproduce `docs/research/claims-check.md` (fee 0.10% section):
Social Security on, no failures, 25 start years touch the floor (98 floor-years), 10th-percentile
and median lifetime spending $42,765 and $66,166, largest cut 65.3% (1921 start), highest floor
$31,500. Without Social Security, 1906 and 1907 fail and the highest floor is $28,300.

## The bond series and its limits

`usBond` in `src/data/returns.json` is Robert Shiller's real total return on a 10-year US Treasury,
January to January, deflated by CPI (`docs/research/data-construction.md`). It is the only bond
series in the file. From `b2_bonds.py`:

| Period | Bonds, real a year | Total over the period | Bills, real | 60/40 stocks, real |
| --- | --- | --- | --- | --- |
| 1881-2020 | 2.27% | +2,224% | 1.51% | 6.33% |
| 1881-1940 | 3.21% | +567% | 2.96% | 5.41% |
| **1941-1981** | **−1.94%** | **−55%** | −0.51% | 5.57% |
| 1982-2020 | 5.40% | +677% | 1.43% | 8.59% |

- **The 1940s-70s loss.** Bonds bought at the end of 1940 had lost 55% of their real value by the
  end of 1981 and got it back only after 1986. The worst 10 years were −5.0% a year from 1972, the
  worst 20 years −2.25% a year from 1962 and the worst 30 years −1.45% a year from 1940. Any start
  year whose bond years fall in 1941-1981 was hurt by holding bonds. That covers the late lives of
  the 1881-1921 starts (the glides) and most of the lives of the 1940s and 1950s starts.
- **Bonds helped in deflationary crashes and hurt in inflationary ones.** In the ten worst stock
  years, bonds gained in 1931 (+11.9%), 1930, 1937, 1920, 2001, 2002 and 2008 (+14.7%), and lost in
  1917 (−15.0%), 1946 (−13.9%) and 1974 (−7.0%), the three high-inflation years. The correlation of
  yearly bond and stock returns is 0.17 over 1881-2020, 0.39 over 1941-1999 and −0.62 over
  2000-2020.
- **1982-2020 is not repeatable from here.** Most of bonds' 5.4% real return then came from yields
  falling from about 14% to under 1%. The rule assumes 2% real.
- **One country, and a survivor.** The bond series is US only, while the stocks are 60% US and 40%
  ex-US. German, Japanese, French and Italian government bonds lost most of their real value in the
  wars and inflations, and nothing of that is in the backtest. Holding US bonds looked better than a
  random country's bonds would have.
- **Before 1953 there is no traded 10-year yield.** The Federal Reserve's 10-year constant-maturity
  yield starts in April 1953. Earlier values in Shiller's file come from older long-term government
  bond yield series, and the total return is priced from them.

## Results

All tables: fee 0.10%. "Fail" = start years in which spending fell below the floor. "Touch" =
start years touching the floor (total floor-years). "Life" = lifetime average spending per start
year. "Dec1" = first-decade average. "75+" = average spending from age 75 on. "Cut" = largest
one-year fall in actual spending. "Shock/rec" = shock and recovery years per start year. All
measures for all 18 situations are in `research/out/partb/b2-bonds.txt`.

### 1. One situation in full: age 40, Social Security on, haircut 0

| Variant | Highest floor | Fail | Touch (yrs) | Lowest | Life p10 | Life med | Dec1 p10 | Dec1 med | 75+ p10 | Cut max | Cut p90 | Mean abs change | Shock/rec | End median |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| s100 | $31,500 | 0 | 25 (98) | $30,000 | $42,765 | $66,166 | $42,546 | $54,623 | $45,136 | 65.3% | 53.3% | 9.2% | 2.59/0.77 | $286,199 |
| s90 | $32,100 | 0 | 25 (86) | $30,000 | $42,188 | $63,639 | $41,111 | $52,741 | $44,120 | 61.9% | 50.8% | 8.6% | 1.98/0.77 | $278,686 |
| s80 | $32,500 | 0 | 25 (85) | $30,000 | $41,022 | $59,618 | $41,314 | $51,117 | $42,855 | 53.0% | 36.4% | 6.9% | 0.78/0.00 | $253,440 |
| s70 | $32,600 | 0 | 26 (98) | $30,000 | $39,942 | $54,523 | $39,863 | $48,740 | $41,804 | 49.7% | 34.2% | 6.3% | 0.78/0.00 | $214,834 |
| s60 | $32,200 | 0 | 30 (124) | $30,000 | $38,589 | $50,375 | $38,638 | $46,648 | $38,761 | 46.1% | 33.3% | 5.7% | 0.63/0.00 | $188,780 |
| glide60-75 | $31,000 | 0 | 26 (110) | $30,000 | $40,364 | $63,984 | $42,546 | $54,623 | $38,174 | 65.3% | 53.3% | 7.9% | 1.70/0.37 | $250,877 |
| glide65-80 | $30,300 | 0 | 26 (127) | $30,000 | $39,899 | $63,876 | $42,546 | $54,623 | $36,619 | 65.3% | 53.3% | 7.8% | 1.70/0.41 | $265,606 |

### 2. Across the 18 situations

Highest floor that never failed (nearest $100):

| Age | SS | Haircut | s100 | s90 | s80 | s70 | s60 | glide60-75 | glide65-80 |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| 40 | on | 0 | $31,500 | $32,100 | $32,500 | $32,600 | $32,200 | $31,000 | $30,300 |
| 40 | on | 1 | $26,100 | $26,600 | $26,800 | $26,300 | $25,700 | $25,600 | $25,000 |
| 40 | on | 2 | $22,000 | $22,300 | $21,900 | $21,600 | $21,200 | $21,600 | $21,200 |
| 40 | off | 0 | $28,300 | $28,900 | $29,100 | $28,600 | $27,400 | $27,200 | $25,800 |
| 40 | off | 1 | $21,000 | $20,800 | $20,200 | $19,600 | $18,600 | $19,500 | $18,200 |
| 40 | off | 2 | $13,500 | $13,400 | $12,800 | $12,300 | $11,600 | $12,200 | $11,700 |
| 55 | on | 0 | $37,800 | $38,400 | $38,700 | $39,000 | $39,000 | $37,200 | $36,800 |
| 55 | on | 1 | $32,600 | $33,100 | $33,300 | $33,400 | $33,400 | $31,900 | $31,200 |
| 55 | on | 2 | $28,000 | $28,500 | $28,300 | $28,400 | $28,300 | $27,300 | $26,600 |
| 55 | off | 0 | $27,400 | $28,200 | $28,700 | $29,100 | $29,200 | $27,200 | $27,200 |
| 55 | off | 1 | $20,800 | $21,400 | $21,800 | $22,100 | $22,300 | $20,600 | $20,300 |
| 55 | off | 2 | $15,000 | $15,600 | $15,600 | $15,700 | $15,600 | $14,700 | $14,000 |
| 65 | on | 0 | $45,900 | $46,900 | $47,000 | $46,500 | $45,900 | $47,600 | $47,300 |
| 65 | on | 1 | $40,400 | $40,500 | $40,300 | $39,900 | $39,500 | $40,400 | $40,800 |
| 65 | on | 2 | $34,800 | $34,800 | $34,700 | $34,500 | $34,200 | $34,400 | $34,500 |
| 65 | off | 0 | $29,700 | $30,700 | $30,800 | $30,300 | $29,700 | $31,500 | $31,100 |
| 65 | off | 1 | $24,000 | $24,100 | $23,900 | $23,500 | $23,000 | $23,900 | $24,400 |
| 65 | off | 2 | $18,200 | $18,100 | $18,100 | $17,800 | $17,500 | $17,700 | $17,900 |

Start years that fail at the $30,000 floor:

| Age | SS | Haircut | s100 | s90 | s80 | s70 | s60 | glide60-75 | glide65-80 |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| 40 | on | 0 / 1 / 2 | 0 / 11 / 29 | 0 / 12 / 30 | 0 / 11 / 33 | 0 / 14 / 37 | 0 / 17 / 48 | 0 / 14 / 34 | 0 / 14 / 33 |
| 40 | off | 0 / 1 / 2 | 2 / 30 / 44 | 1 / 30 / 46 | 2 / 32 / 55 | 2 / 35 / 67 | 5 / 45 / 71 | 7 / 31 / 49 | 9 / 31 / 48 |
| 55 | on | 0 / 1 / 2 | 0 / 0 / 7 | 0 / 0 / 6 | 0 / 0 / 7 | 0 / 0 / 7 | 0 / 0 / 11 | 0 / 0 / 7 | 0 / 0 / 8 |
| 55 | off | 0 / 1 / 2 | 6 / 33 / 42 | 4 / 33 / 48 | 4 / 35 / 53 | 1 / 38 / 61 | 2 / 44 / 68 | 6 / 33 / 52 | 6 / 32 / 52 |
| 65 | on | 0 / 1 / 2 | 0 / 0 / 0 | 0 / 0 / 0 | 0 / 0 / 0 | 0 / 0 / 0 | 0 / 0 / 0 | 0 / 0 / 0 | 0 / 0 / 0 |
| 65 | off | 0 / 1 / 2 | 1 / 24 / 33 | 0 / 22 / 35 | 0 / 22 / 38 | 0 / 21 / 45 | 1 / 22 / 48 | 0 / 22 / 42 | 0 / 23 / 44 |

Median lifetime spending, and the largest one-year cut (worst / 90th percentile), haircut 0:

| Age | SS | s100 | s80 | s60 | glide60-75 | glide65-80 |
| --- | --- | --- | --- | --- | --- | --- |
| 40 | on | $66,166; 65% / 53% | $59,618; 53% / 36% | $50,375; 46% / 33% | $63,984; 65% / 53% | $63,876; 65% / 53% |
| 40 | off | $61,345; 100% / 55% | $57,268; 100% / 38% | $45,701; 100% / 38% | $60,505; 100% / 62% | $60,109; 100% / 100% |
| 55 | on | $68,475; 69% / 57% | $62,500; 58% / 39% | $55,948; 53% / 37% | $62,602; 68% / 56% | $63,686; 69% / 57% |
| 55 | off | $62,995; 100% / 59% | $55,692; 100% / 39% | $47,102; 60% / 35% | $55,997; 100% / 59% | $55,958; 100% / 62% |
| 65 | on | $80,301; 74% / 62% | $73,953; 64% / 54% | $66,341; 60% / 45% | $70,291; 64% / 54% | $69,777; 71% / 56% |
| 65 | off | $64,366; 72% / 58% | $58,997; 60% / 44% | $50,704; 54% / 36% | $55,286; 60% / 45% | $54,749; 67% / 47% |

A 100% cut means a start year that ran out of money. 10th-percentile lifetime spending falls with
every step from 100/0 to 60/40 in 17 of the 18 situations. The exception (age 40, Social Security on,
haircut 1) has 80/20 $367 above 90/10, still below 100/0 (all tables in `b2-bonds.txt`).

What these show:

- **Floor.** A small bond holding (10-30%) raised the highest floor by $300-1,700 with no haircut,
  at every age. With a haircut of 1-2 points it helped little or hurt; at age 40 without Social
  Security and with a haircut, every bond step lowered it. 40% bonds lowered it or left it level in
  11 of the 18 situations. 60/40 had fewer failing start years than 100/0 in only two situations
  (age 55 without Social Security and no haircut, 2 against 6; age 65 without Social Security,
  haircut 1, 22 against 24) and more in nine. Bonds help some bad start years and hurt
  others. At age 40 without Social Security, 80/20 lifted the worst start year, 1906, from a $25,959
  to a $28,580 lifetime average, but it made 1899 run out of money.
- **Largest cut.** 80/20 made the largest cut 10 to 15 points smaller than 100/0 in every situation
  where neither ran out, and 60/40 made it 14 to 22 points smaller. This is the one bad-case
  measure bonds clearly improve.
- **Median spending.** It fell steadily with each step into bonds: by 2-5% at 90/10, 7-12% at 80/20,
  11-23% at 70/30 and 15-31% at 60/40 across the 18 situations.

### 3. Equal cost: bonds against spending a little less in stocks

The bond mixes protect the floor mainly by planning on a lower return, so they spend less at the
start. The fair comparison is 100% stocks spending the same amount less. `b2_diagnostics.py` finds
the tilt `t` at which 100% stocks has the same median first-decade spending as each mix. (Tilt below
1.00 is only a device here; the page offers 1.00 and up. Lowering the floor's ambition, or entering
a smaller portfolio, does the same job.)

Mix / 100% stocks at tilt t:

| Age | SS | Haircut | Mix | t | Highest floor | Fail | Life p10 | Life median | Cut max |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| 40 | on | 0 | s80 | 0.915 | $32,500 / **$33,500** | 0 / 0 | $41,022 / **$46,882** | $59,618 / **$70,313** | **53.0%** / 64.3% |
| 40 | on | 0 | s60 | 0.816 | $32,200 / **$35,700** | 0 / 0 | $38,589 / **$52,394** | $50,375 / **$78,233** | **46.1%** / 63.0% |
| 40 | on | 1 | s80 | 0.918 | $26,800 / **$28,000** | 11 / **2** | $32,617 / **$35,237** | $47,214 / **$55,981** | **48.9%** / 61.0% |
| 40 | off | 0 | s80 | 0.895 | $29,100 / **$30,500** | 2 / **0** | $36,165 / **$42,487** | $57,268 / **$68,865** | 100% / **63.5%** |
| 40 | off | 1 | s60 | 0.785 | $18,600 / **$25,700** | 45 / **11** | $22,381 / **$28,202** | $33,713 / **$52,747** | 100% / 100% |
| 55 | on | 0 | s80 | 0.933 | $38,700 / **$39,800** | 0 / 0 | $49,349 / **$52,211** | $62,500 / **$72,277** | **58.3%** / 68.6% |
| 55 | off | 0 | s60 | 0.829 | $29,200 / **$32,300** | 2 / **0** | $36,765 / **$42,356** | $47,102 / **$67,430** | **60.0%** / 66.8% |
| 65 | on | 0 | s80 | 0.943 | $47,000 / **$48,200** | 0 / 0 | $57,494 / **$59,820** | $73,953 / **$82,504** | **64.0%** / 74.0% |
| 65 | off | 1 | s80 | 0.923 | $23,900 / **$26,000** | 22 / **11** | $36,391 / **$37,775** | $50,221 / **$56,042** | 100% / 100% |
| 40 | on | 0 | glide60-75 | 1.000 | $31,000 / **$31,500** | 0 / 0 | $40,364 / **$42,765** | $63,984 / **$66,166** | 65.3% / 65.3% |
| 65 | off | 0 | glide60-75 | 0.928 | $31,500 / **$31,900** | 0 / 0 | $40,535 / **$44,033** | $55,286 / **$65,961** | **59.9%** / 71.9% |

Across all 48 equal-cost pairs (4 mixes × 3 ages × SS on/off × haircut 0/1;
`research/out/partb/b2-diagnostics.txt`), 100% stocks at lower spending had a highest floor at least
as high in 47, no more failures in 47, higher 10th-percentile lifetime spending in 46 and higher
median lifetime spending in all 48. The four exceptions are all glides, where the matched tilt is
1.000 or close to it, and all are small: glide65-80 at 65 with Social Security had a highest floor
$100 higher; at 55 without Social Security, haircut 1, it failed in one start year fewer (32 against
33); and at 40 without Social Security, haircut 1, the two glides had 10th-percentile lifetime
spending $143 and $315 higher (with highest floors $1,500 and $2,800 lower). For the fixed 80/20 and 60/40 mixes, stocks won all three
bad-case measures in all 24 pairs. The bond mix had the smaller largest cut in 23 of the 29 pairs
where neither ran out.

**Why.** The diagnostic "plan as stocks" holds the bonds but plans as if `s` = 1. It does worse than
both s100 and the honest mix on every bad-case measure (age 40, SS on, haircut 0: s80 planned as
stocks has a highest floor of $30,800 against $31,500 for s100 and $32,500 for s80). So the bond
mixes' small gain in the floor comes from the lower planned return, not from the bonds. The bonds'
own returns, 4 points a year below stocks, cost more than their steadier path gives back.

### 4. Shock rule off: where the smaller cut comes from

Bonds cut shock years from 2.59 to 0.78 per start year (age 40, SS on), because an 80/20 portfolio
rarely loses 20% in a year. Part of the smaller cut is therefore the shock rule not firing. With the
shock rule off (`b2_diagnostics.py`, section 2), bonds still make cuts smaller:

| Age | SS | Largest cut s100 / s80 / s60 | 90th-percentile cut s100 / s80 / s60 |
| --- | --- | --- | --- |
| 40 | on | 39.0% / 29.4% / 22.7% | 36.2% / 27.4% / 20.1% |
| 55 | on | 35.5% / 27.5% / 21.5% | 31.4% / 24.0% / 19.8% |
| 65 | on | 39.7% / 31.1% / 27.9% | 34.1% / 27.9% / 21.8% |

The smoothing is real, not just a quirk of the trigger. It matters for B1: whatever shock variant is
chosen, a reader with bonds trips it less often.

### 5. The glides

- Ages 40 and 55: the glides spend the same as s100 for the first 20 or 5 years and then less. They
  have a lower highest floor than s100 in all 12 situations each, as many or more failing start
  years in 23 of the 24 cases (more in 13), usually lower spending
  after 75 (age 40, SS on: 10th percentile $38,174 and $36,619 against $45,136), and about the same
  largest cut, because the worst cuts (1931, 1938) come before the glide starts.
- The reason is partly the data: for the 1881-1921 starts the glide years fall in 1941-1981, when
  bonds lost 55% in real terms. It is also the rule: spending after 75 already falls with the
  balance, and the 10-year minimum horizon makes late-life spending react strongly to the balance.
- Age 65: glide60-75 starts at 90% stocks and reaches 70% at 75, so it is a bond holding from the
  start. It raised the highest floor a little (by $1,700 with Social Security and $1,800 without,
  haircut 0), but 100% stocks at equal first-decade spending did as well or better (table 3).

## What the page may say

The page now warns that 100% stocks is aggressive. (The warning is not yet in `src/`; this is a
recommendation for its wording.) The evidence supports telling readers three things: bonds made the
swings smaller; they did not make the floor more secure; and spending a little less did more for
the floor. Suggested wording, beside the stock-share input:

> The backtest holds 100% stocks. With this rule, holding 20-40% US bonds would have made the
> largest one-year cuts in spending smaller (about half of spending instead of two-thirds), but it
> lowered typical lifetime spending by 10-25% and did not make the floor more secure. Spending a
> little less while staying in stocks protected the floor better in the past. Bonds suit you if big
> swings in yearly spending would lead you to sell or give up the plan. Our bond history is the US
> only, and US bonds lost more than half their value after inflation from 1941 to 1981.

On the methodology page: one paragraph with tables 2 and 3 (age 40 rows), the bond series' period
returns, and the limits below.

## Spec and page changes

1. `docs/spec/rule-v1.md` section 10: settle "(research: late-life bond glide)". Version 1 keeps a
   constant stock share, default 1.0, with no glide offered. The engine keeps the glide array (it
   costs nothing and the version 2 sandbox can use it).
2. Section 2 / 3: no change to the formula. Note on the methodology page that the rule plans on a
   lower return when bonds are held, and that this, not the bonds, is where any extra protection
   came from.
3. The stock-share input stays a plain input. If the page shows results for `s` < 1, they come from
   the real bond series (the engine already does this), so the build plan's line "anyone holding
   bonds needs either a bond series in the engine or a plain warning" is met by the engine.
4. Point for B1: bonds trip the shock rule less (2.59 to 0.78 shock years per start year at 80/20).
5. Haircut: the spec applies it to the whole return, bonds included. This is harsh on bonds in the
   1-2 point cases, since a worse future for stocks need not be worse for bonds. It does not change
   the conclusions: even with no haircut, bonds lose the equal-cost comparison.

## Limits of the evidence

- 81 to 106 overlapping start years are two or three independent histories. Differences of a few
  hundred dollars in the highest floor are within the noise.
- The bond result rests on one country's bonds and on one long bond bear market (1941-1981). A
  future with deflationary crashes (like 1931 and 2008) would favour bonds more; a high-inflation one
  (1917, 1946, 1974) less.
- Bonds return 2.27% real over the whole period against the rule's assumed 2%, and 1982-2020's 5.4%
  cannot repeat from today's yields.
- The ex-US stocks keep only markets that survived, which flatters stocks against bonds.
- The test assumes the reader holds 100% stocks through 1931 and 2008 without selling. A reader who
  would sell after a 37% fall is better served by bonds than this table shows; the backtest cannot
  measure that.
- Rebalancing is yearly and costless. Taxes are ignored.

## Reproduce

```sh
research/.venv/bin/python -I research/partb/b2_bonds.py         # tables 1-2, bond facts; about 1.5 minutes
research/.venv/bin/python -I research/partb/b2_diagnostics.py   # tables 3-4, decade check; about 2.5 minutes
```

Output: `research/out/partb/b2-bonds.txt` / `.json` (per-situation tables, the bond facts, then the
across-situation tables of section 2) and `b2-diagnostics.txt` / `.json`.
`b2_bonds.py --quick` skips the highest-floor searches. Both use four worker processes.
