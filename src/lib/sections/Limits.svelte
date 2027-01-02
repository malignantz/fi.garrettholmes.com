<!--
  "What this page does not see": the easy-to-miss list from the build plan, in plain words, with
  the reader's own numbers where they matter. Figures from the past record are read live from
  app.sim, never typed in here.
-->
<script lang="ts">
  import { app } from '../state/app.svelte';
  import Section from '../ui/Section.svelte';
  import { money, moneyHero, percent, percentShort } from '../format';
  import { pastRecordWords, ssCondition } from '../caveat';
  import { futureMoney } from '../hero/futureMoney';

  const p = $derived(app.plan);
  const r = $derived(app.thisYear.result);
  const fm = $derived(app.combined ? futureMoney(r) : null);
  const sim = $derived(app.sim.data);
  const cut = $derived(sim?.risk.largestCut ?? null);
  const shockOn = $derived(app.combined && p.shock.on && p.floorOn && app.floor > 0);
  const age = $derived(p.person1.age);
  const youngest = $derived(Math.min(p.person1.age, p.person2?.age ?? Infinity));
  const m = app.market;

  const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
  const when = (asOf: string) => {
    const x = /^(\d{4})(?:-(\d{2}))?(?:-(\d{2}))?/.exec(asOf);
    if (!x) return asOf || 'an unknown date';
    const month = x[2] ? MONTHS[Number(x[2]) - 1] : null;
    return month ? `${month} ${x[1]}` : x[1];
  };
  const dated = $derived([
    { name: 'US CAPE', item: m.capeUS, used: Math.abs(p.capeUS - m.capeUS.value) < 1e-9 },
    { name: 'ex-US CAPE', item: m.capeEx, used: Math.abs(p.capeEx - m.capeEx.value) < 1e-9 },
    { name: 'bond return', item: m.bondReturn, used: Math.abs(p.bondReturn - m.bondReturn.value) < 1e-9 },
    { name: 'last year’s inflation', item: m.lastYearInflation, used: true },
  ]);
  const anyStale = $derived(dated.some((d) => d.item.stale));
  const feeShareOfR = $derived(r.r + p.fee > 0 ? p.fee / (r.r + p.fee) : null);
</script>

