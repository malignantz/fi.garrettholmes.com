<!--
  The answer: this year's figure (to the nearest $100), the split bar, four facts and one caution.
  The inputs are beside it (bench/Dials.svelte), and the explanation is one tap away.
-->
<script lang="ts">
  import { onMount } from 'svelte';
  import { app } from '../state/app.svelte';
  import { money, moneyHero, percent, percentShort } from '../format';
  import { statusSentence } from './status';
  import MiniPath from '../bench/MiniPath.svelte';
  import { results } from '../sections/parts/shared.svelte';
  import FutureMoneyNote from './FutureMoneyNote.svelte';

  const r = $derived(app.thisYear.result);
  const spend = $derived(r.spend);
  const base = $derived(r.base);
  /** The part of the bonus actually paid this year (all of it in a normal year). */
  const bonusPaid = $derived(Math.max(r.spend - r.base, 0));
  const share = $derived(r.withdrawalShare);
  const status = $derived(statusSentence(r, app.plan, app.mode, app.floor));
  const tax = $derived(app.plan.taxRate);
  const shockOnHero = $derived(app.plan.shock.on && app.plan.floorOn && app.floor > 0);
  const alert = $derived(r.status !== 'normal' || (r.cutLimit.bound && r.cutLimit.held >= 0.005));
  const basePct = $derived(spend > 0 ? Math.min(100, Math.max(0, (base / spend) * 100)) : 0);

  // A floor that past markets could not have paid belongs beside the figure, not only under the picture.
  const counted = $derived((app.paths.data?.lines ?? []).filter((l) => !l.partial));
  const unpaid = $derived(counted.filter((l) => l.failed.length > 0).length);

  // What screen readers hear: the new figure, once the reader pauses typing.
  let announced = $state('');
  let announceTimer: ReturnType<typeof setTimeout> | null = null;
  let firstAnnounce = true;
  $effect(() => {
    const text = `You could spend ${moneyHero(spend)} this year: ${moneyHero(base)} base and ${moneyHero(bonusPaid)} bonus.`;
    if (firstAnnounce) {
      firstAnnounce = false;
      return;
    }
    if (announceTimer) clearTimeout(announceTimer);
    announceTimer = setTimeout(() => (announced = text), 900);
  });

  // The compact bar pinned to the top on phones once the answer has scrolled away.
  let heroEl: HTMLElement | undefined = $state();
  let pinned = $state(false);
  onMount(() => {
    if (!heroEl || typeof IntersectionObserver === 'undefined') return;
    const io = new IntersectionObserver(([e]) => (pinned = !e.isIntersecting && e.boundingClientRect.top < 0), { threshold: 0 });
    const target = heroEl.querySelector('.hero-figure');
    if (target) io.observe(target);
    return () => io.disconnect();
  });
</script>

