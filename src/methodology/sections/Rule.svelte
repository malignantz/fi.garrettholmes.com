<script lang="ts">
  import { money } from '../../lib/format';
  import { cents, constants, market, minYearsLeft, monthName, pct, shockDefaults } from '../numbers';
  import type { WorkedExample } from '../numbers';
  import Table from './Table.svelte';
  import { repoFile } from '../toc';
  import { inflationForLastYear } from '../../lib/january/carry';
  import { DEFAULT_ASSUMED_INFLATION } from '../../engine/defaults';
  import defaultsJson from '../../data/defaults.json';

  interface Props {
    ex: WorkedExample;
  }
  let { ex }: Props = $props();
  const p = $derived(ex.plan);
  const t = $derived(ex.t);
  const r = $derived(t.ret);
  const wEx = $derived(1 - p.usShare);
  const ss = $derived(p.socialSecurity.person1);
  const sh = $derived(p.shock);
  const g0 = shockDefaults.gradStart ?? 0.1;
  const deep = shockDefaults.deep;
  const bunker = shockDefaults.bunker;
  const variantName = (v: string): string => (v === 'graduated' ? 'graduated' : v === 'cliff' ? 'all or nothing' : v);
  const n2 = (x: number): string => x.toFixed(2);
  // Which published inflation figure the January check-in fills, this year and from next January.
  const prev = (defaultsJson as { lastYearInflation?: { previousYear?: { value: number; year: number; source?: string; url?: string } } }).lastYearInflation?.previousYear ?? null;
  const infl = $derived(inflationForLastYear(ex.year, market.lastYearInflation, prev));
  const inflNext = $derived(inflationForLastYear(ex.year + 1, market.lastYearInflation, prev));
</script>

<section class="m-section" id="the-rule" aria-labelledby="the-rule-h">
  <details class="m-fold">
  <summary><h2 id="the-rule-h">The rule, exactly</h2></summary>
  <p>
    The rule is defined in one document, <a href={repoFile('docs/spec/rule-v1.md')} rel="noopener">the
    specification</a>, and the code follows it. This section restates it in readable form. Below each step
    are the figures for the default plan, worked out by the calculator’s own engine when this page loads, so
    they cannot drift from the code.
  </p>
  <p>
    Some conventions first. Time moves in whole years. The decision is made in January and the whole year’s
    spending is taken out then. All money is in today’s dollars, that is, after inflation (economists say
    “real”). Rates are written as percentages here and used as decimals inside the engine.
  </p>

  <h3 id="rule-default-plan">The default plan used in the examples</h3>
  <p>
    {money(p.portfolio)} in a portfolio, age {p.person1.age}, planning to age {p.person1.planToAge}. All in
    stocks ({pct(p.usShare, 0)} US, {pct(wEx, 0)} outside the US). A fee of {pct(p.fee, 2)} a year. Fixed costs (the floor)
    of {money(ex.floor)}, worked out as the most that was paid in every past start year. Tilt {pct(p.tilt, 0)}. Social Security of
    {money(ss.monthlyBenefitAtClaim)} a month from age {ss.claimAge}, counted at {pct(ss.countedShare, 0)}.
    No other income, no one-off amounts, no tax rate.
  </p>

  <h3 id="rule-return">1. The assumed return</h3>
  <p>
    The rule plans on one return for the whole future, after inflation. It leans with how expensive stocks
    look today, measured by the CAPE: the share price divided by the average of the last ten years’ earnings,
    after inflation. A high CAPE means a low earnings yield (1 ÷ CAPE), and a lower planning return.
  </p>
  <pre class="formula"><code>earnings yield  ey     = wUS ÷ CAPE_US + wEx ÷ CAPE_ex
valuation term  rVal   = {pct(constants.valIntercept)} + {constants.valSlope} × ey, held between {pct(constants.valMin, 0)} and {pct(constants.valMax, 0)}
stock return    rStock = ({pct(constants.anchor, 1)} + rVal) ÷ 2
portfolio       rGross = s × rStock + (1 − s) × rBond
after fees      r      = rGross − fee</code></pre>
  <p>
    <code>wUS</code> and <code>wEx</code> are the US and ex-US shares of the stock holding, <code>s</code> is the
    share in stocks and <code>rBond</code> the assumed bond return. If you type your own return, it replaces
    <code>rGross</code>; the fee still comes off. <a href="#return-assumption">Where this formula comes from</a>
    is explained below.
  </p>
  <pre class="formula"><code>CAPE_US = {n2(p.capeUS)} ({monthName(market.capeUS.asOf)}),  CAPE_ex = {n2(p.capeEx)} ({monthName(market.capeEx.asOf)})
