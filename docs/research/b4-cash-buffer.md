# B4. Cash buffer beside the portfolio

Written 2026-12-31. Part B item B4 of `docs/research/2026-12-31-research-brief.md`. The build plan's
"buffer check" tells the reader to spend a T-bill buffer when stocks are more than 10% below their
peak. The plan never defines, sizes or tests that buffer (`docs/plans/2026-12-31-plan-assessment.md`,
item 7). This test decides what the page may honestly say about it.

## Answer in short

- **The buffer did almost nothing.** The brief's version (two years of the floor, $60,000 on
  $1,000,000, in bills, spent when the balance is more than 10% below its peak) moved the highest
  floor that never failed by $0 to $300, with a median of $200. It changed failing start years in
  one of 18 situations (one fewer), moved 10th-percentile lifetime spending by −0.2% to +1.9%, and
  made the largest one-year cut 1 to 2 points smaller.
- **It does little because it is spent at once and then sits empty.** A retiree's balance is below
  its earlier peak most of the time, because withdrawals pull it down. With the brief's trigger the
  check fires in 46 of 60 years. The buffer is first spent in year 3 (median), holds money in only
  25% of years and is refilled about twice in 60 years. After the first dip the plan is simply
  100% stocks.
- **Cash that sits unspent costs a lot.** The same $60,000 held in bills and never spent (except to
  avoid running out) lowered the highest floor by a median of $3,100, and by up to $7,100. It
  added failing start years in 14 of 18 situations, because bills earned about 5 points a year less
  than stocks. A trigger that refills often (the stock index) keeps cash idle for longer and was worse
  than no buffer: median highest floor −$1,000, more failures in 10 of 18 situations.