<Section id="limits" title="What this page does not see" lead="Any of these could matter more than the inputs. Open a line to read it.">
  <h3>How far the past can be trusted</h3>
  <ul class="limits">
    <li>
      <details class="fold">
        <summary>{p.stockShare >= 0.999 ? 'This plan holds 100% stocks, which is aggressive.' : `This plan holds ${percentShort(1 - p.stockShare, 0)} in bonds.`}</summary>
        <p>
      {#if app.combined}With VISTA, holding 20–40% US bonds would have made the largest one-year cuts in spending smaller in the past, but it lowered
      typical lifetime spending by 10–25% and did not make the base more secure. Spending a little less while staying in stocks
      protected the base better.{/if} Bonds suit you if big swings in yearly spending would lead you to sell or give up the plan. The bond
      history here is US only, and US bonds lost more than half their value after inflation from 1941 to 1981.
        </p>
      </details>
    </li>
    <li>
      <details class="fold" open>
        <summary>The record is thin and comes from survivors.</summary>
        <p>
      The record is {pastRecordWords(sim)}. They overlap heavily: they hold only a handful of independent eras.
      They come from countries whose markets stayed open; Russia in 1917 and China in 1949 are not in them. The returns outside the US
      are one research team’s construction of the historical record, and they end in 2020.
        </p>
      </details>
    </li>
    <li>
      <details class="fold">
        <summary>Spending can be cut hard in a single year.</summary>
        <p>
      {#if cut}
        For this plan, the largest one-year cut in the past would have been {percent(cut.share, 0)}, from {money(cut.from, 100)} to
        {money(cut.to, 100)}{cut.startYear !== null ? `, for a ${cut.startYear} start at age ${cut.age}` : ''}{#if app.combined}, with the shock rule {shockOn ? 'on' : 'off'}
        and {p.cutLimit.on ? `the limit on cuts at ${percentShort(p.cutLimit.maxCut, 0)}` : 'no limit on cuts'}{/if}.
      {:else if sim}
        For this plan, spending never fell from one year to the next in the past record.
      {:else}
        The figure for this plan appears here once the past record has been worked out.
      {/if}
      {#if app.combined && p.cutLimit.on}
        The limit on cuts keeps a year’s planned spending from falling more than {percentShort(p.cutLimit.maxCut, 0)} below last year’s, but
        not when the money runs out{shockOn ? ', and not the shock rule’s own cut: the shock rule acts after the limit and can hold back the whole bonus' : ''}.
      {:else if app.combined}
        {shockOn
          ? 'The shock rule makes such cuts larger: after a bad year it holds back some or all of the bonus.'
          : 'That happens even with the shock rule off, because the total is worked out again from a balance that has just fallen; with the shock rule on, cuts can be larger still.'}
        Without the limit on cuts the default plan’s largest cut was 39%; with it, 25%.
      {/if}
      Plan for a year like that.
        </p>
      </details>
    </li>
    {#if app.combined && p.cutLimit.on}
      <li>
        <details class="fold">
          <summary>A limit on cuts does not create money.</summary>
          <p>
        What it holds up in a bad year is spent from later years, through a smaller balance. At 25% this cost nothing that could be measured
        in the past, because cuts that deep were rare: in the default plan with Social Security it acted in 50 of the 4,860 simulated years and
        never held spending more than about a quarter above the rule’s own figure, and the failing start years and the highest floor in the past start years tested stayed the same. A long
        slide without a rebound, which is not in the record, would make it cost more. Tighter limits did cost: in the default plan a 5% limit
        made 12 of the 81 start years fail.
          </p>
        </details>
      </li>
    {/if}
    <li>
      <details class="fold">
        <summary>Bad sequences</summary>
        <p>
      Losses in the first years of a retirement do the most damage, because withdrawals lock them in. The worst start years in the record
      are where that happened; the averages hide it.
        </p>
      </details>
    </li>
    <li>
      <details class="fold" open>
        <summary>The future can be worse than any past start year.</summary>
        <p>
      “Never failed” here means only that no past start year {(sim?.floor ?? 0) > 0 ? 'would have run below the base' : 'would have run out of money'}, {ssCondition(p)}. The return haircut under “What if the future is worse” shows
      what a worse future would do.
        </p>
      </details>
    </li>
    <li>
      <details class="fold">
        <summary>Dated defaults go stale.</summary>
        <p>
      {#each dated as d, i (d.name)}{i > 0 ? (i === dated.length - 1 ? ' and ' : ', ') : ''}{d.name} is from {when(d.item.asOf)}{d.item.stale ? ' (more than a year old)' : ''}{#if !d.used}{' '}(you changed it){/if}{/each}.
      {#if anyStale}<span class="stale">Some of these are more than a year old: check the sources before relying on the figure.</span>{:else}A
        reading from six months ago can still move the answer; check them each January.{/if}
        </p>
      </details>
    </li>
    <li>
      <details class="fold">
        <summary>This is one person’s tool, not advice.</summary>
        <p>
      The same formula runs for everyone, and it knows nothing about you beyond what is typed above. It is a starting point for your own
      judgement or a conversation with a fee-only planner.
        </p>
      </details>
    </li>
  </ul>

  <h3>Money the rule does not see</h3>
  <ul class="limits">
    <li>
      <details class="fold">
        <summary>Taxes are one rough rate.</summary>
        <p>
      {#if p.taxRate > 0}
        The after-tax figure, about {moneyHero(app.thisYear.afterTax.spend)}, takes {percentShort(p.taxRate, 1)} off everything. Real taxes
        depend on which accounts the money comes from, capital gains, and the year’s other income, so treat it as approximate.
      {:else}
        No tax rate is set, so {moneyHero(r.spend)} is before tax: it is not all groceries and rent. Set a rough effective rate under
        Taxes to see an approximate after-tax figure.
      {/if}
        </p>
      </details>
    </li>
    <li>
      <details class="fold">
        <summary>Health insurance before Medicare</summary>
        <p>
      {#if youngest < 65}
        Medicare starts at 65, {65 - youngest} {65 - youngest === 1 ? 'year' : 'years'} away for {p.person2 ? 'the younger of you' : 'you'}.
      {/if}
      Before then, subsidies for marketplace (ACA) plans depend on taxable income, and they can drop sharply above an income line, so how
      the withdrawal is taken can change what health cover costs. The page does not model this.
        </p>
      </details>
    </li>
    <li>
      <details class="fold">
        <summary>Getting at retirement accounts before 59½</summary>
        <p>
      {#if age < 60}
        At {age}, money in 401(k)s and IRAs is mostly locked behind a penalty for about {Math.ceil(59.5 - age)} more years.
      {/if}
      The rule treats everything as one pot; reaching tax-deferred money early (Roth ladders, 72(t) payments, taxable accounts first) is
      a separate plan.
        </p>
      </details>
    </li>
    <li>
      <details class="fold">
        <summary>Fees</summary>
        <p>
      The plan takes {percentShort(p.fee, 2)} a year off the assumed return{#if feeShareOfR !== null && p.fee > 0}, about {percent(feeShareOfR, 0)} of it{/if}.
      Check that this covers every fund and any adviser fee: a 0.5% fee is an eighth of a 4% return.
        </p>
      </details>
    </li>
    <li>
      <details class="fold">
        <summary>One-off costs and windfalls</summary>
        <p>
      {#if p.oneOffs.length > 0}
        The plan has {p.oneOffs.length} dated {p.oneOffs.length === 1 ? 'one-off' : 'one-offs'}.
      {:else}
        The plan has no dated one-offs.
      {/if}
      A car, a roof, a wedding, a mortgage paid off or a house sold all move the answer; add them under One-off amounts.
        </p>
      </details>
    </li>
    <li>
      <details class="fold">
        <summary>The plan counts on money that has not arrived yet.</summary>
        <p>
      The rule counts Social Security, pensions and one-off amounts at their value today, so it spends more in the years before they
      are paid, as far as the portfolio can carry it. {#if fm && fm.future > 0.5}In this plan, outside money still to come is worth {money(fm.future, 1000)} today, {percent(fm.share, 0)} of the
      plan’s total wealth.{/if} If it arrives late, smaller or not at all, the portfolio has already paid for it. With a large inheritance
      expected in twenty years, counted in full, the plan can use up the whole portfolio by the time it is due. Count only
      money you are confident of, and lower the share counted where it is uncertain.
        </p>
      </details>
    </li>
    <li>
      <details class="fold">
        <summary>Long-term care</summary>
        <p>
      The rule always plans at least 10 years ahead, so some money is usually left at the plan-to age of {p.person1.planToAge}, but none of
      it is set aside for care. Care late in life can cost more than any year before it; some people keep a reserve outside the plan for it.
        </p>
      </details>
    </li>
  </ul>

  <h3>People</h3>
  <ul class="limits">
    <li>
      <details class="fold">
        <summary>Couples, and what happens when one dies</summary>
        <p>
      {#if p.person2}
        The plan runs until the later of your two plan-to ages and adds both Social Security benefits as if both are paid for life.
      {:else}
        This plan has one person.
      {/if}
      Spousal and survivor benefits are not modelled: after the first death the household keeps only the larger of two benefits, and
      spending needs change too.
        </p>
      </details>
    </li>
    <li>
      <details class="fold">
        <summary>Outside the US</summary>
        <p>
      Social Security, inflation and the CAPE readings are American, and the ex-US CAPE is one data firm’s index of markets outside the
      US. For another country, set Social Security to none, add your own pension as other income, and read every figure as a rough
      guide.
        </p>
      </details>
    </li>
  </ul>
</Section>

<style>
  h3 {
    margin: 1.25rem 0 0.5rem;
    font-size: 1.1rem;
  }
  .limits {
    margin: 0;
    padding: 0;
    list-style: none;
    max-width: var(--measure);
  }
  .limits li {
    border-bottom: 1px solid var(--rule);
  }
  .limits summary {
    display: flex;
    padding: 6px 0;
    font-size: 1rem;
  }
  .limits p {
    margin: 0;
    padding: 0 0 12px 32px;
  }
  .limits li:last-child {
    border-bottom: 0;
  }
  .stale {
    color: var(--bad);
  }
</style>
