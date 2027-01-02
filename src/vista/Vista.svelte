<!--
  VISTA, explained: what it is, one hard start year drawn, how it compares, and where it
  is weak. Every figure comes from showcase.ts (the engine on the default plan); the claims made in
  words are checked in showcase.test.ts.
-->
<script lang="ts">
  import Header from '../lib/header/Header.svelte';
  import Footer from '../lib/Footer.svelte';
  import Legend from '../lib/sections/parts/Legend.svelte';
  import ReplayBars from '../lib/sections/parts/ReplayBars.svelte';
  import { ruleText } from '../lib/sections/parts/rules';
  import { pastCaveat } from '../lib/caveat';
  import { repoFile } from '../methodology/toc';
  import { money, moneyCompact, moneyHero, percentShort } from '../lib/format';
  import { REPLAY_YEAR, showcase } from './showcase';

  const s = showcase(new Date().getFullYear());
  const p = s.plan;
  const ss = p.socialSecurity.person1;
  const maxCut = percentShort(p.cutLimit.maxCut, 0);
  const basePct = (s.t.base / s.t.spend) * 100;
  const rows = s.replay?.rows ?? [];
  const lowest = rows.reduce((a, r) => (r.spendActual < a.spendActual ? r : a), rows[0]);
  const highest = Math.max(...s.rows.map((r) => r.average));
  const shock = p.shock.on;
  const by = Object.fromEntries(s.rows.map((r) => [r.rule, r.steps]));
  const row = Object.fromEntries(s.rows.map((r) => [r.rule, r]));
  const change = (x: { change: number }) => percentShort(x.change, 0);
</script>