- **Recommendation:** do not show the buffer check as advice in version 1. Drop it from the page
  (the engine's `bufferCheck` can stay unused). Say on the methodology page what was tested and found,
  in the words under "What the page may say".

## The buffer, defined

`research/partb/b4_buffer.py` adds a buffer to the combined rule without changing the rule. With a
zero buffer its loop reproduces `rule.simulate_combined` exactly (checked on 102,840 rows,
`--check`).

| Part | Definition |
| --- | --- |
| Size | `size` years of the floor F, in today's dollars (1, 2, 3 or 5; 2 is the brief's), or 2 years of last year's base (`unit=base`; it starts at F because the first base is F) |
| Funding | Carved from the same $1,000,000. With 2 years of floor: $60,000 cash and $940,000 invested (100% stocks, 60/40 US/ex-US, fee 0.10% and haircut as usual) |
| Return | The data file's `bill` series (JST US short rate deflated by CPI), or 0% real (`cash 0%`). No fee and no haircut on the buffer |
| What the rule sees | `counted` (default): the rule's balance is invested plus buffer, as if the reader enters everything they own, so the buffer changes only where the money sits and what it earns. `outside`: the rule plans on the invested part only and the buffer is extra |
| Trigger, tested each January before the withdrawal | `balance-real` (the brief's): the invested balance is more than 10% below its highest earlier January balance since retiring, in today's dollars. `balance-nominal`: the same in dollars of the day, as a statement shows it. `index-nominal`: the 60/40 stock total-return index (before fees) is more than 10% below its highest earlier January level, with history from 1871, which is what "stocks are 10% below their peak" means in the news. `never`: a control, with the buffer held and never spent |
| Spending | In a triggered year the withdrawal comes from the buffer first, then the portfolio. In any year, if the portfolio cannot pay, the buffer pays the rest (no one would fail with cash in hand) |
| Refill | When the trigger's measure is at or above its earlier peak, the buffer is topped up to its target from the portfolio before the decision. The balance triggers record the peak after the refill, so a refill does not set off the next trigger |
| Year 0 | The balance triggers cannot fire (no earlier balance). The index trigger can: a 1930 retiree already sees stocks below the 1929 high |
| Highest floor | Found by bisection as in `rule.highest_floor`; the buffer follows the floor (2 × F) |
| Shock rule | Tests the invested portfolio's return, as a statement would show it |

The `bill` series is not a Treasury bill before the 1920s: JST's US short rate is a flat 6% nominal
in the 1870s (`data-construction.md`). Real bills returned 2.96% a year over 1881-1940, −0.51% over
1941-1981 and 1.43% over 1982-2020. At 0% real instead, the results barely change (table 1).

## Set-up

The brief's common plan as in B2: $1,000,000, plan to 100, floor $30,000, 100% stocks, shock rule
`cliff` nominal, fee 0.10%. Ages 40, 55 and 65 (81, 96 and 106 start years), Social Security
$1,800 a month at 67 counted at 80% or none, haircut 0, 1 and 2 points.

**Sanity check.** The `none` rows reproduce `claims-check.md` (fee 0.10%): with Social Security no
failures, 25 start years touching the floor (98 floor-years), 10th-percentile and median lifetime
spending $42,765 and $66,166, largest cut 65.3%, highest floor $31,500. Without Social Security,
2 failures and a highest floor of $28,300.

## Results

### 1. One situation in full: age 40, Social Security on, haircut 0

"Trigger / paid / refill" are years per start year in which the trigger is on, the buffer pays
something, and the buffer is refilled. For `none` the trigger column shows how often the brief's
check would fire with no buffer at all.

| Variant | Highest floor | Fail | Touch (yrs) | Life p10 | Life med | Dec1 p10 | Dec1 med | Cut max | Cut p90 | End median | Trigger / paid / refill | Buffer share of withdrawals |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| none | $31,500 | 0 | 25 (98) | $42,765 | $66,166 | $42,546 | $54,623 | 65.3% | 53.3% | $286,199 | 48.2 / 0 / 0 | 0% |
| 1 year | $31,700 | 0 | 24 (94) | $42,862 | $66,267 | $42,548 | $54,557 | 64.5% | 53.3% | $284,865 | 47.3 / 2.8 / 2.0 | 2.4% |
| **2 years (brief)** | **$31,700** | 0 | 24 (93) | **$43,087** | $65,858 | $42,810 | $54,417 | **63.6%** | 53.0% | $283,371 | 46.4 / 4.1 / 2.4 | 5.2% |
| 3 years | $31,700 | 0 | 24 (90) | $42,630 | $65,806 | $43,096 | $54,472 | 62.6% | 52.8% | $294,871 | 45.8 / 5.3 / 2.7 | 7.7% |
| 5 years | $31,600 | 0 | 25 (100) | $42,194 | $65,411 | $43,598 | $54,149 | 61.4% | 52.0% | $296,154 | 45.0 / 7.8 / 2.7 | 12.0% |
| 2 years of base | $31,700 | 0 | 24 (93) | $43,080 | $65,663 | $42,810 | $54,426 | 63.6% | 53.0% | $285,707 | 46.1 / 5.0 / 4.6 | 7.0% |
| 2 years, cash at 0% real | $31,600 | 0 | 24 (93) | $42,561 | $64,495 | $43,335 | $54,235 | 63.3% | 52.6% | $279,430 | 46.6 / 4.0 / 2.1 | 5.1% |
| 2 years, nominal balance trigger | $32,000 | 0 | 24 (86) | $43,581 | $65,174 | $42,444 | $54,998 | 63.6% | 53.0% | $278,099 | 33.6 / 7.0 / 5.2 | 9.4% |
| 2 years, index trigger | $29,800 | 1 | 24 (127) | $40,003 | $62,040 | $42,574 | $54,518 | 64.3% | 53.2% | $195,871 | 13.0 / 8.3 / 10.4 | 9.1% |
| 5 years, index trigger | $23,900 | 17 | 41 (493) | $34,561 | $54,014 | $42,363 | $54,118 | 62.9% | 52.8% | $108,656 | 13.0 / 16.3 / 8.4 | 19.0% |
| 2 years, never spent | $25,500 | 13 | 38 (418) | $36,271 | $58,610 | $42,353 | $54,268 | 63.6% | 52.0% | $143,423 | 0 / 2.9 / 0 | 1.9% |
| 2 years, outside the plan | $32,200 | 0 | 24 (80) | $43,766 | $67,760 | $42,165 | $52,445 | 63.5% | 51.9% | $306,306 | 46.0 / 4.3 / 2.5 | 5.2% |
| 2 years, outside, never spent | $30,100 | 0 | 26 (191) | $39,641 | $62,398 | $40,502 | $51,608 | 63.2% | 51.1% | $429,914 | 0 / 0 / 0 | 0% |

("Never spent" still pays 2.9 years per start year: those are the last-resort years after the
portfolio is empty.)

### 2. Highest floor (failing start years) across the 18 situations

| Age | SS | Haircut | none | 2 years (brief) | 5 years | 2 years, nominal balance | 2 years, index | 2 years, never spent | 2 years, outside |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| 40 | on | 0 | $31,500 (0) | $31,700 (0) | $31,600 (0) | $32,000 (0) | $29,800 (1) | $25,500 (13) | $32,200 (0) |
| 40 | on | 1 | $26,100 (11) | $26,300 (11) | $26,300 (12) | $26,500 (10) | $24,200 (17) | $20,900 (26) | $26,600 (10) |
| 40 | on | 2 | $22,000 (29) | $22,200 (29) | $22,200 (27) | $22,200 (27) | $20,200 (33) | $19,100 (40) | $22,300 (27) |
| 40 | off | 0 | $28,300 (2) | $28,500 (2) | $28,500 (2) | $28,800 (1) | $27,100 (9) | $23,900 (22) | $29,000 (1) |
| 40 | off | 1 | $21,000 (30) | $21,200 (29) | $20,700 (29) | $21,200 (29) | $19,000 (32) | $16,300 (39) | $21,600 (27) |
| 40 | off | 2 | $13,500 (44) | $13,600 (44) | $13,600 (43) | $13,700 (45) | $11,900 (46) | $10,300 (49) | $13,700 (44) |
| 55 | on | 0 | $37,800 (0) | $37,900 (0) | $38,000 (0) | $39,400 (0) | $36,100 (0) | $30,700 (0) | $38,400 (0) |
| 55 | on | 1 | $32,600 (0) | $32,600 (0) | $33,000 (0) | $32,800 (0) | $31,100 (0) | $26,500 (8) | $32,900 (0) |
| 55 | on | 2 | $28,000 (7) | $28,000 (7) | $28,200 (7) | $28,100 (7) | $27,000 (6) | $23,700 (13) | $28,200 (7) |
| 55 | off | 0 | $27,400 (6) | $27,600 (6) | $27,500 (6) | $27,800 (6) | $27,100 (7) | $23,600 (15) | $28,000 (4) |
| 55 | off | 1 | $20,800 (33) | $21,000 (33) | $20,900 (33) | $21,300 (33) | $20,200 (34) | $17,700 (38) | $21,100 (28) |
| 55 | off | 2 | $15,000 (42) | $15,100 (42) | $15,200 (38) | $15,100 (41) | $14,100 (47) | $12,500 (50) | $15,100 (40) |
| 65 | on | 0 | $45,900 (0) | $46,200 (0) | $45,800 (0) | $46,300 (0) | $44,900 (0) | $43,100 (0) | $46,800 (0) |
| 65 | on | 1 | $40,400 (0) | $40,700 (0) | $40,100 (0) | $40,300 (0) | $39,700 (0) | $38,500 (0) | $41,100 (0) |
| 65 | on | 2 | $34,800 (0) | $35,100 (0) | $34,700 (0) | $35,200 (0) | $35,400 (0) | $34,300 (0) | $35,400 (0) |
| 65 | off | 0 | $29,700 (1) | $29,900 (1) | $29,600 (1) | $30,200 (0) | $30,100 (0) | $27,600 (4) | $30,500 (0) |
| 65 | off | 1 | $24,000 (24) | $24,200 (24) | $24,200 (24) | $24,300 (23) | $24,200 (22) | $23,000 (28) | $24,500 (23) |
| 65 | off | 2 | $18,200 (33) | $18,300 (33) | $18,400 (31) | $18,500 (32) | $19,200 (38) | $18,100 (41) | $18,500 (33) |

### 3. Change against no buffer, over all 18 situations

| Variant | Highest floor (range, median) | Failing start years | Life p10 | Life median | Largest cut, points (where neither ran out) |
| --- | --- | --- | --- | --- | --- |
| 1 year | +$0 to +$300, +$100 | fewer in 1, more in 0 | +0.1% to +1.2% | −0.5% to +1.0% | −0.9 to −0.5 |
| **2 years (brief)** | **+$0 to +$300, +$200** | **fewer in 1, more in 0** | **−0.2% to +1.9%** | −1.0% to +2.0% | **−1.8 to −1.1** |
| 3 years | −$100 to +$200, +$100 | fewer in 3, more in 2 | −1.2% to +1.4% | −1.1% to +3.1% | −2.7 to −1.7 |
| 5 years | −$300 to +$400, +$200 | fewer in 5, more in 1 | −2.6% to +0.7% | −3.0% to +5.5% | −4.0 to −2.4 |
| 2 years of base | +$0 to +$300, +$200 | fewer in 1, more in 0 | −0.3% to +1.9% | −1.1% to +2.1% | −1.8 to −1.1 |
| 2 years, cash 0% real | +$0 to +$200, +$100 | fewer in 0, more in 1 | −0.7% to +1.1% | −2.5% to +2.0% | −2.1 to −1.1 |
| 2 years, nominal balance | −$100 to +$1,600, +$400 | fewer in 8, more in 1 | −0.4% to +2.3% | −3.1% to +1.5% | −1.8 to −1.1 |
| 2 years, index | −$2,000 to +$1,000, −$1,000 | fewer in 3, more in 10 | −6.5% to +1.9% | −7.2% to −0.6% | −1.1 to 0 |
| 5 years, index | −$8,900 to +$300, −$2,800 | fewer in 0, more in 15 | −21.7% to −0.2% | −18.4% to −6.6% | −2.4 to −0.7 |
| 2 years, never spent | −$7,100 to −$100, −$3,100 | fewer in 0, more in 14 | −20.1% to −1.7% | −11.4% to −2.2% | −1.8 to −1.1 |
| 2 years, outside the plan | +$100 to +$900, +$600 | fewer in 9, more in 0 | +0.2% to +4.9% | −0.1% to +3.5% | −2.3 to −0.6 |

## Why it does so little

- **The brief's trigger is on most of the time.** The rule draws down the portfolio by design, so
  the invested balance in today's dollars sits below its earlier peak most years. With the brief's
  test the check fires in 37% of the first decade's years, 64% of the second, 83% of the third and
  92-100% after that (age 40, Social Security on). A "10% below peak" signal built on the reader's
  own balance mostly measures how much they have already spent. In dollars of the day it fires
  less often but still in 55-82% of years after the second decade.
- **So the cash is spent early and stays empty.** Median first use is in year 3. Refills need a new
  balance high, which comes about twice in 60 years. The buffer holds money in 25% of years (29% at
  age 65) and pays 5% of all withdrawals. In the 1929 start at age 65 it paid in 1930, 1931, 1938 and
  1939. That lifted lifetime average spending from $61,638 to $62,729 and left the lowest year at
  $32,448, the same as without a buffer. In the 1966 and 1973 starts it paid once, in 1967 and 1974.
- **When it does hold money, the cash drag outweighs the timing.** The index trigger refills about
  10 times per start year and keeps the cash 89% of the time. It spends in the right years (22% of
  years, after real falls), but cash earns about 5 points a year less than stocks, and that cost
  is larger than the benefit of not selling stocks low. The longer the cash sits, the worse the
  result: the never-spent control is the extreme case.
- **The rule already does part of the buffer's job.** It cuts spending after a fall (the shock rule
  and the falling total), so it sells less at the bottom than a fixed withdrawal would. A buffer
  only changes which pot the withdrawal comes from, not how much is spent.
