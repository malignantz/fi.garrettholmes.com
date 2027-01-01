# Assessment of the build plan, and what was changed

Written 2026-12-31, before and during the build. The plan itself is kept unchanged in
`2026-12-31-build-plan.md`. Engineering decisions that follow from this page are numbered in
`docs/01-decisions.md`.

## Verdict

The plan is sound in what it chooses to build and in what it leaves out. Its weak point is the
evidence under it. The numbers it quotes came from two Python scripts that were not available for
the build, the rule was described in eight lines that leave real choices open, and three of the
rule's parts were marked "research before launch" while the acceptance tests already assumed their
outcome. So the build started by writing the rule down exactly, rebuilding the backtest from the
published data, and treating every figure in the plan as a claim to test.

## What was wrong or missing

### 1. The reference implementation did not exist

The plan says "the Python scripts stay as the reference implementation". They were not on the
machine, so there was nothing to port and nothing to check against.

Change: the rule is specified in `docs/spec/rule-v1.md`. Two implementations were written from that
page by separate authors, Python in `research/` and TypeScript in `src/engine/`, both reading the
same rounded data file. They must agree to the cent on every reference path. This is a stronger
check than the plan's "port and compare", because a mistake in reading the rule has to be made twice
in the same way to go unnoticed.

### 2. The acceptance figures do not follow from the stated inputs

The plan's first acceptance test is "$42,273 before Social Security and $47,109 with it" at CAPE
39.8 and 21.5. Worked by hand from the plan's own formula, those inputs give an assumed return of
3.967% and $42,250 and $47,089. The plan's figures correspond to a return of about 3.970%, so they
were produced from unrounded CAPE values. The difference is $23 and does not matter to anyone's
retirement, but an acceptance test has to be reproducible, so the test now uses the values computed
from the stated inputs.

### 3. Fees were taken from returns but not from the plan

The plan deducts fees from simulated returns and leaves the assumed return alone. That makes the
rule spend as if the portfolio earned its gross return. Over 60 years a 0.10% fee is small; a 1% fee
would not be.

Change: fees are subtracted from the assumed return as well. With the default 0.10% fee the
first-year figure is about 1.5% lower than the plan's.

### 4. The rule was under-specified

Each of these had more than one reasonable reading. The choice made is in the specification.

- How the base grows: 4% a year, capped at two-thirds of the total, never falling unless the total
  drops below it. The plan's "while it stays under two-thirds" could also mean "stop growing for
  good".
- What happens when the total falls below the base, and below the floor.
- Whether a new shock in a recovery year wins (it does).
- Whether the shock test uses the return a statement shows (nominal) or the return after inflation.
  The plan does not say. This matters in the 1970s. It was made a research question.
- Whether Social Security is paid in the simulation at the counted share or in full. The plan counts
  80% in the present value. If the simulation then paid 100%, the replay would not match the plan,
  so the simulation pays the counted share.
- One-off amounts: counted in total wealth and paid in or out of the portfolio in their year; never
  part of "spending".
- Timing: the year's spending is withdrawn at the start of the year. Income arriving in the year
  is not discounted for that year.
- Failure: a year in which the floor could not be paid. A plan with no floor cannot fail by that
  definition, so "ran out of money" is reported separately.
- The 10-year minimum horizon means a plan does not empty the portfolio at the plan-to age; it keeps
  about ten years of spending in hand. The plan's "spends down to zero" is not what its own rule 2
  does. The page states the balance left.

### 5. Couples

The plan says the plan "should run to the younger person's plan-to age". That is wrong when the
older person plans to a later age. The horizon is the longer of the two remaining spans.

### 6. January mode cannot work without inflation

The rule runs in today's dollars. A returning user has last year's base in last year's dollars, so
the page needs last year's inflation to carry it forward. The plan's returning-user inputs (balance,
last year's return, last year's base) leave this out. January mode asks for it and pre-fills the
published figure.

The plan also puts January mode in "later" while ranking it first among its own suggestions and
making the saved yearly log depend on it. It was built in version 1.

### 7. The buffer check refers to a buffer the rule does not have

