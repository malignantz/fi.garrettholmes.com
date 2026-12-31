# Change log

Versions of the withdrawal rule (`RULE_VERSION` in `src/engine/VERSION.ts`). The rule is defined in
`docs/spec/rule-v1.md`. Saved plans and links carry the version they were made with. A change that
can move a number on the page gets a new version and an entry here.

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