ey      = {p.usShare} ÷ {n2(p.capeUS)} + {n2(wEx)} ÷ {n2(p.capeEx)} = {pct(r.ey)}
rVal    = {pct(constants.valIntercept)} + {constants.valSlope} × {pct(r.ey)} = {pct(r.rVal)}
rStock  = ({pct(constants.anchor, 1)} + {pct(r.rVal)}) ÷ 2 = {pct(r.rStock)}
rGross  = {p.stockShare >= 1 ? `100% × ${pct(r.rStock)}` : `${pct(p.stockShare, 0)} × ${pct(r.rStock)} + ${pct(1 - p.stockShare, 0)} × ${pct(p.bondReturn, 1)}`} = {pct(r.rGross)}
r       = {pct(r.rGross)} − {pct(r.fee)} = {pct(r.r)}</code></pre>

  <h3 id="rule-horizon">2. Years left, and the ten-year minimum</h3>
  <pre class="formula"><code>H = max(plan-to age − age, {minYearsLeft})                         one person
H = max(plan-to age₁ − age₁, plan-to age₂ − age₂, {minYearsLeft})  two people</code></pre>
  <p>
    Each later year, <code>H</code> is one less, but never below {minYearsLeft}. So the rule always plans as if
    at least ten more years had to be paid for, and it does not spend the portfolio down to zero at the
    plan-to age: in the last years it keeps roughly ten years of spending in hand, and the page shows the
    balance that would have been left. For two people, the horizon is the longer of the two remaining spans.
  </p>
  <pre class="formula"><code>H = max({p.person1.planToAge} − {p.person1.age}, {minYearsLeft}) = {t.H}</code></pre>

  <h3 id="rule-income">3. Outside money and its present value</h3>
  <p>
    Social Security, pensions, rent and part-time work are income streams. Each has a yearly amount, a start
    age, an end age (or “for life”) and a share you count on. Social Security is a stream of 12 × the monthly
    benefit from the claiming age for life, counted at {pct(ss.countedShare, 0)} by default; the simulation
    pays the counted share, so the plan and the replay agree. One-off amounts (an inheritance, a new roof) are
    dated by year, positive or negative. They count toward total wealth and go into or out of the portfolio in
    their year, but they are not “spending”.
  </p>
  <p>The rule turns all of this into one lump: its present value at the assumed return.</p>
  <pre class="formula"><code>PV = Σ (income[j] + oneOff[j]) ÷ (1 + r)^j      for j = 0 … H − 1</code></pre>
  <p>
    Income can also be marked as not rising with inflation, as many pensions do not. It then pays the same
    number of dollars every year. Past start years divide it by the price rises of their own years; looking
    ahead, the rule assumes {pct(DEFAULT_ASSUMED_INFLATION, 1)} a year unless you change it.
  </p>
  <p>
    Counting the present value from the first year means the rule spends ahead of future money: Social
    Security, pensions and dated one-offs raise this year’s spending decades before they are paid, and the
    portfolio carries the gap until then, as far as it can (<a href="#rule-arrival">next step</a>). If that money is late, smaller or never comes, the plan has overspent.
    See the <a href="#limits">limits</a>.
  </p>
  <p>
    This year (<code>j = 0</code>) is not discounted, because the money arrives at the start of the year. In
    the default plan the counted Social Security is 12 × {money(ss.monthlyBenefitAtClaim)} × {pct(ss.countedShare, 0)}
    = {money(ex.ssYearly)} a year, from year {ex.ssStartsIn} (age {ss.claimAge}) to year {ex.ssEndsIn}:
  </p>
  <pre class="formula"><code>PV = Σ {money(ex.ssYearly)} ÷ (1 + {pct(r.r)})^j  for j = {ex.ssStartsIn} … {ex.ssEndsIn}  = {cents(t.pv)}</code></pre>

  <h3 id="rule-total">4. Total wealth and this year’s total</h3>
  <pre class="formula"><code>W      = max(P + PV, 0)
factor = r ÷ ((1 − (1 + r)^−H) × (1 + r))     the payment, at the start of each year, that
                                                would spend W over H years at return r