"Whether stocks are more than 10% below peak, so the T-bill buffer should be spent" assumes a cash
buffer held beside the portfolio. Nothing else in the plan defines, sizes or tests one. It was
tested as a research item, and the page presents the check only as far as that test supports it.

### 8. Today's formula and the backtest use different signals

Today's assumed return blends a US CAPE and an ex-US CAPE. The backtest can only use US CAPE,
because the international dataset has no earnings series. The plan notes the limit; it does not note
that this makes the live rule slightly different from the tested rule. The methodology page says so,
and the research compared the alternatives.

### 9. The comparison rules were named, not defined

"Fixed 4%, Vanguard Dynamic, Guyton-Klinger and VPW" each have several published variants and
different customary starting rates. A comparison that starts Guyton-Klinger at 5.4% and the fixed
rule at 4% mostly compares starting rates. The rules are defined in
`docs/research/comparison-rules.md` with sources; the rate-based ones start from one shared rate
(4% by default) that the reader can change.

### 10. Privacy was stated as "no analytics that record URLs"

Simpler and easier to promise: no analytics at all, and no request to any other site. Fonts are
served from the site itself. A content security policy enforces it in the browser. Garrett's other
sites use self-hosted visitor counts; this one does not, and that is a decision he can reverse.

### 11. Deploy from GitHub Actions needs a credential that does not exist

The plan's "tests must pass before deploy" is kept, but the deploy runs from the build machine
(`npm run deploy` runs the checks, the tests and the build, then publishes). GitHub Actions runs the
same tests on every push. Deploying from Actions would need a Cloudflare API token created by hand.

### 12. "A second person checking the numbers"

No second person was available on the day. In its place: two independent implementations, SSA's
published worked examples for the Social Security code, an independent review of the engine against
the specification, and a public test suite. A human check before the forum post is still worth
doing; it is listed as a task for Garrett.

### 13. Facts in the plan that did not survive a check

Checked on 2026-12-31 against the sources themselves (`docs/research/landscape-and-licences.md`,
`current-values.md`, `reference-figures.md`).

- **"No free tool combines valuation-aware amortisation with a floor" is false.** TPAW Planner does
  both: its default expected return comes from a regression on 1/CAPE, and it offers a spending floor
  and ceiling. What is particular to this site is narrower: the base that only ratchets up with a
  bonus on top, the crash rule, the blend of a US and an ex-US CAPE, and a backtest on international
  data. The page and the forum post must claim only that.
- **FI Calc is no longer open source,** has accounts, and its privacy page says its analytics can
  receive URLs that contain calculator inputs. cFIREsim's live site is unpublished code; only its old
  version is open. The plan's comparison table is out of date on both.
