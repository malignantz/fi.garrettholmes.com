# Change log

Versions of the withdrawal rule (`RULE_VERSION` in `src/engine/VERSION.ts`). The rule is defined in
`docs/spec/rule-v1.md`. Saved plans and links carry the version they were made with. A change that
can move a number on the page gets a new version and an entry here.

## 1.3.0 — 2027-01-01

**The rule no longer spends money that has not arrived yet.** Total wealth counts Social Security,
pensions and one-off amounts from the first year. With a small portfolio, that made the rule spend the
portfolio down to nothing before the income began, so no amount of fixed costs would have been paid in
every past start year. The year's total is now also held to what there is, or what arrives in time,
spread over the years until the next money arrives (section 6 of the spec).

Default plan with other ages and portfolios (Social Security of $1,800 a month at 67, 80% counted),
before (1.2.0) and after (1.3.0):

| Age, portfolio | Base | This year's total | Largest one-year cut | Median lifetime average |
| --- | --- | --- | --- | --- |
| 40, $150,000 | $0 → $3,900 | $11,172 → $8,778 | 100% → 33% | $13,944 → $14,733 |
| 40, $300,000 | $0 → $8,100 | $17,478, the same | 100% → 33% | $21,752 → $21,756 |
| 40, $400,000 | $0 → $12,400 | $21,682, the same | 100% → 28% | $27,440, the same |
| 40, $500,000 and up | the same | the same | the same | the same |
| 50, $300,000 | $0 → $10,000 | $20,846, the same | 100% → 25% | $23,403, the same |
| 55, $250,000 | $0 → $11,400 | $20,997, the same | 100% → 25% | $22,522 → $22,534 |
| 60, $100,000 | $0 → $6,700 | $16,893 → $15,994 | 100% → 31% | $17,087 → $17,234 |
| 60, $150,000 | $700 → $11,200 | $19,301, the same | 95% → 25% | $20,022, the same |

The "before" cuts are start years in which the money ran out while the benefit was still to come. A
large amount far ahead changes most: $5,000,000 due in 14 years raised the default plan's first year to
$169,283 and failed in all 81 start years; it is now $90,717 and none failed. Plans with no income still
to come do not change.

## 1.2.0 — 2027-01-01

**The base is the most you could commit to fixed costs, worked out for you.** The page no longer asks
for a floor. It works out the largest yearly amount, rising with inflation, that would have been paid
in every past start year tested, and calls that the base: the limit for costs that cannot be cut,
such as housing, food, insurance and transport. The base stays at that amount every year; it used to
start at 3% of the portfolio and grow up to 4% a year. The bonus is the rest of the year's total. A
reader can still type a figure of their own, and a January check-in carries last year's base forward.

Default plan ($1,000,000, age 40 to 100, fee 0.10%, shock rule off; 81 start years 1881-1961), before
(1.1.0) and after (1.2.0):

| | 1.1.0 | 1.2.0 |
| --- | --- | --- |
| Base in the first year | $30,000 | $31,500 |
| Base in later years | up to 4% a year higher | the same amount |
| Failing start years | none | none |
| Start years in which the bonus fell to nothing at least once | not reported | 25 |
| Largest one-year cut, shock rule off | 25.0% | 25.0% |
| Largest one-year cut, gradual shock rule on | 48.9% | 83.2% |

The split itself moves no money: with the shock rule off (the default), the same floor gives the same
spending as 1.1.0. With it on, a shock year now pays only the level base, so the cut is much deeper.
The worked-out amount has no margin in it. If returns had run one point a year lower it would have
been $26,100. Plans with a typed floor keep it.

## 2027-01-01, still 1.1.0: income that does not rise with inflation

Each row of other income now has a "Rises with inflation" switch, on by default. Switched off, the row
pays the same dollars every year, so it buys less each year: past start years use the inflation of
their own years, and looking ahead the page assumes 2.5% a year, which the reader can change. Nothing
moves for a plan that leaves the switch on, and every earlier reference case is unchanged, so the
version stays 1.1.0 and older plans and links open without a notice.

