<!--
  The answer: the first year's figure under the chosen strategy, what it is made of, and how the plan
  would have fared in the past. The one caveat on the past figures sits right under them.
-->
<script lang="ts">
  import { onMount } from 'svelte';
  import { app } from '../state/app.svelte';
  import { money, moneyCompact, moneyHero, percent, percentShort } from '../format';
  import { pastCaveat } from '../caveat';
  import { statusSentence } from './status';
  import MiniPath from '../bench/MiniPath.svelte';
  import { leanest } from '../bench/stage';
  import { results } from '../sections/parts/shared.svelte';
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
  const lean = $derived(leanest(counted));
  const left = $derived(app.sim.data?.endBalances.p50 ?? null);
  const record = $derived({ windows: counted.length, firstStartYear: counted[0]?.startYear ?? null, lastStartYear: counted[counted.length - 1]?.startYear ?? null });

  // What screen readers hear: the new figure, once the reader pauses typing.
  let announced = $state('');
  let announceTimer: ReturnType<typeof setTimeout> | null = null;
  let firstAnnounce = true;
  $effect(() => {
    const split = app.combined ? `: ${moneyHero(base)} base and ${moneyHero(bonusPaid)} bonus` : '';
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

<section class="answer" id="answer" aria-labelledby="hero-title" bind:this={heroEl}>
  <h1 id="hero-title">How much could you spend this year?</h1>
  <div class="row">
    <p class="hero-figure big tabular">{moneyHero(spend)}</p>
    <dl class="facts tabular">
      {#if app.combined}
        <div><dt><span class="swatch swatch-base" aria-hidden="true"></span> Base</dt><dd>{moneyHero(base)}</dd></div>
        <div><dt><span class="swatch swatch-bonus" aria-hidden="true"></span> Bonus</dt><dd>{moneyHero(bonusPaid)}</dd></div>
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
  {#if app.combined}
    <div class="split-bar" aria-hidden="true">
      <span class="split-base" style:width={`${basePct}%`}></span><span class="split-bonus" style:width={`${100 - basePct}%`}></span>
    </div>
  {/if}

  {#if withdrawal < -0.5}<p class="hero-status">Income covers the year, with {moneyHero(-withdrawal)} left to add to the portfolio.</p>{/if}
  {#if alert}<p class="hero-status hero-status-alert"><strong>{status.title}</strong> {status.body}</p>{/if}
  {#if app.combined}<FutureMoneyNote />{/if}

  {#if paths && counted.length > 0}
    <h2>In the past</h2>
    <dl class="record tabular">
      <div class={{ short: unpaid > 0 }}>
        <dt>{paths.floor > 0 ? 'Floor would have been paid in full' : 'Money would have lasted the whole plan'}</dt>
        <dd>{counted.length - unpaid} of {counted.length} <span class="unit">start years</span></dd>
      </div>
      {#if lean}
        <div>
          <dt>Leanest single year</dt>
          <dd>{moneyHero(lean.spend)} <span class="unit">{lean.years.length === 1 ? `starting in ${lean.years[0]}` : `from ${lean.years.length} start years`}</span></dd>
        </div>
      {/if}
      {#if left !== null}
        <div><dt>Left at the end</dt><dd>{moneyCompact(left)} <span class="unit">in the middle case</span></dd></div>
      {/if}
    </dl>
  {/if}
  <p class="hero-caution">
    {#if counted.length > 0}{pastCaveat(record, app.plan)}{/if} In today’s dollars. The future could be worse.
    <a href="#limits">What this page does not see</a>
  </p>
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
  .answer {
    padding-top: 24px;
  }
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
  h2 {
    font-family: var(--sans);
    font-size: 1rem;
    font-weight: 600;
    color: var(--muted);
    margin: 18px 0 4px;
  }
  .record {
    display: grid;
    gap: 10px 32px;
    margin: 0 0 10px;
  }
  .record dt {
    font-size: 0.88rem;
    line-height: 1.35;
  }
  .record dd {
    margin: 0;
    font-size: 1.35rem;
    font-weight: 600;
  }
  .unit {
    font-size: 0.88rem;
    font-weight: 400;
    color: var(--muted);
  }
  .short dd {
    color: var(--bad);
  }
  @media (min-width: 720px) {
    .record {
      grid-template-columns: repeat(3, auto);
      justify-content: space-between;
    }
  }

  .pinned {
    position: fixed;
    bottom: 0;
    left: 0;
    right: 0;
    z-index: 50;
    background: var(--paper);
    border-top: 1px solid var(--line);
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
