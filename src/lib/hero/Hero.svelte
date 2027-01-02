<!--
  The answer: the most fixed costs that never failed (or, for a floor the reader typed and for the other
  strategies, how many past start years the plan would have got through), with its caveat, and the first year's figure under the chosen strategy with what it is made of. Every line keeps its place
  when the figures change, so a slider above never pushes the page about.
-->
<script lang="ts">
  import { onMount } from 'svelte';
  import { app } from '../state/app.svelte';
  import { money, moneyHero, percent, percentShort } from '../format';
  import { planHorizon } from '../../engine/plan';
  import { pastCaveat, ssCondition } from '../caveat';
  import { statusSentence } from './status';
  import MiniPath from '../bench/MiniPath.svelte';
  import { leanest, shortfall } from '../bench/stage';
  import FutureMoneyNote from './FutureMoneyNote.svelte';
  import Fold from '../ui/Fold.svelte';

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
    if (paths && paths.floor > 0) return `Success: the base of ${money(paths.floor)} paid ${until}.`;
    if (!paths || paths.rule === 'vpw' || paths.rule === 'combined') return 'It spends a share of what is left, so it cannot fail. Judge it by its lowest year.';
    return `Success: ${paths.rule === 'fixed' ? 'the full amount' : 'what the strategy asked for'} paid ${until}.`;
  });
  /** The most fixed costs are the answer while the page works them out; a typed figure is tested instead. */
  const most = $derived(app.combined && app.floorSource === 'worked-out');
  const noBonus = $derived(counted.filter((l) => l.spend.some((s, i) => s - l.base[i] < 0.5)).length);
  const margin = $derived(app.fixedCosts.data);
  const lean = $derived(leanest(counted));
  const record = $derived({ windows: counted.length, firstStartYear: counted[0]?.startYear ?? null, lastStartYear: counted[counted.length - 1]?.startYear ?? null });

  /** Each past start year as a bar, as tall as the market was good to it: the record the answer rests on. */
  const marks = $derived.by(() => {
    const high = Math.max(0, ...counted.map((l) => l.levelRate));
    return high > 0 ? counted.map((l, i) => `M${i} 100V${(100 - (88 * l.levelRate) / high).toFixed(1)}h.86V100z`).join('') : '';
  });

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

