<!--
  The answer: a sentence with the two inputs inside it, then this year's figure (to the nearest
  $100), base + bonus, the split bar, the status line, the after-tax line and one caution. Everything
  else about the figure is in the disclosure under them.
-->
<script lang="ts">
  import { onMount } from 'svelte';
  import { app } from '../state/app.svelte';
  import Fold from '../ui/Fold.svelte';
  import NumericInput from '../ui/NumericInput.svelte';
  import { money, moneyHero, parseMoney, parseNumber, percent, percentShort } from '../format';
  import { PLAN_LIMITS } from '../../engine/plan';
  import { statusSentence } from './status';
  import FutureMoneyNote from './FutureMoneyNote.svelte';

  const r = $derived(app.thisYear.result);
  const spend = $derived(r.spend);
  const base = $derived(r.base);
  /** The part of the bonus actually paid this year (all of it in a normal year). */
  const bonusPaid = $derived(Math.max(r.spend - r.base, 0));
  const share = $derived(r.withdrawalShare);
  const status = $derived(statusSentence(r, app.plan, app.mode, app.floor));
  const tax = $derived(app.plan.taxRate);
  // The hero sentence edits only the age; say so when it has passed the plan-to age set below.
  const shockOnHero = $derived(app.plan.shock.on && app.plan.floorOn && app.floor > 0);
  const pastPlanTo = $derived(!app.plan.person2 && app.plan.person1.age >= app.plan.person1.planToAge);
  const basePct = $derived(spend > 0 ? Math.min(100, Math.max(0, (base / spend) * 100)) : 0);

  const TYPING =
    'Type the portfolio as 1,000,000, 1.2m or 850k: everything you have invested for spending, all accounts together. Age is your age this year.';

  let portfolioMsg = $state<string | null>(null);
  let ageMsg = $state<string | null>(null);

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

  const withdrawLine = $derived.by(() => {
    if (r.withdrawal > 0.5) {
      return `withdraw ${moneyHero(r.withdrawal)}, which is ${percent(share, 1)} of the portfolio`;
    }
    if (r.withdrawal < -0.5) return `income covers it, with ${moneyHero(-r.withdrawal)} left to add to the portfolio`;
    return 'nothing to withdraw: income covers it';
  });
</script>