## 1.1.0 — 2026-12-31

**A limit on cuts, on by default.** From the second year, planned spending may not fall more than 25%
below last year's planned spending, after inflation. Rises are not capped. The floor still wins
upward, the limit never holds spending above the money the portfolio and the year's income hold, and
the first year (and this year's figure in Explore) pays the plain target. With the shock rule on, the
shock rule still acts after the limit, so its own cut is not stopped. The page offers the limit on or
off, from 5% to 50%, and warns below 10%: research B5 found tight limits made this rule fail.
January mode asks for last year's planned spending (pre-filled from the yearly log); without it the
limit cannot apply that year.

Default plan ($1,000,000, age 40 to 100, $30,000 floor, fee 0.10%, shock rule off; 81 start years
1881-1961), before (1.0.0) and after (1.1.0):

| | 1.0.0 | 1.1.0 |
| --- | --- | --- |
| This year's figure | $46,426 | $46,426 (unchanged: the limit needs a last year) |
| Failing start years, with / without Social Security | none / 1906, 1907 | none / 1906, 1907 |
| Highest floor that never failed, with / without Social Security | $31,500 / $28,300 | $31,500 / $28,300 |
| Largest one-year cut | 39.0% (1951 start, 2009) | 25.0% (first in the 1881 start, 1932) |
| 90th percentile of each start year's worst cut | 36.2% | 25.0% |
| Largest cut in a year still paid, no Social Security | 43.4% | 25.0% |
| Median balance left at 100 | $281,762 | $276,545 |
| Lifetime spending, 10th percentile / median | $42,265 / $65,986 | $42,265 / $65,986 |
| Portfolio needed for a $30,000 floor | $945,000 | $945,000 |

"Never failed" means in these overlapping past start years only, with Social Security counted at 80%.
With the limit switched off the page reproduces 1.0.0's figures. Plans and links made under 1.0.0
open with the limit on and a one-time notice saying what changed. Also: the largest one-year cut now
breaks ties (falls within 1e-9) in favour of the earliest start year, in both implementations.

## 1.0.0 — 2026-12-31

First public version.

The rule in five lines:

- Each January, work out the year's total: today's portfolio plus the present value of Social
  Security and other income, paid out evenly over the years left (at least ten) at an assumed
  return set from current stock valuations, less fees.
- Split it into a base and a bonus. The base starts at the floor (3% of the portfolio by default),
  grows up to 4% a year after inflation while it stays under two-thirds of the total, and falls only
  if the total falls below it.
- The bonus is the rest of the total. It rises and falls with the portfolio.
- A year fails only if the floor cannot be paid.
- An optional shock rule, off by default, holds back part or all of the bonus in the year after a
  bad market year.

Differences from the original build plan that change results:

- **Fees come off the assumed return** as well as off every simulated year's return. With the
  default 0.10% fee this lowers the first-year figure by about 1.5%.
- **The shock rule is off by default.** In the past it raised the highest floor a plan could carry
  by a few hundred dollars a year at most and made the worst one-year cut deeper (39% without it in
  the default plan, 49% with it as `graduated`, 65% as the plan's all-or-nothing form). Switched on,
  it is `graduated`: the share of the bonus paid falls in a straight line from all of it after a 10%
  fall to none after a 30% fall, and half the bonus is paid the year after a fall of 30% or more.
  The plan's all-or-nothing form remains as an option.
- **The comparison rules have written definitions** (`docs/research/comparison-rules.md`): one
  shared 4% starting rate for fixed, Vanguard dynamic spending and Guyton-Klinger; Guyton-Klinger as
  in the 2006 paper, with no cap on the inflation adjustment; VPW as in the Bogleheads worksheet,
  worked out to age 100 and capped at 10% a year; Vanguard with a 5% ceiling and a 2.5% floor.
- **The pre-filled valuation readings are dated December 2026**: US CAPE 38.33 (Shiller, December
  2026) and ex-US CAPE 19.12 (Siblis Research, end of November 2026), in place of the plan's 39.8
  and 21.5. They give an assumed real stock return of 4.04% before fees.