<section class="answer" id="answer" aria-label="The answer" bind:this={heroEl}>
  {#if marks}<svg class="past no-print" viewBox={`0 0 ${counted.length} 100`} preserveAspectRatio="none" aria-hidden="true"><path d={marks} /></svg>{/if}
  <div class="page">
  <div class="answers">
    <div class="tested">
      <h1 id="hero-title">{most ? 'What fixed costs could you carry?' : 'How often would it have worked?'}</h1>
      <p class="big tabular">
        {#if !counted.length || !app.floorKnown}…{:else if most}{moneyHero(app.floor)}<small>&nbsp;a year</small>{:else}{percent(worked / counted.length, 0)}{/if}
      </p>
      <p class="verdict">
        {#if counted.length && most && app.floor > 0 && unpaid === 0}<span>Paid in all {counted.length} past start years.</span> <strong class="count">None failed.</strong>{:else if counted.length && most && app.floor <= 0}No amount was paid in every past start year.{:else if counted.length}<span>{worked} of {counted.length} start years succeeded.</span> <strong class={['count', { bad: unpaid > 0 }]}>{unpaid || 'None'} failed.</strong>{:else}Working through the past…{/if}
      </p>
      <p class="test">{#if most && counted.length && app.floorKnown && app.floor <= 0}In at least one there would have been a year with nothing to spend.{:else if most}The most you could commit to housing, food and bills, to age {app.plan.person1.age + planHorizon(app.plan)}.{:else}{test}{/if}</p>
    </div>

    <div class="spend">
      <h2>What could you spend this year?</h2>
      <p class="hero-figure big tabular">{moneyHero(spend)}</p>
      <div class="made-of">
      <div class="split-bar" aria-hidden="true">
        {#if app.combined}<span class="split-base" style:width={`${basePct}%`}></span><span class="split-bonus" style:width={`${100 - basePct}%`}></span>{:else}<span class="split-plain"></span>{/if}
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
  </div>

  <p class="detail tabular">
    {#if short}
      <strong>When it failed</strong>, the money ran out at age {app.plan.person1.age + short.first} at the earliest, leaving as little as {money(short.lowest, 100)} a year.
    {:else if most && counted.length && app.floor > 0}
      {noBonus ? `The bonus fell to nothing for at least a year in ${noBonus} of ${counted.length} start years.` : 'There was some bonus every year, in every start year.'}
    {:else if lean}
      Lowest single year: {money(lean.spend, 100)}, {lean.years.length === 1 ? `starting in ${lean.years[0]}` : `in ${lean.years.length} start years`}.
    {/if}
  </p>
  <p class="hero-caution">In the past only, {ssCondition(app.plan)}. The future could be worse.</p>
  <div class="hero-more">
    <Fold summary="What this rests on">
      {#if counted.length > 0}<p>{pastCaveat(record, app.plan)}</p>{/if}
      {#if most && margin && app.floor > 0}<p>If returns had been {percentShort(margin.margin, 0)} a year lower, the most fixed costs would have been {moneyHero(margin.withMargin)}.</p>{/if}
      {#if most && app.floor <= 0}<p>A large one-off cost can leave a year with nothing to spend, and so can a long wait for income.</p>{/if}
      <p>All amounts are in today’s dollars. <a href="#limits">What this page does not see ↓</a></p>
    </Fold>
  </div>

  {#if withdrawal < -0.5}<p class="hero-status">Income covers the year, with {moneyHero(-withdrawal)} left to add to the portfolio.</p>{/if}
  {#if alert}<p class="hero-status hero-status-alert"><strong>{status.title}</strong> {status.body}</p>{/if}
  {#if app.combined}<FutureMoneyNote />{/if}
  <p class="sr-only" aria-live="polite" aria-atomic="true">{announced}</p>
  </div>
</section>

<div class={['pinned', 'no-print', { visible: pinned }]} aria-hidden="true">
  <div class="pinned-inner page">
    {#if counted.length && app.floorKnown}<span class="pinned-number tabular">{#if most}{moneyHero(app.floor)} <small>fixed</small>{:else}{percent(worked / counted.length, 0)} <small>worked</small>{/if}</span>{/if}
    <span class="pinned-path"><MiniPath /></span>
    <span class="pinned-rest tabular"><strong>{moneyHero(spend)}</strong> this year</span>
  </div>
</div>

<style>
  /* A field of colour across the page. Behind the words, faintly: how good each past start year was. */
  .answer {
    position: relative;
    margin-top: 16px;
    padding: 20px 0 48px;
    background: linear-gradient(to bottom, var(--field), var(--field-deep));
    color: var(--on-field);
    box-shadow:
      inset 0 1px 0 rgba(255, 255, 255, 0.14),
      inset 0 8px 14px -8px rgba(0, 0, 0, 0.45);
  }
  .past {
    position: absolute;
    inset: auto 0 0;
    width: 100%;
    height: 84%;
    fill: var(--field-mark);
    opacity: 0.4;
  }
  .answer > .page {
    position: relative;
  }
  .answers {
    display: grid;
    gap: 18px 56px;
  }
  h1,
  h2 {
    font-size: 1.15rem;
    font-weight: 600;
    letter-spacing: 0;
    line-height: 1.4;
  }
  p {
    max-width: none;
  }
  .big {
    margin: 0;
    font-family: var(--display);
    font-weight: 700;
    font-size: clamp(2.5rem, 2rem + 2vw, 3.3rem);
    letter-spacing: -0.03em;
    line-height: 1.1;
    white-space: nowrap;
  }
  .tested .big {
    font-size: clamp(4.2rem, 3.1rem + 4.2vw, 6.2rem);
    line-height: 0.98;
  }
  .tested .big small {
    font-size: 0.28em;
    font-weight: 600;
    letter-spacing: 0;
  }
  .verdict {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 2px 10px;
    margin: 4px 0 0;
    min-height: 32px;
    font-size: 1.05rem;
  }
  /* How many failed, on a light plate so that the colour of a failure is the same here as below. */
  .count {
    padding: 2px 10px 3px;
    border-radius: 7px;
    background: var(--paper);
    color: var(--ink);
    font-weight: 700;
    white-space: nowrap;
  }
  .count.bad {
    color: var(--bad);
  }
  .test {
    margin: 4px 0 0;
    font-size: 0.92rem;
    line-height: 1.45;
    color: var(--on-field-soft);
    /* Two lines, whichever strategy is chosen. */
    min-height: 2.9em;
  }
  .made-of {
    margin-top: 8px;
    padding: 12px 16px 10px;
    border-radius: 12px;
    background: var(--paper);
    color: var(--ink);
    box-shadow:
      0 1px 1px rgba(0, 0, 0, 0.3),
      0 14px 24px -12px rgba(0, 0, 0, 0.6);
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
    font-weight: 700;
    white-space: nowrap;
  }
  .share {
    font-weight: 400;
    color: var(--muted);
  }
  .split-bar {
    display: flex;
    gap: 2px;
    height: 18px;
    margin: 0 0 8px;
    border-radius: 5px;
    overflow: hidden;
  }
  .split-bar span {
    transition: width 0.2s ease-out;
    box-shadow:
      inset 0 1px 0 rgba(255, 255, 255, 0.35),
      inset 0 -2px 0 rgba(0, 0, 0, 0.14);
  }
  .split-base {
    background: var(--base);
  }
  .split-bonus {
    background: var(--bonus);
  }
  .split-plain {
    width: 100%;
    background: var(--compare);
  }
  .detail {
    margin: 14px 0 6px;
    /* Room for the longer wording, when some start years failed. */
    min-height: 3lh;
  }
  .detail strong {
    font-weight: 700;
  }
  .hero-caution {
    margin: 0;
    font-size: 0.88rem;
    line-height: 1.5;
    color: var(--on-field-soft);
  }
  .hero-more :global(.fold > summary) {
    color: var(--on-field);
    font-size: 0.88rem;
  }
  .hero-more :global(.fold > summary:hover) {
    text-decoration: underline;
  }
  .hero-more a {
    color: var(--on-field);
    text-decoration-color: currentColor;
  }
  .hero-status {
    margin: 12px 0 0;
    padding: 8px 14px;
    border-radius: 10px;
    background: var(--paper);
    color: var(--ink);
    font-size: 0.95rem;
  }
  .hero-status-alert {
    background: var(--bad-wash);
  }
  .answer :global(:focus-visible) {
    outline-color: var(--on-field);
  }
  @media (max-width: 359px) {
    /* The count and the failures take two lines here. */
    .verdict {
      min-height: 62px;
    }
  }
  @media (max-width: 719px) {
    /* Room for the two rows that VISTA needs. */
    .facts {
      min-height: 6.2rem;
      align-content: flex-start;
    }
    .made-of {
      margin-inline: -4px;
    }
  }
  @media (min-width: 720px) {
    .answers {
      grid-template-columns: repeat(2, minmax(0, 1fr));
      align-items: start;
    }
    .detail {
      min-height: 1lh;
    }
  }

  .pinned {
    position: fixed;
    bottom: 0;
    left: 0;
    right: 0;
    z-index: 30;
    background: var(--field);
    color: var(--on-field);
    border-radius: 16px 16px 0 0;
    box-shadow:
      inset 0 1px 0 rgba(255, 255, 255, 0.25),
      0 -8px 24px -6px rgba(40, 5, 30, 0.5);
    transform: translateY(120%);
    transition: transform 0.22s ease-out;
    visibility: hidden;
  }
  .pinned.visible {
    transform: none;
    visibility: visible;
  }
  .pinned-inner {
    display: flex;
    align-items: center;
    gap: 12px;
    padding-top: 9px;
    padding-bottom: 9px;
  }
  .pinned-number {
    font-family: var(--display);
    font-weight: 700;
    font-size: 1.5rem;
    white-space: nowrap;
  }
  .pinned-number small {
    font-size: 0.65em;
    font-weight: 600;
  }
  .pinned-path {
    flex: 1;
    min-width: 0;
    padding: 4px 5px 0;
    border-radius: 7px;
    background: var(--paper);
    overflow: hidden;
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