- **"Outside the plan" helps, but only by spending less.** When the rule plans on $940,000 instead of
  $1,000,000, it spends less at the start (first-decade median $52,445 against $54,623), and the
  floor improves a little (median +$600). B2 found that spending less while staying in stocks
  protects the floor better than bonds. This is the same effect in a weaker form, and it does not
  need a buffer or a trigger.

## What the page may say

The check should not appear as advice. The engine's `bufferCheck` (in `src/engine/plan.ts`) would
tell a reader in their 70s to "spend the buffer" in most years, and the backtest gives no reason to
do it. Suggested methodology-page paragraph:

> Some retirees keep a year or two of spending in cash and spend it when stocks are down. We tested
> two years of the floor held in Treasury bills beside the portfolio, spent whenever the portfolio
> was more than 10% below its peak and topped up at a new high. In the past it made almost no
> difference: on $1,000,000 the highest floor that never failed moved by $300 or less, and the
> largest one-year cut by under 2 points. Cash held for long periods without being spent lowered what
> the plan could pay, because it earned much less than stocks. The rule already lowers spending
> after a fall, which is what a buffer is meant to soften. If cash in the bank lets you hold your
> stocks through a crash, it may still be worth having; the backtest cannot measure that.

The last sentence states the one honest case for a buffer: behaviour. A reader who would sell
stocks in a crash without it may be better off with it, but no backtest of a disciplined plan can
show that.