<section class="hero" id="answer" aria-labelledby="hero-title" bind:this={heroEl}>
  <div class="hero-main">
  <h1 id="hero-title" class="hero-kicker">How much could you spend this year?</h1>

  <p class="hero-sentence">
    With <NumericInput
      variant="inline"
      id="hero-portfolio"
      label="Portfolio, in today’s dollars"
      bind:value={app.plan.portfolio}
      bind:message={portfolioMsg}
      parse={(t) => parseMoney(t)}
      format={(v) => money(v)}
      min={PLAN_LIMITS.portfolio[0]}
      max={PLAN_LIMITS.portfolio[1]}
      describedby="hero-help"
    /> at age <NumericInput
      variant="inline"
      id="hero-age"
      label="Your age this year"
      bind:value={app.plan.person1.age}
      bind:message={ageMsg}
      parse={(t) => parseNumber(t)}
      format={(v) => String(v)}
      integer
      inputmode="numeric"
      min={PLAN_LIMITS.age[0]}
      max={PLAN_LIMITS.age[1]}
      describedby="hero-help"
    />, you could spend
  </p>

  <div class="hero-figure">
    <p class="hero-number"><span class="big tabular">{moneyHero(spend)}</span> <span class="this-year">this year.</span></p>
  </div>

  <p class="hero-split tabular">
    <span class="nowrap"><span class="swatch swatch-base" aria-hidden="true"></span> {moneyHero(base)} base</span>
    + <span class="nowrap"><span class="swatch swatch-bonus" aria-hidden="true"></span> {moneyHero(bonusPaid)} bonus</span>
    <span class="dot" aria-hidden="true">·</span> <span class="nowrap">{money(spend / 12, 10)} a month</span>
    <span class="dot" aria-hidden="true">·</span> {withdrawLine}
  </p>

  <div class="split-bar" aria-hidden="true">
    <span class="split-base" style:width={`${basePct}%`}></span><span class="split-bonus" style:width={`${100 - basePct}%`}></span>
  </div>
  <p class="split-legend small muted">
    The <strong class="ink">base</strong> is the steadier part, the <strong class="ink">bonus</strong> the part most likely to shrink after a
    bad year.
  </p>

  </div>
  <div class="hero-side">
  <p class={['hero-status', { 'hero-status-alert': r.status !== 'normal' || (r.cutLimit.bound && r.cutLimit.held >= 0.005) }]}><strong>{status.title}</strong> {status.body}</p>
  <FutureMoneyNote />

  {#if tax > 0}
    <p class="hero-tax">
      After tax at {percentShort(tax, 1)} (a rough figure): about <strong class="tabular">{moneyHero(app.thisYear.afterTax.spend)}</strong> to spend,
      {money(app.thisYear.afterTax.monthlySpend, 10)} a month.
    </p>
  {/if}

  <p class="hero-caution">
    This comes from a rule and past data, not a forecast: markets could do worse than anything in the record.
    <a href="#limits">What this page does not see</a>.
  </p>
  <p class="hero-units small muted">All amounts are in today’s dollars, after inflation{#if tax <= 0}{' '}and before tax{/if}.</p>

  <div class="no-print">
  <Fold summary="What could change this figure, and how to type yours">
    <p>
      {#if shockOnHero}With the shock rule on, the bonus is what gets held back after a bad year.{:else}With the shock rule off, as here, the
      whole figure moves with markets{#if app.plan.cutLimit.on}, though the limit on cuts keeps a fall from one year to the next to {percentShort(app.plan.cutLimit.maxCut, 0)} or less while the money lasts{/if}: the split is a way of reading it, for example to cover fixed costs from the base.{/if}
      {#if app.floor > 0}What holds is the floor{#if app.plan.cutLimit.on}{' '}and the limit on cuts{/if}, and only as long as the money lasts.{:else if app.plan.cutLimit.on}What holds is the limit on cuts, and only as long as the money lasts.{/if}
    </p>
    <p>{TYPING}</p>
  </Fold>
  </div>
  <p class="sr-only" id="hero-help">{TYPING}</p>
  <div aria-live="polite">
    {#if portfolioMsg || ageMsg}
      <p class="hero-msg">
        {#if portfolioMsg}<span id="hero-portfolio-msg">Portfolio: {portfolioMsg}</span>{/if}
        {#if ageMsg}<span id="hero-age-msg">Age: {ageMsg}</span>{/if}
      </p>
    {/if}
    {#if pastPlanTo}
      <p class="hero-note">
        Age {app.plan.person1.age} is at or past the plan-to age of {app.plan.person1.planToAge}, so the plan looks 10 years ahead. Change the plan-to
        age under People and plan length.
      </p>
    {/if}
  </div>

  </div>
  <p class="sr-only" aria-live="polite" aria-atomic="true">{announced}</p>
</section>

<div class={['pinned', 'no-print', { visible: pinned }]} aria-hidden="true">
  <div class="pinned-inner page">
    <span class="pinned-number tabular">{moneyHero(spend)}</span>
    <span class="pinned-rest tabular">this year · <span class="swatch swatch-base"></span> {moneyHero(base)} + <span class="swatch swatch-bonus"></span> {moneyHero(bonusPaid)}</span>
  </div>
</div>

<style>
  .hero {
    padding: 28px 0 32px;
    margin-bottom: 8px;
    border-bottom: 2px solid var(--ink);
  }
  .hero-kicker {
    font-family: var(--sans);
    font-size: 0.82rem;
    font-weight: 700;
    letter-spacing: 0.08em;
    text-transform: uppercase;
    color: var(--muted);
    margin: 0 0 14px;
  }
  .hero-sentence {
    font-family: var(--serif);
    font-size: clamp(1.6rem, 1.1rem + 2.4vw, 2.6rem);
    font-weight: 420;
    font-variation-settings: 'opsz' 72;
    line-height: 1.35;
    margin: 0;
    max-width: 26ch;
  }
  .hero-sentence :global(.inline-wrap) {
    display: inline-grid;
    vertical-align: baseline;
    max-width: 100%;
  }
  .hero-sentence :global(.inline-wrap::after),
  .hero-sentence :global(.inline-input) {
    grid-area: 1 / 1;
    font: inherit;
    font-weight: 600;
    font-variant-numeric: tabular-nums lining-nums;
    padding: 0 0.12em;
    border-bottom: 2px solid transparent;
    line-height: 1.15;
    white-space: pre;
  }
  .hero-sentence :global(.inline-wrap::after) {
    content: attr(data-text);
    visibility: hidden;
    overflow: hidden;
  }
  .hero-sentence :global(.inline-input) {
    width: 100%;
    min-width: 1.6ch;
    font: inherit;
    font-weight: 600;
    font-variant-numeric: tabular-nums lining-nums;
    color: var(--ink);
    background: var(--surface);
    border: 0;
    border-bottom: 2px solid var(--ink);
    border-radius: 2px 2px 0 0;
    margin: 0;
    box-shadow: inset 0 -0.12em 0 var(--wash);
  }
  .hero-sentence :global(.inline-input:hover) {
    background: var(--wash);
  }
  .hero-sentence :global(.inline-input:focus-visible) {
    outline-offset: 3px;
  }
  .hero-sentence :global(.inline-input[aria-invalid='true']) {
    border-bottom-color: var(--bad);
  }
  .hero-number {
    margin: 2px 0 10px;
    max-width: none;
    display: flex;
    flex-wrap: wrap;
    align-items: baseline;
    column-gap: 0.4em;
  }
  .big {
    font-family: var(--serif);
    font-size: clamp(3.6rem, 2rem + 7.5vw, 7.25rem);
    font-weight: 600;
    font-variation-settings: 'opsz' 144;
    letter-spacing: -0.025em;
    line-height: 1;
  }
  .this-year {
    font-family: var(--serif);
    font-size: clamp(1.6rem, 1.1rem + 2.4vw, 2.6rem);
    font-variation-settings: 'opsz' 72;
  }
  .hero-split {
    font-size: 1.05rem;
    margin: 0 0 12px;
    max-width: 62ch;
  }
  .nowrap {
    white-space: nowrap;
  }
  .dot {
    color: var(--muted);
    padding: 0 0.15em;
  }
  .split-bar {
    display: flex;
    height: 14px;
    max-width: 640px;
    background: var(--rule);
    margin: 0 0 8px;
  }
  .split-base {
    background: var(--base);
  }
  .split-bonus {
    background: var(--bonus);
    border-left: 2px solid var(--paper);
  }
  .split-legend {
    max-width: 640px;
    margin-bottom: 16px;
  }
  .ink {
    color: var(--ink);
  }
  .hero-status {
    margin: 0 0 8px;
    padding-left: 12px;
    border-left: 3px solid var(--base);
  }
  .hero-status-alert {
    border-left-color: var(--bad);
  }
  .hero-tax {
    margin: 0 0 8px;
  }
  .hero-caution {
    margin: 12px 0 8px;
    font-size: 0.95rem;
  }
  .hero-units {
    margin: 0;
  }
  .hero-note {
    margin: 8px 0 0;
    font-size: 0.9rem;
    padding-left: 12px;
    border-left: 3px solid var(--bonus);
  }
  .hero-msg {
    margin: 8px 0 0;
    color: var(--bad);
    font-size: 0.9rem;
    display: flex;
    flex-direction: column;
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
    align-items: baseline;
    gap: 10px;
    padding-top: 8px;
    padding-bottom: 8px;
  }
  .pinned-number {
    font-family: var(--serif);
    font-size: 1.5rem;
    font-weight: 600;
  }
  .pinned-rest {
    font-size: 0.9rem;
    color: var(--muted);
  }
  @media (min-width: 960px) {
    .pinned {
      display: none;
    }
    .hero {
      padding: 44px 0 44px;
      margin-bottom: 40px;
      display: grid;
      grid-template-columns: minmax(0, 1fr) minmax(260px, 340px);
      column-gap: 56px;
      align-items: end;
    }
    .hero-side {
      border-top: 1px solid var(--ink);
      padding-top: 14px;
      font-size: 0.95rem;
    }
    .hero-side .hero-status {
      margin-bottom: 14px;
    }
    .hero-sentence {
      max-width: 22ch;
    }
  }
</style>
