<!--
  The answer: the most fixed costs that never failed (or, for a floor the reader typed and for the other
  strategies, how many past start years the plan would have got through), with its caveat, and the first year's figure under the chosen strategy with what it is made of. Every line keeps its place
  when the figures change, so a slider above never pushes the page about.
-->
<script lang="ts">
  import { onMount } from 'svelte';
  import { app } from '../state/app.svelte';
  import { money, moneyCompact, moneyHero, percent, percentShort } from '../format';
  import { planHorizon } from '../../engine/plan';
  import { pastCaveat } from '../caveat';
  import { statusSentence } from './status';
  import MiniPath from '../bench/MiniPath.svelte';
  import { leanest, shortfall } from '../bench/stage';
  import FutureMoneyNote from './FutureMoneyNote.svelte';

  const r = $derived(app.thisYear.result);
  const spend = $derived(app.firstYear.spend);
  const withdrawal = $derived(app.firstYear.withdrawal);
  const base = $derived(r.base);
  /** The part of the bonus actually paid this year (all of it in a normal year). */
  const bonusPaid = $derived(Math.max(r.spend - r.base, 0));
  const status = $derived(statusSentence(r, app.plan, app.mode, app.floor));
  const tax = $derived(app.plan.taxRate);
  const alert = $derived(app.combined && (r.status !== 'normal' || (r.cutLimit.bound && r.cutLimit.held >= 0.005)));
  const basePct = $derived(spend > 0 ? Math.min(100, Math.max(0, (base / spend) * 100)) : 0);

  // The plan against the past. The figures follow the last finished run, and say which floor it had.
  const paths = $derived(app.paths.data);
  const counted = $derived((paths?.lines ?? []).filter((l) => !l.partial));
  const unpaid = $derived(counted.filter((l) => l.failed.length > 0).length);
  const worked = $derived(counted.length - unpaid);
  const short = $derived(shortfall(counted));
  /** What counts as succeeding. A strategy that only spends a share of what is left cannot fail. */
  const test = $derived.by(() => {
    const until = `every year to age ${app.plan.person1.age + planHorizon(app.plan)}`;
    if (paths && paths.floor > 0) return `Success means the base of ${money(paths.floor)} was paid ${until}.`;
    if (!paths || paths.rule === 'vpw' || paths.rule === 'combined') return 'This cannot run out: it spends a share of what is left. Judge it by its lowest year.';
    return `Success means ${paths.rule === 'fixed' ? 'the full amount' : 'what the strategy asked for'} was paid ${until}.`;
  });
  /** The most fixed costs are the answer while the page works them out; a typed figure is tested instead. */
  const most = $derived(app.combined && app.floorSource === 'worked-out');
  const noBonus = $derived(counted.filter((l) => l.spend.some((s, i) => s - l.base[i] < 0.5)).length);
  const margin = $derived(app.fixedCosts.data);
  const lean = $derived(leanest(counted));
  const left = $derived(app.sim.data?.endBalances.p50 ?? null);
  const record = $derived({ windows: counted.length, firstStartYear: counted[0]?.startYear ?? null, lastStartYear: counted[counted.length - 1]?.startYear ?? null });

  // What screen readers hear: the new figure, once the reader pauses typing.
  let announced = $state('');
  let announceTimer: ReturnType<typeof setTimeout> | null = null;
  let firstAnnounce = true;
  $effect(() => {
    const split = app.combined ? `: ${moneyHero(base)} base and ${moneyHero(bonusPaid)} bonus` : '';
    if (!app.floorKnown) return;
    const text = `You could spend ${moneyHero(spend)} this year${split}.`;
    if (firstAnnounce) {
      firstAnnounce = false;
      return;
    }
    if (announceTimer) clearTimeout(announceTimer);
    announceTimer = setTimeout(() => (announced = text), 900);
  });

  // The compact bar along the bottom on phones while the answer is out of sight, above or below.
  let heroEl: HTMLElement | undefined = $state();
  let pinned = $state(false);
  onMount(() => {
    if (!heroEl || typeof IntersectionObserver === 'undefined') return;
    const io = new IntersectionObserver(([e]) => (pinned = !e.isIntersecting), { threshold: 0 });
    const target = heroEl.querySelector('.hero-figure');
    if (target) io.observe(target);
    return () => io.disconnect();
  });
</script>