target = W × factor × tilt</code></pre>
  <p id="rule-arrival">
    <strong>Money that has not arrived yet</strong> (rule 1.3.0) cannot be spent. With a small portfolio and income that starts
    much later, the payment above would empty the portfolio before the income began. So the same payment is also worked
    out for every shorter span of <code>m</code> years, counting only the money that is there or arrives within it, and
    the lowest one is used. The target is also never more than <code>A</code>, the money there is this year:
  </p>
  <pre class="formula"><code>W_m    = max(P + the present value of years 0 … m − 1, 0)
limit  = the lowest of W_m × factor(r, m), for m = 1 … H
target = min(limit × tilt, A)</code></pre>
  <p>
    The <strong>tilt</strong> scales the payment up or down. At 100% spending would stay level if returns
    matched the assumption; above 100% it spends more early and less later.
  </p>
  <pre class="formula"><code>W      = {money(p.portfolio)} + {cents(t.pv)} = {cents(t.wealth)}
factor = {pct(t.factor, 4)}   (r = {pct(r.r)}, H = {t.H})
target = {cents(t.wealth)} × {pct(t.factor, 4)} × {pct(p.tilt, 0)} = {cents(t.target)}</code></pre>
  <p>
    Without Social Security the same plan would give {cents(ex.noSs.target)}.
  </p>
  <p id="rule-limit">
    <strong>The limit on cuts</strong> (rule 1.1.0, on by default). From the second year, the year’s total may
    not fall more than 25% below last year’s planned spending, after inflation, unless the portfolio and the
    year’s outside income hold less than that:
  </p>
  <pre class="formula"><code>A = max(P + income this year + one-offs this year, 0)            the money there is
T = max(target, min(0.75 × last year’s planned spending, A))     no last year: T = target</code></pre>
  <p>
    There is no cap on rises. The limit can only raise the total, never above what the money holds, and the floor
    still wins upward (next step). It creates no money: what it holds up in a bad year is spent from later years.
    In the first year, and for this year’s figure in Explore, there is no last year and <code>T</code> is the
    target. The January check-in asks for last year’s planned spending; without it the limit cannot apply that
    year. The reader can switch it off or set it from 5% to 50%. A guardrails rule also exists in the engine for
    a later version and is off; the page does not offer it. <a href="#research-limit">Why 25%</a> is under the
    research findings.
  </p>

  <h3 id="rule-base-bonus">5. Base, bonus and the floor</h3>
  <p>
    The floor <code>F</code> is the reader’s fixed costs. Unless a figure is typed, the page works it out: the largest
    amount, level after inflation, that this plan would have paid in every past start year, to the nearest $100. The
    base is the floor, every year (rule 1.2.0; before it, the base grew 4% a year up to two-thirds of the total).
  </p>
  <pre class="formula"><code>base  = F
bonus = max(T − base, 0)</code></pre>
  <p>
    <code>T</code> is the year’s total and <code>F</code> the floor. If the total falls below the floor, spending is the floor and the bonus is zero; the portfolio then pays
    more than the rule would like, which is what a floor means. With the floor switched off, the base is
    zero and the rule is plain amortisation.
  </p>
  <pre class="formula"><code>base  = F = {money(ex.floor)}
