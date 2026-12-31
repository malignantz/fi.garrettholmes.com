# Research close-out: brief

Written 2026-12-31. The build plan (`docs/plans/2026-12-31-build-plan.md`) asks for three open
questions to be settled by backtest before launch, "because the site will present them as tested".
The original Python scripts (`gen.py`, `cmp.py`) were not available, so the backtest is rebuilt here
from the published data and the plan's own figures are treated as claims to reproduce, not as facts.

## Part A: data, reference implementation, claims

1. Build the annual series in `docs/spec/data-format.md` from Shiller's online data (US) and the
   Jordà-Schularick-Taylor Macrohistory Database, release 6 (other countries).
2. Implement `docs/spec/rule-v1.md` in Python as the reference, with the four comparison rules in
   `docs/research/comparison-rules.md`.
3. Test the plan's claims with fee 0 and haircut 0 (the plan's runs had no fees), age 40, plan-to
   100, $1,000,000, 60/40 US/ex-US, 100% stocks, Social Security $1,800 a month at 67 counted at 80%,
   and again with no Social Security:
   - the 60/40 stock series returned 6.7% real from 1880 to 2020;
   - a floor of 3% of the starting portfolio never fails across the 81 sixty-year start years
     (1881 to 1961), and 3% is the highest such floor;
   - a fixed 4% withdrawal fails in 6 of them;
   - tilt 100%, 105% and 110% all pass at a 3% floor;
   - the shock rule produces one-year cuts of up to 65%.
   Report each as reproduced, or give the figure found. A mismatch is a finding, not a failure.
4. Export the reference paths in `tests/reference/`.

## Part B: the three open questions

Common set-up: the default plan above with the default 0.10% fee, at haircut 0 and at haircut 1
point; repeated for a 55-year-old (45 years) and a 65-year-old (35 years, Social Security already
within reach) so that a result is not an accident of one horizon.

Common measures, per variant: start years that fail; start years that touch the floor and total
floor-years; lowest yearly spending; lifetime average spending at the 10th percentile and the median
across start years; first-decade average spending at the 10th percentile and the median; largest
one-year cut (worst, and 90th percentile across start years); mean absolute yearly change in
spending; shock and recovery years per start year; median end balance.

### B1. Shock rule

Variants:

- `off`
- `cliff` (the plan): base only after a fall of 20% or more; after 30% or more, base only and then
  base plus half the bonus the year after
- `graduated`: the share of the bonus paid falls in a straight line from 100% at a 10% fall to 0% at
  a 30% fall; after 30% or more, half the bonus the year after
- `half`: half the bonus after a fall of 20% or more; base only after 30% or more, then half back
- `cliff-drawdown`: as `cliff`, but only when the balance is also at least 20% below its highest
  earlier start-of-year balance (real terms)

Each on a nominal-return basis and a real-return basis.

Decision rule, fixed before looking at results: the shock rule earns its place only if it improves
the bad-case measures (failures, floor-years, lowest spending, 10th-percentile lifetime spending)
over `off`. Among variants that protect about equally (same failures, 10th-percentile lifetime
spending within 1%), prefer the one with the smallest worst one-year cut. If no variant beats `off`
on the bad-case measures, the recommendation is to ship with the shock rule off by default and say
why.

### B2. Bonds

Constant 100/0, 80/20 and 60/40 stocks/bonds; and two late-life glides: 100% stocks to age 60 then
a straight line to 70/30 at 75; 100% stocks to age 65 then a straight line to 60/40 at 80. Bonds are
the US 10-year government bond series. The question for the site: does any bond holding improve the
bad-case measures by more than it costs in median spending, and should a glide be offered, be the
default, or be left as a plain stock-share input?

### B3. Valuation signal in the backtest

- `us` (the plan): US CAPE stands in for the whole mix
- `blended`: US CAPE for the US share and a constructed ex-US valuation measure for the rest. JST
  has dividend yields, not earnings, so the measure has to be a proxy (for example a GDP-weighted
  ex-US dividend yield, smoothed, rescaled to the earnings-yield level). State the construction.
- `none`: `r` fixed at 4.5% (no valuation input)

Also report how well each signal predicted the mix's real return over the next 10 and 20 years.
Adopt `blended` only if it clearly improves the bad-case measures or the forecast; otherwise keep
`us` and say so on the methodology page.

### B4. Cash buffer (short)

The plan's "buffer check" says to spend a T-bill buffer when stocks are more than 10% below their
peak. Test one version: two years of floor held in bills beside the portfolio, spent first whenever
the start balance is more than 10% below its earlier peak, refilled when it is back at the peak.
The site will show the check as advice; this test decides what the page may honestly say about it.

## Output

- `docs/research/data-construction.md`: how each series was built, every judgement call, summary
  statistics, comparison with published figures.
- `docs/research/claims-check.md`: Part A item 3.
- `docs/research/shock-rule.md`, `bonds.md`, `valuation-signal.md`, `cash-buffer.md`: Part B, each
  with its table, a recommendation and the limits of the evidence.
- Scripts in `research/`, runnable from a clean checkout with one documented command.