<section class="answer" id="answer" aria-labelledby="hero-title" bind:this={heroEl}>
  <h1 id="hero-title">How much could you spend this year?</h1>
  <div class="row">
    <p class="hero-figure big tabular">{moneyHero(spend)}</p>
    <dl class="facts tabular">
      <div><dt><span class="swatch swatch-base" aria-hidden="true"></span> Base</dt><dd>{moneyHero(base)}</dd></div>
      <div><dt><span class="swatch swatch-bonus" aria-hidden="true"></span> Bonus</dt><dd>{moneyHero(bonusPaid)}</dd></div>
      <div><dt>A month</dt><dd>{money(spend / 12, 10)}</dd></div>
      {#if r.withdrawal > 0.5}
        <div><dt>Withdraw</dt><dd>{moneyHero(r.withdrawal)} <span class="share">{percent(share, 1)}</span></dd></div>
      {:else}
        <div><dt>Withdraw</dt><dd>nothing</dd></div>
      {/if}
      {#if tax > 0}
        <div><dt>After {percentShort(tax, 1)} tax</dt><dd>about {moneyHero(app.thisYear.afterTax.spend)}</dd></div>
      {/if}
    </dl>
  </div>
  <div class="split-bar" aria-hidden="true">
    <span class="split-base" style:width={`${basePct}%`}></span><span class="split-bonus" style:width={`${100 - basePct}%`}></span>
  </div>

  {#if r.withdrawal < -0.5}<p class="hero-status">Income covers the year, with {moneyHero(-r.withdrawal)} left to add to the portfolio.</p>{/if}
  {#if alert}<p class="hero-status hero-status-alert"><strong>{status.title}</strong> {status.body}</p>{/if}
  {#if unpaid > 0}<p class="hero-status hero-status-alert"><strong>In the past, this floor would have gone unpaid in {unpaid} of {counted.length} start years.</strong> Lower the floor and watch the red below shrink.</p>{/if}
  <FutureMoneyNote />

  <p class="hero-caution">
    In today’s dollars. This comes from a rule and past data, not a forecast: markets could do worse than anything in the record.
    <a href="#limits">What this page does not see</a>.
  </p>
  <details class="explain">
    <summary>What do base and bonus mean?</summary>
    <p>
      The <strong>base</strong> is the steadier part of the figure and the <strong>bonus</strong> the part most likely
      to shrink after a bad year. {#if shockOnHero}With the shock rule on, the bonus is what gets held back.{:else}With the shock rule off,
      as here, the whole figure moves with markets{#if app.plan.cutLimit.on}, though the limit on cuts keeps a fall from one year to the next to {percentShort(app.plan.cutLimit.maxCut, 0)} or less while the money lasts{/if}: the split is a way of reading it, for example to cover fixed costs from the base.{/if}
      {#if app.floor > 0}What holds is the floor{#if app.plan.cutLimit.on}{' '}and the limit on cuts{/if}, and only as long as the money lasts.{:else if app.plan.cutLimit.on}What holds is the limit on cuts, and only as long as the money lasts.{/if}
    </p>
    {#if !alert}<p><strong>{status.title}</strong> {status.body}</p>{/if}
  </details>
  <p class="sr-only" aria-live="polite" aria-atomic="true">{announced}</p>
</section>

<div class={['pinned', 'no-print', { visible: pinned }]} aria-hidden="true">
  <div class="pinned-inner page">
    <span class="pinned-number tabular">{moneyHero(spend)}</span>
    <span class="pinned-rest">this year</span>
    <span class="pinned-path"><MiniPath /></span>
    <span class="pinned-rest tabular">{results.replayYear}</span>
  </div>
</div>

<style>
  h1 {
    font-family: var(--sans);
    font-size: 1rem;
    font-weight: 600;
    letter-spacing: 0;
    line-height: 1.4;
    color: var(--muted);
    margin: 0;
  }
  .row {
    display: flex;
    flex-wrap: wrap;
    align-items: flex-end;
    gap: 6px 36px;
  }
  .big {
    margin: 0;
    font-family: var(--serif);
    font-size: clamp(3.4rem, 2.4rem + 4vw, 5.25rem);
    font-weight: 600;
    font-variation-settings: 'opsz' 144;
    letter-spacing: -0.025em;
    line-height: 1.05;
  }
  .facts {
    display: flex;
    flex-wrap: wrap;
    gap: 4px 24px;
    margin: 0 0 8px;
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
    height: 12px;
    background: var(--rule);
    margin: 8px 0 10px;
  }
  .split-base {
    background: var(--base);
  }
  .split-bonus {
    background: var(--bonus);
    border-left: 2px solid var(--paper);
  }
  .hero-status {
    margin: 0 0 8px;
    padding-left: 12px;
    border-left: 3px solid var(--base);
    font-size: 0.95rem;
    max-width: none;
  }
  .hero-status-alert {
    border-left-color: var(--bad);
  }
  .hero-caution {
    margin: 0;
    font-size: 0.88rem;
    line-height: 1.5;
    color: var(--muted);
    max-width: none;
  }
  .explain {
    font-size: 0.92rem;
  }
  .explain summary {
    cursor: pointer;
    min-height: 32px;
    padding: 4px 0;
    width: fit-content;
  }

  .pinned {
    position: fixed;
    top: 0;
    left: 0;
    right: 0;
    z-index: 50;
    background: var(--paper);
    border-bottom: 1px solid var(--line);
    transform: translateY(-110%);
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
    font-family: var(--serif);
    font-size: 1.5rem;
    font-weight: 600;
  }
  .pinned-path {
    flex: 1;
    min-width: 0;
  }
  .pinned-rest {
    font-size: 0.85rem;
    color: var(--muted);
  }
  @media (min-width: 960px) {
    .pinned {
      display: none;
    }
  }
</style>