<a class="skip-link" href="#main">Skip to the content</a>
<Header page="vista" />
<main class="page showcase" id="main">
<div class="sheet doc">
  <h1>VISTA</h1>
  <p class="intro">Know the most you could commit to fixed costs, and spend the rest as a bonus that moves with markets.</p>
  <p class="small muted">Valuation-Informed Spending Through Amortization</p>
  <p><a class="button" href="../#strategy=combined">Try it with your numbers</a></p>

  <section aria-labelledby="idea">
    <h2 id="idea">The idea</h2>
    <ol class="steps">
      <li><details class="fold"><summary>Each January, count what you have.</summary><p>The portfolio, plus Social Security and other money still to come.</p></details></li>
      <li><details class="fold"><summary>Spread it over the years left.</summary><p>That gives this year’s figure. The return it assumes is lower when stocks are expensive.</p></details></li>
      <li><details class="fold"><summary>Soften the drops.</summary><p>Planned spending falls at most {maxCut} from one year to the next, and never below the base, as long as the money lasts.</p></details></li>
      <li><details class="fold"><summary>Read it in two parts: base and bonus.</summary><p>The base is for fixed costs: housing, food, insurance, transport. It is the largest amount, level after inflation, that was paid in every past start year. The bonus is everything above it, and can fall to nothing.</p></details></li>
    </ol>
  </section>

  <section aria-labelledby="example">
    <h2 id="example">An example</h2>
    <p>
      {money(p.portfolio)} in stocks at age {p.person1.age}, planned to age {p.person1.planToAge}, with Social Security of
      {money(ss.monthlyBenefitAtClaim)} a month from {ss.claimAge}.
    </p>
    <p class="figure tabular">{moneyHero(s.t.spend)} <span class="muted">in the first year</span></p>
    <div class="split-bar" aria-hidden="true"><span class="split-base" style:width={`${basePct}%`}></span><span class="split-bonus"></span></div>
    <p class="small tabular">{moneyHero(s.t.base)} base and {moneyHero(s.t.spend - s.t.base)} bonus.</p>
  </section>

  {#if rows.length}
    <section aria-labelledby="hard-year">
      <h2 id="hard-year">The same plan, starting in {REPLAY_YEAR}</h2>
      <p>
        Spending would have been cut to {money(lowest.spendActual, 100)} by {lowest.year} (age {lowest.age}). Every bar from age {ss.claimAge} includes Social Security.
      </p>
      <Legend items={[{ kind: 'base', label: 'Base' }, { kind: 'bonus', label: 'Bonus' }]} />
      <ReplayBars
        {rows}
        floor={s.floor}
        label={`Yearly spending by age for a ${REPLAY_YEAR} start, from ${money(rows[0].spendActual, 100)} to a low of ${money(lowest.spendActual, 100)} at age ${lowest.age}.`}
      />
    </section>
  {/if}

  <section aria-labelledby="against">
    <h2 id="against">Against the other strategies</h2>
    <p>
      Best worst year of the five. The price: three of the others spent more in a typical start year.
    </p>
    <!-- svelte-ignore a11y_no_noninteractive_tabindex (a scrollable region must be reachable by keyboard) -->
    <div class="table-scroll" role="region" aria-label="The five strategies compared" tabindex="0">
      <table>
        <thead>
          <tr><th scope="col">Strategy</th><th scope="col" class="num">Worst single year</th><th scope="col" class="num">Typical yearly average</th><th scope="col" class="num">Largest one-year cut</th><th scope="col" class="num">Typically left at the end</th><th scope="col" class="num">Start years short of money</th></tr>
        </thead>
        <tbody>
          {#each s.rows as r (r.rule)}
            <tr class={{ own: r.rule === 'combined' }}>
              <th scope="row">{ruleText(r.rule, s.rate).short}</th>
              <td class="num">{money(r.lowest, 100)}</td>
              <td class="num">{money(r.average, 100)}{#if r.average === highest}<span class="sr-only"> (highest)</span>{/if}</td>
              <td class="num">{r.cut ? percentShort(r.cut.share, 1) : 'none'}</td>
              <td class="num">{moneyCompact(r.end)}</td>
              <td class="num">{r.short} of {s.record.windows}</td>
            </tr>
          {/each}
        </tbody>
      </table>
    </div>
    <p class="small muted">
      {pastCaveat(s.record, p)} The future could be worse. Fixed, Vanguard and Guyton-Klinger start at {percentShort(s.rate, 0)}.
    </p>
  </section>

  <section aria-labelledby="why">
    <h2 id="why">Why spend this way</h2>
    <p>
      I wanted the same savings to buy more enjoyment, not the biggest lifetime total. So I checked VISTA
      against studies of spending, age and happiness. They support it in part.
    </p>
    <ul>
      <li><details class="fold"><summary>More of the money comes while you can use it.</summary><p>VISTA would typically have spent {moneyCompact(by.combined.early)} by age 70, against {moneyCompact(by.vanguard.early)} for Vanguard and {moneyCompact(by.gk.early)} for Guyton-Klinger. Of people alive at 40 in the US, about 57% reach 80. In <a href="https://pmc.ncbi.nlm.nih.gov/articles/PMC6890525" rel="noopener">a 17-year Swedish study</a>, leisure activity of every kind fell faster after about 70.</p></details></li>
      <li><details class="fold"><summary>It keeps a base you can budget around.</summary><p>Extra dollars matter less the more you have (<a href="https://eprints.lse.ac.uk/19745" rel="noopener">surveys from many countries</a>), and a budget has to work in the worst year too. So VISTA gives up some of the highest years to hold up the lowest. With VPW, spending would have gone below {money(s.floor)} at some point in {row.vpw.belowBase} of {s.record.windows} start years, and as low as {money(row.vpw.lowest)}. With Guyton-Klinger it was {row.gk.belowBase}, with Vanguard {row.vanguard.belowBase}, and with VISTA {row.combined.belowBase}. VISTA’s base is set to what the past allowed, so a worse future could still break it.</p></details></li>
      <li><details class="fold"><summary>Counting stock prices makes it steadier.</summary><p>When prices drop, the return it assumes goes up, which softens the cut. Spending would have moved {change(by.combined)} in an average year, against {change(s.noPrices)} with one fixed assumption. It barely changed how much was spent by 70, and it did not prevent failures. Spending early comes from spreading the money over the years left.</p></details></li>
      <li><details class="fold"><summary>Did it add up to more enjoyment?</summary>
        <p>I think so, for one person retiring at 40. On a common scale of how much each extra dollar adds, with each year weighed by the odds of being alive, you could have spent about 9% less every year with VISTA and done as well as with Vanguard, or 12% less and done as well as with Guyton-Klinger. For a couple it was about 7% and 9%.</p>
        <p>Cuts also hurt in their own right. If a fall counts twice, the lead for one person is about 6% over Vanguard, 10% over Guyton-Klinger and 5% over VPW, which is otherwise about level. If every year to 100 counts the same, VISTA’s lead over Vanguard and Guyton-Klinger is gone. Nothing is counted for money left to others. <a href={repoFile('docs/research/b9-smoothness.md')} rel="noopener">The study</a> has the details.</p>
      </details></li>
    </ul>
  </section>

  <section aria-labelledby="weak">
    <h2 id="weak">Where it is weak</h2>
    <ul class="weak">
      <li><details class="fold"><summary>It is bumpier than Vanguard or Guyton-Klinger.</summary><p>Spending would have moved {change(by.combined)} in an average year, against {change(by.vanguard)} for Vanguard and {change(by.gk)} for Guyton-Klinger. A typical retirement would have had {by.combined.bigCuts} cuts of more than 10%, against {by.vanguard.bigCuts} and {by.gk.bigCuts}. People feel a fall in income <a href="https://www.stir.ac.uk/research/hub/file/670973" rel="noopener">about twice as strongly as an equal rise</a>. If cuts upset you more than that, or you are slow to get used to them, Vanguard may suit you better.</p></details></li>
      <li><details class="fold"><summary>It leaves less for late care or heirs.</summary><p>The plan is to spend the money, so the balance at the end is usually the smallest of the five.</p></details></li>
      <li><details class="fold"><summary>It spends ahead of future money.</summary><p>Social Security counts from the first year, long before it is paid, as far as the portfolio can carry it. If it came smaller or later, the portfolio would already have paid for it.</p></details></li>
      <li><details class="fold"><summary>Spending can still fall {maxCut} in a year, and again the year after.</summary><p>The limit on cuts slows a fall. It does not stop one.</p></details></li>
      <li><details class="fold"><summary>The base has no margin.</summary><p>It is the edge of what the past allowed. A worse future than the record can empty the account, and the base would then go unpaid.</p></details></li>
      {#if !shock}<li><details class="fold"><summary>The bonus can vanish.</summary><p>In a bad stretch there is only the base. Keep to it costs you cannot cut, and keep the rest easy to drop.</p></details></li>{/if}
      <li><details class="fold"><summary>It is more work than the 4% rule.</summary><p>You work it out again every January.</p></details></li>
    </ul>
  </section>

  <p class="end">
    <a class="button" href="../#strategy=combined">Try it with your numbers</a>
    <a href="../methodology/#the-rule">The exact rule, step by step</a>
  </p>
</div>
</main>
<Footer root="../" />

<style>
  .showcase {
    padding-top: 12px;
    max-width: 58rem;
  }
  .doc {
    padding-top: 28px;
  }
  @media (min-width: 720px) {
    .doc {
      padding: 40px 56px 44px;
    }
  }
  h1 {
    font-size: clamp(2.2rem, 1.5rem + 3vw, 3.4rem);
    margin-bottom: 0.4rem;
  }
  .intro {
    font-family: var(--display);
    font-weight: 500;
    font-size: clamp(1.2rem, 1.05rem + 0.7vw, 1.5rem);
    line-height: 1.4;
    max-width: 34ch;
    margin: 0 0 1.25rem;
  }
  section {
    margin-top: 2.5rem;
    border-top: 1px solid var(--rule);
    padding-top: 1.25rem;
  }
  h2 {
    margin: 0 0 0.75rem;
  }
  section p,
  ul,
  ol {
    max-width: 66ch;
  }
  ul {
    padding-left: 0;
    list-style: none;
  }
  .steps {
    padding-left: 1.5em;
  }
  .steps details {
    display: inline-block;
    vertical-align: middle;
  }
  li {
    margin-bottom: 0.6rem;
  }
  .figure {
    font-family: var(--display);
    font-weight: 700;
    font-size: clamp(2.2rem, 1.6rem + 2.5vw, 3.2rem);
    line-height: 1.1;
    margin: 0.5rem 0;
  }
  .figure span {
    font-family: var(--sans);
    font-size: 1rem;
  }
  .split-bar {
    display: flex;
    gap: 2px;
    height: 22px;
    border-radius: 6px;
    overflow: hidden;
  }
  .split-base {
    background: var(--base);
  }
  .split-bonus {
    background: var(--bonus);
    flex: 1;
  }
  table {
    width: 100%;
  }
  thead th {
    white-space: normal;
    vertical-align: bottom;
  }
  .num {
    text-align: right;
    font-variant-numeric: tabular-nums lining-nums;
  }
  tbody th {
    text-align: left;
    font-weight: 400;
  }
  .own th,
  .own td {
    font-weight: 700;
  }
  .end {
    display: flex;
    flex-wrap: wrap;
    gap: 12px 24px;
    align-items: center;
    margin-top: 2.5rem;
  }
</style>
