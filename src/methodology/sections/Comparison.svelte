<script lang="ts">
  import { DEFAULT_FIXED, DEFAULT_GK, DEFAULT_VANGUARD, DEFAULT_VPW } from '../../engine/defaults';
  import { pct } from '../numbers';
  import { repoFile } from '../toc';
</script>

<section class="m-section" id="comparison-rules" aria-labelledby="comparison-h">
  <details class="m-fold">
  <summary><h2 id="comparison-h">The comparison rules</h2></summary>
  <p>
    Most readers know the 4% rule and little else, so the page runs four standard rules beside the combined
    rule, through the same history, fees, haircut, income and one-offs. Each rule decides only the portfolio
    withdrawal <code>w</code>; outside income is spent on top. All are in today’s dollars and withdraw at the
    start of the year. Definitions and the source check: <a href={repoFile('docs/research/comparison-rules.md')}
      rel="noopener">comparison-rules.md</a>.
  </p>

  <h3 id="comparison-shared-rate">Why they share a starting rate</h3>
  <p>
    The three rate-based rules (fixed, Vanguard, Guyton-Klinger) start from one shared rate, {pct(DEFAULT_FIXED.rate, 0)}
    by default, which you can change. Their customary rates differ: Guyton and Klinger published initial rates
    of 5.2–5.6% for portfolios with at least 65% stocks, from Monte Carlo runs over 40 years that allow their
    cuts. Starting each at its own customary rate would mostly compare starting rates, not rules.
  </p>

  <h3 id="comparison-fixed">Fixed (the “4% rule”)</h3>
  <pre class="formula"><code>w = rate × P₀          every year, the same amount after inflation</code></pre>
  <p class="m-source">
    William P. Bengen, “Determining Withdrawal Rates Using Historical Data”, <em>Journal of Financial Planning</em>,
    October 1994. Bengen tested 30 years on a stock and Treasury mix; here it runs for the whole plan, on the
    plan’s own mix.
  </p>

  <h3 id="comparison-vanguard">Vanguard dynamic spending</h3>
  <pre class="formula"><code>first year:  w = rate × P
later:       w = rate × P, held between wPrev × (1 − {pct(DEFAULT_VANGUARD.floor, 1)}) and wPrev × (1 + {pct(DEFAULT_VANGUARD.ceiling, 0)})</code></pre>
  <p class="m-source">
    Vanguard Research, “From assets to income: A goals-based approach to retirement spending” (2016; 2018 and
    2020 editions). A {pct(DEFAULT_VANGUARD.ceiling, 0)} ceiling and a {pct(DEFAULT_VANGUARD.floor, 1)} floor on the change
    in real spending, as in the papers and FI Calc’s default; the 2020 US edition illustrates a 1.5% floor.
  </p>

  <h3 id="comparison-gk">Guyton-Klinger decision rules</h3>
  <pre class="formula"><code>first year:  w = rate × P;  initial rate iwr = rate
each later year:
  1. w follows inflation (up or down); after a losing year the rise is skipped
     if the withdrawal rate is above iwr
  2. if w ÷ P &gt; {DEFAULT_GK.upper} × iwr:  w = w × (1 − {pct(DEFAULT_GK.cut, 0)})    not in the last {DEFAULT_GK.noCutFinalYears} years
  3. if w ÷ P &lt; {DEFAULT_GK.lower} × iwr:  w = w × (1 + {pct(DEFAULT_GK.raise, 0)})</code></pre>
  <p class="m-source">
    Jonathan T. Guyton and William J. Klinger, “Decision Rules and Maximum Initial Withdrawal Rates”,
    <em>Journal of Financial Planning</em>, March 2006. This is the 2006 rule set: the 2004 paper’s 6% cap on
    inflation increases was dropped there, and it is dropped here.
  </p>

  <h3 id="comparison-vpw">Variable percentage withdrawal (VPW)</h3>
  <pre class="formula"><code>g    = s × {pct(DEFAULT_VPW.stockGrowth, 1)} + (1 − s) × {pct(DEFAULT_VPW.bondGrowth, 1)}
n    = max({DEFAULT_VPW.toAge} − age, 1)               age of the younger person
rate = g ÷ ((1 − (1 + g)^−n) × (1 + g))
w    = P × min(rate, {pct(DEFAULT_VPW.maxRate, 0)})</code></pre>
  <p class="m-source">
    As the Bogleheads VPW worksheet (v2.9) does it, by FI Calc’s description: worked out to age
    {DEFAULT_VPW.toAge} whatever the plan-to age, and never more than {pct(DEFAULT_VPW.maxRate, 0)} a year, so it
    does not empty the portfolio. The Bogleheads wiki page itself could not be loaded for checking.
  </p>

  <h3 id="comparison-reports">What the comparison reports</h3>
  <p>
    For each rule across the start years: average spending in the first ten years (median and 10th
    percentile), the lowest single year, the largest one-year cut, the end balance, and the number of start
    years in which the rule could not pay its own scheduled amount. In the check of the plan’s claims
    (no fee, with Social Security), fixed 4% failed in 13 of 81 start years and the other three in none; their
    lowest yearly spending was $25,996 (Vanguard), $17,238 (Guyton-Klinger) and $15,446 (VPW).
  </p>
  </details>
</section>