- **JST release 6 covers 18 countries, not 16.**
- **The CAPE values in the plan (39.8 and 21.5) are not current.** Shiller's file gives 38.33 for
  December 2026 and Siblis 19.12 for ex-US at the end of November. The acceptance test keeps the
  plan's values as fixed inputs; the page's pre-filled values are the current ones, each with its
  date and source. The two CAPEs are also built on different definitions (Siblis's own US figure is
  34.85 where Shiller's is 38.33), which the methodology page states.
- **Shiller's data has moved** from the Yale address to shillerdata.com. The Yale copy stops in
  September 2023.
- **The Vanguard source** is "From assets to income" (2016), not a 2017 paper under another title.
- **Guyton-Klinger's 6% inflation cap** belongs to the 2004 paper and was dropped in 2006, and the
  Bogleheads VPW worksheet caps the yearly rate at 10% and plans to age 100. The comparison rules
  follow the current versions.

## What was added

Built in version 1 from the plan's suggestions: Explore and January modes, the floor solver and its
reverse, the replay of a bad start, the 4% rule on the main chart, the plain-language summary, the
calendar reminder, the sensitivity strip, and the published tests and backtest.

Added beyond the plan:

- A strip of every start year, one cell each, coloured by how low spending went. It shows at a glance
  which eras hurt, and each cell opens the replay.
- A bond share and a bond return in the engine, so someone holding bonds gets an answer and not only
  a warning.
- The working for the year's figure, line by line, so the January worksheet and the page can be
  compared by eye.
- A check of the plan's own claims, published in `docs/research/claims-check.md`.

Left for later, as the plan says: block bootstrap, the full sandbox of switchable rules (the engine
has the switches; the page shows three), spousal and survivor benefits, the Monsoon panel, the
embed and the spreadsheet export.

## What the research found

The backtests ran on the rebuilt data (1871-2020, GDP-weighted ex-US) with the Python reference,
fee 0.10% unless stated, for a $1,000,000 plan with a $30,000 floor. The result is rule version
1.0.0 (`docs/spec/rule-v1.md`, decisions D28 to D36, `CHANGELOG.md`): the plan's rule with the shock
rule off by default, and otherwise as specified. B5 then led to rule 1.1.0 (D38), which adds a 25%
limit on year-to-year cuts; the B1-B4 figures below are without it.

**B1, the shock rule** (`docs/research/b1-shock-rule.md`). It acts after only five calendar years
(1920, 1930, 1931, 1937, 2008) and protects little: no failing start year added or removed at
haircut 0 in 36 situations, and the highest floor up by $100 to $600. It deepens the cut a reader
feels. Default plan, off / `cliff` / `graduated`: highest floor $31,500 / $31,500 / $31,600; largest
one-year cut 39.0% / 65.3% / 48.9%. Shipped off; `graduated` on the nominal basis when switched on.

**B2, bonds** (`docs/research/b2-bonds.md`). Bonds smoothed spending but did not secure the floor.
With 20% bonds the largest cut fell from 65% to 53% (39% to 29% with the shock rule off), median
lifetime spending fell 10% (24% at 60/40), and the highest floor rose by $800 to $1,700 at best.
Spending a little less in stocks did better in all 24 equal-cost comparisons; both late-life glides
did worse than staying in stocks. Stock share stays a constant, default 100%, no glide.

**B3, the valuation signal** (`docs/research/b3-valuation-signal.md`). Kept unchanged. An ex-US
dividend-yield proxy moved the return estimate by 0.12 points on average and the highest floor by
$300 at most, and forecast worse than the US CAPE. A constant at the same average level (4.77%) did
as well on failures (highest floor $32,000 against $31,500) but less smoothly (worst cut 68.9%
against 65.3%). With hindsight CAPE explained about a quarter of 10-year returns; used in real time
it did no better than the average. Live estimate 4.04% before fees against 3.78% for the tested
US-only form.

**B4, a cash buffer** (`docs/research/b4-cash-buffer.md`). Two years of the floor in bills, spent
below a 10% drawdown, moved the highest floor by $0 to $300 (median $200) and the largest cut by 1
to 2 points; held unspent, the cash cost a median $3,100 of floor. Dropped from the rule and the
page.

**Claims check** (`docs/research/claims-check.md`). Of the plan's eight backtest claims, two were
reproduced (the 65% cut under `cliff`, the first-year arithmetic), one only with Social Security
(the 3% floor never failing; without it 1906 fails), and five were not: the mix returned 6.47%
real, not 6.7%; the highest floor is $31,900 (fee 0), not 3%; fixed 4% fails in 13 start years,
not 6; tilt 110% fails; the median 60-year return is 6.38%. Under the frozen defaults (fee 0.10%):
no failures with Social Security and 1906 and 1907 without; highest floor $31,500 with and $28,300
without; largest cut 39.0% (1951 start, 2009).

**B5, a collar on year-to-year changes** (`docs/research/b5-collar.md`). The spec's collar (3% down,
5% up) and Vanguard's settings failed 34 to 64 start years with this rule, which already spends
what the balance can pay; nothing tighter than 7.5% down was free of failures. A 25% limit on cuts
with no cap on rises changed no failing start year and no highest floor in 16 situations and cut the
largest one-year cut from 39.0% to 25.0%. A cap on rises withheld spending in most years for about
$100 of floor. Adopted as rule 1.1.0 (D38): limit on cuts on at 25%, adjustable, no cap on rises.