bonus = {cents(t.target)} − {money(ex.floor)} = {cents(t.bonus)}
spend = {cents(t.spend)} this year, {cents(t.monthly.spend)} a month</code></pre>
  <div class="m-callout">
    <p>
      <strong>What the split does and does not do.</strong> With the shock rule off, as in the default plan, the
      year’s spending is exactly the larger of the total <code>T</code> (after the limit on cuts) and the floor
      <code>F</code>: <code>spend = base + bonus = max(T, F) = max(target, F, min(0.75 × last year’s, A))</code>. So
      splitting the figure in two changes no spending. What holds is the base, while the money lasts, and the limit on cuts, which keeps a year’s fall to
      25%: without it, in the default plan’s worst start year (1951, in 2009) spending followed the total down 39%.
      The base matters to the amount only with the shock rule on, where it is the part still paid when the bonus is
      held back. It is still worth reading: the base is a limit for fixed costs, with no margin in it, and
      the bonus can fall to nothing. This property is checked in the test suite
      (<code>tests/properties.test.ts</code>).
    </p>
  </div>

  <h3 id="rule-shock">6. The shock rule (optional)</h3>
  <p>
    After a bad year for the portfolio, the shock rule pays less of the bonus for a year. The test uses the
    return a statement shows (before inflation, “nominal”). In the default plan it is
    <strong>{sh.on ? `on, in its ${variantName(sh.variant)} form` : 'off'}</strong>.
    {#if !sh.on}When you switch it on, the {variantName(sh.variant)} form is used{#if sh.variant !== 'graduated'}; the graduated form is the other choice{:else}; the original all-or-nothing form is the other choice{/if}.{/if}
    <a href="#research-shock">Why it is off by default</a> is under the research findings.
  </p>
  <pre class="formula"><code>fall = −(last year’s return)

graduated:      share of bonus = 1                                   if fall ≤ {pct(g0, 0)}
                               = 1 − (fall − {pct(g0, 0)}) ÷ ({pct(deep, 0)} − {pct(g0, 0)})   if {pct(g0, 0)} &lt; fall &lt; {pct(deep, 0)}
                               = 0                                   if fall ≥ {pct(deep, 0)}
all or nothing: share of bonus = 0 if fall ≥ {pct(bunker, 0)}, else 1

recovery year:  after a fall of {pct(deep, 0)} or more two years ago, at most {pct(shockDefaults.recoveryShare, 0)} of the bonus
spend = base + share × bonus          (the smaller share wins)</code></pre>
  <p>
    So under the graduated form a 15% fall pays three-quarters of the bonus, a 20% fall half and a 25% fall a
    quarter. The base still follows step 5 in a shock year. The rule needs a floor: with the floor off it is
    off too. This year’s status in the default plan: <strong>{t.status}</strong> (a first year has no last
    year’s return).
  </p>

  <h3 id="rule-withdrawal">7. The withdrawal, fees, and the next year</h3>
  <pre class="formula"><code>need        = spend − income − oneOff            a surplus is added to the portfolio
withdrawal  = min(need, P)
failed      = actual spending &lt; F                the floor could not be paid
realReturn  = s × (wUS × rUS + wEx × rEx) + (1 − s) × rBond − fee − haircut
P next year = (P − withdrawal) × (1 + realReturn)</code></pre>
  <p>
    Fees come off twice, on purpose: off the assumed return (so the rule does not plan to spend money the fees
    take) and off every simulated year’s return. The <strong>haircut</strong> is the “what if the future is
    worse” slider: it takes 0 to 2 points off every simulated year’s return but does not change the plan’s
    own assumption. In the default plan this year’s withdrawal is {cents(t.withdrawal)}
    ({pct(t.withdrawalShare ?? NaN, 1)} of the portfolio), since Social Security has not started.
  </p>

  <h3 id="rule-taxes">Taxes</h3>
  <p>
    The rule works before tax. If you enter an effective tax rate, the page also shows each amount × (1 −
    rate). One rate is a rough figure: real taxes depend on which accounts the money comes from.
  </p>

  <h3 id="rule-couples">Couples</h3>
  <p>
    With a second person, the horizon is the longer of the two remaining spans, each person has their own
    Social Security, and income rows say whose age dates them. Ages shown in results are the first person’s.
    The rule does not lower spending after a death, and does not model survivor benefits.
  </p>

  <h3 id="rule-january">Each January: carrying the plan forward</h3>
  <p>
    The rule recalculates every January from the new balance. Three things carry over from the year before,
    and the January check-in on the calculator asks for them:
  </p>
  <ul>
    <li>
      <strong>Last year’s base</strong>, which you know in last year’s dollars. It is converted with last
      year’s inflation: base in today’s dollars = last year’s base × (1 + inflation). With the shock rule off it
      changes only how the figure splits into base and bonus, not the amount. The January check-in pre-fills
      inflation for the calendar year before the one on your device’s clock, from the dated values in
      <a href={repoFile('src/data/defaults.json')} rel="noopener">defaults.json</a>, and shows the figure’s source
      and date beside it.
      {#if infl}Opened in {ex.year}, it fills {infl.year}: {pct(infl.value, 1)}, as of {monthName(infl.asOf)}{infl.provisional ? ', not yet the full calendar year' : ''}.{/if}
      {#if inflNext}From January {ex.year + 1} it fills {inflNext.year}: {pct(inflNext.value, 1)}, as of {monthName(inflNext.asOf)}{inflNext.provisional ? ', a provisional figure until December’s is published in mid-January' : ''}.{/if}
      The file is updated by hand each January.
    </li>
    <li><strong>Last year’s return</strong>, as the statement shows it, for the shock rule.</li>
    <li><strong>The return of the year before</strong>, for the recovery year.</li>
  </ul>
  <p>Everything else (age, years left, valuations, income) is read afresh.</p>
  </details>
</section>