## Spec and page changes

1. Remove the buffer check from the version 1 page and from the build plan's list of outputs
   (`docs/plans/2026-12-31-build-plan.md`, "Buffer check"). `bufferCheck` in `src/engine/plan.ts`
   can stay as an unused helper or go; it is not in `docs/spec/rule-v1.md`, so the spec needs no
   change.
2. The "peak balance" input (build plan, returning-user inputs) then serves only the
   `cliff-drawdown` shock variant. If B1 does not choose that variant, the input can go too.
3. If a buffer check is kept against this advice, base it on a stock index (the reader's fund or
   index price against its high), not on the reader's own balance, which is below its peak most of
   the time in retirement. Call it information, not an instruction to act.

## Limits of the evidence

- 81-106 overlapping start years are two or three independent histories. Most of the differences in
  table 3 for the brief's version ($200, 1 point of cut) are smaller than the noise.
- Annual data. A buffer that reacts to a fall within the year (1987, March 2020) cannot be tested;
  the rule decides once a year.
- The bill series is a short rate, not a Treasury bill, before the 1920s, and it is generous to
  cash before 1941 (2.96% real). At 0% real the results are almost the same.
- Choices that could change the answer: the refill rule (top up at a new high), counting the buffer
  in the rule's balance, and spending the whole year's withdrawal from cash in a triggered year. The
  variants tried (sizes 1-5 years, base or floor, three triggers, counted or outside, bills or 0%)
  all point the same way: small gains at best, losses whenever cash sits idle for long.
- Taxes and the cost of selling are ignored.

## Reproduce

```sh
research/.venv/bin/python -I research/partb/b4_buffer.py --check   # zero-buffer identity check only
research/.venv/bin/python -I research/partb/b4_buffer.py           # all tables; about 1.5 minutes
```

Output: `research/out/partb/b4-buffer.txt` (one table per situation, then the summaries in tables 2
and 3, then the timing figures: first use, share of years held, trigger share by decade, and the
1929, 1966 and 1973 paths) and `b4-buffer.json`. `--quick` skips the highest-floor searches. The
script uses four worker processes.