<section class="answer slab" id="answer" aria-label="The answer" bind:this={heroEl}>
  <div class="answers">
    <div class="tested">
      <h1 id="hero-title">{most ? 'What fixed costs could you carry?' : 'How often would it have worked?'}</h1>
      <p class="big tabular">
        {#if !counted.length || !app.floorKnown}…{:else if most}{moneyHero(app.floor)}<small>&nbsp;a year</small>{:else}{percent(worked / counted.length, 0)}{/if}
      </p>
      <p class="verdict">
        {#if counted.length && most && app.floor > 0 && unpaid === 0}Paid in all {counted.length} past start years. <strong>None failed.</strong>{:else if counted.length && most && app.floor <= 0}No amount was paid in every past start year.{:else if counted.length}{worked} of {counted.length} start years succeeded. <strong class={{ bad: unpaid > 0 }}>{unpaid || 'None'} failed.</strong>{:else}Working through the past…{/if}
      </p>
      <p class="test">{#if most && counted.length && app.floorKnown && app.floor <= 0}In at least one past start year there would have been a year with nothing to spend. A large one-off cost can do that, and so can a long wait for income.{:else if most}The most you could commit to housing, food, insurance and transport, rising with prices every year to age {app.plan.person1.age + planHorizon(app.plan)}.{:else}{test}{/if}</p>
    </div>

    <div class="spend">
      <h2>What could you spend this year?</h2>
      <p class="hero-figure big tabular">{moneyHero(spend)}</p>
      <div class={['split-bar', { off: !app.combined }]} aria-hidden="true">
        <span class="split-base" style:width={`${basePct}%`}></span><span class="split-bonus" style:width={`${100 - basePct}%`}></span>
      </div>
      <dl class="facts tabular">
        {#if app.combined}
          <div><dt><span class="swatch swatch-base" aria-hidden="true"></span> Base (fixed costs)</dt><dd>{app.floorKnown ? moneyHero(base) : '…'}</dd></div>
          <div><dt><span class="swatch swatch-bonus" aria-hidden="true"></span> Bonus (variable)</dt><dd>{app.floorKnown ? moneyHero(bonusPaid) : '…'}</dd></div>
        {/if}
        <div><dt>A month</dt><dd>{money(spend / 12, 10)}</dd></div>
        {#if withdrawal > 0.5}
          <div><dt>From the portfolio</dt><dd>{moneyHero(withdrawal)} <span class="share">{percent(withdrawal / Math.max(app.plan.portfolio, 1), 1)}</span></dd></div>
        {:else}
          <div><dt>From the portfolio</dt><dd>nothing</dd></div>
        {/if}
        {#if tax > 0}
          <div><dt>After {percentShort(tax, 1)} tax</dt><dd>about {moneyHero(spend * (1 - tax))}</dd></div>
        {/if}
      </dl>
    </div>
  </div>

  <p class="detail">
    {#if short}
      <span class="bad">When it failed</span>, the money ran out at age {app.plan.person1.age + short.first} at the earliest. After that, the worst year had only {money(short.lowest, 100)} to spend.
    {:else if most && counted.length && app.floor > 0}
      {noBonus ? `The bonus fell to nothing for at least a year in ${noBonus} of ${counted.length} start years.` : 'There was some bonus every year, in every start year.'}
      {#if margin}If returns had been {percentShort(margin.margin, 0)} a year lower, the most fixed costs would have been {moneyHero(margin.withMargin)}.{/if}
    {:else if lean}
      Its lowest single year would have paid {money(lean.spend, 100)}, {lean.years.length === 1 ? `starting in ${lean.years[0]}` : `in ${lean.years.length} start years`}.
    {/if}
    {#if left !== null}Left at the end: {moneyCompact(left)} in the middle case.{/if}
  </p>
  <p class="hero-caution">
    {#if counted.length > 0}{pastCaveat(record, app.plan)}{/if} In today’s dollars. The future could be worse.
    <a href="#limits">What this page does not see ↓</a>
  </p>

  {#if withdrawal < -0.5}<p class="hero-status">Income covers the year, with {moneyHero(-withdrawal)} left to add to the portfolio.</p>{/if}
  {#if alert}<p class="hero-status hero-status-alert"><strong>{status.title}</strong> {status.body}</p>{/if}
  {#if app.combined}<FutureMoneyNote />{/if}
  <p class="sr-only" aria-live="polite" aria-atomic="true">{announced}</p>
</section>

<div class={['pinned', 'no-print', { visible: pinned }]} aria-hidden="true">
  <div class="pinned-inner page">
    {#if counted.length && app.floorKnown}<span class="pinned-number tabular">{#if most}{moneyHero(app.floor)} <small>fixed</small>{:else}{percent(worked / counted.length, 0)} <small>worked</small>{/if}</span>{/if}
    <span class="pinned-path"><MiniPath /></span>
    <span class="pinned-rest tabular"><strong>{moneyHero(spend)}</strong> this year</span>
  </div>
</div>

<style>
  .answer {
    margin: 14px 0;
  }
  .answers {
    display: grid;
    gap: 22px 56px;
  }
  h1,
  h2 {
    font-size: 1.05rem;
    font-weight: 650;
    letter-spacing: 0;
    line-height: 1.4;
    color: var(--muted);
    margin: 0;
  }
  p {
    max-width: none;
  }
  .big {
    margin: 0;
    font-size: clamp(2.5rem, 2rem + 2vw, 3.4rem);
    font-weight: 720;
    font-variation-settings: 'FLAR' 100;
    letter-spacing: -0.03em;
    /* Even digits leave a hole beside every 1 at this size. */
    font-variant-numeric: proportional-nums lining-nums;
    line-height: 1.1;
    white-space: nowrap;
  }
  .tested .big {
    font-size: clamp(3.9rem, 2.9rem + 4vw, 5.5rem);
    line-height: 1;
  }
  .tested .big small {
    font-size: 0.3em;
    letter-spacing: 0;
  }
  .verdict {
    margin: 7px 0 0;
    font-size: 1.05rem;
  }
  .bad {
    color: var(--bad);
  }
  .test {
    margin: 2px 0 0;
    font-size: 0.92rem;
    line-height: 1.45;
    color: var(--muted);
    /* Two lines, whichever strategy is chosen. */
    min-height: 2.9em;
  }
  .facts {
    display: flex;
    flex-wrap: wrap;
    gap: 4px 24px;
    margin: 0;
  }
  .facts dt {
    font-size: 0.82rem;
    color: var(--muted);
    white-space: nowrap;
  }
  .facts dd {
    margin: 0;
    font-weight: 600;
    white-space: nowrap;
  }
  .share {
    font-weight: 400;
    color: var(--muted);
  }
  .split-bar {
    display: flex;
    height: 26px;
    padding-bottom: 5px;
    border-radius: 5px 6px 4px 6px;
    overflow: hidden;
    /* The foot the glaze never reached. */
    background: linear-gradient(to top, var(--clay-side) 5px, transparent 5px);
    margin: 10px 0 8px;
  }
  /* The other strategies have no split; the space stays so that nothing below moves. */
  .split-bar.off {
    visibility: hidden;
  }
  .split-base {
    background: linear-gradient(to bottom, var(--base-hi) 1.5px, var(--base) 4px);
  }
  .split-bonus {
    background: linear-gradient(to bottom, var(--bonus-hi) 1.5px, var(--bonus) 4px);
    border-left: 2px solid var(--paper);
  }
  .detail {
    margin: 8px 0 6px;
    /* Room for the longer wording, when some start years failed. */
    min-height: 4lh;
  }
  .hero-caution {
    margin: 0;
    font-size: 0.88rem;
    line-height: 1.5;
    color: var(--muted);
  }
  .hero-status {
    margin: 10px 0 0;
    padding: 8px 12px;
    border-radius: var(--radius);
    background: var(--base-wash);
    font-size: 0.95rem;
  }
  .hero-status-alert {
    background: var(--bad-wash);
    box-shadow: inset 0 0 0 1px var(--bad);
  }
  @media (max-width: 359px) {
    /* The count and the failures take two lines here. */
    .verdict {
      min-height: 2lh;
    }
  }
  @media (max-width: 719px) {
    /* The longest wording of any strategy, so changing one moves nothing below. */
    .tested {
      min-height: 190px;
    }
    /* Room for the two rows that VISTA needs. */
    .answer {
      margin: 12px 0;
    }
    .detail {
      min-height: 5lh;
    }
    .facts {
      min-height: 6.2rem;
      align-content: flex-start;
    }
  }
  @media (min-width: 720px) {
    .answers {
      grid-template-columns: repeat(2, minmax(0, 1fr));
      align-items: start;
    }
    .detail {
      min-height: 2lh;
    }
  }

  .pinned {
    position: fixed;
    bottom: 0;
    left: 0;
    right: 0;
    z-index: 50;
    background: var(--paper);
    border-radius: 14px 17px 0 0;
    box-shadow: inset 0 1.5px 0 var(--slab-rim), 0 -1px 0 var(--clay-edge), 0 -6px 14px var(--shade);
    transform: translateY(110%);
    transition: transform 0.18s ease;
    visibility: hidden;
  }
  .pinned.visible {
    transform: none;
    visibility: visible;
  }
  .pinned-inner {
    display: flex;
    align-items: center;
    gap: 10px;
    padding-top: 8px;
    padding-bottom: 8px;
  }
  .pinned-number {
    font-size: 1.45rem;
    font-weight: 720;
    white-space: nowrap;
  }
  .pinned-number small {
    font-size: 0.65em;
  }
  .pinned-path {
    flex: 1;
    min-width: 0;
  }
  .pinned-rest {
    font-size: 0.85rem;
    white-space: nowrap;
  }
  @media (min-width: 960px) {
    .pinned {
      display: none;
    }
  }
</style>
