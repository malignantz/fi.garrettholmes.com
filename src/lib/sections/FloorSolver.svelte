<!--
  "What floor can this plan carry?": the highest floor that never failed for these inputs, and the
  portfolio a chosen floor would have needed. Both are worked out only once the section is near
  the screen (each takes a few hundred milliseconds), then follow the inputs.
-->
<script lang="ts">
  import { tick } from 'svelte';
  import { app } from '../state/app.svelte';
  import Section from '../ui/Section.svelte';
  import MoneyField from '../ui/MoneyField.svelte';
  import Notice from '../ui/Notice.svelte';
  import { visible } from '../charts/visible';
  import { money, percent } from '../format';
  import { pastCaveat } from '../caveat';

  let started = $state(false);
  function start(): void {
    started = true;
    app.ensureSolver();
    app.ensurePortfolioForFloor(target);
  }

  // The floor typed for the reverse question; starts at the floor in effect (or 3% of the portfolio).
  let target = $state(Math.round(app.floor > 0 ? app.floor : app.plan.floorShare * app.plan.portfolio));
  let targetMsg = $state<string | null>(null);
  $effect(() => {
    if (started && Number.isFinite(target) && target > 0) app.ensurePortfolioForFloor(target);
  });

  const slot = $derived(app.solver);
  const safe = $derived(slot.data?.safeFloor ?? null);
  const need = $derived(slot.data?.portfolioForFloor ?? null);
  const running = $derived(slot.status === 'running');
  const floor = $derived(app.floor);
  const portfolio = $derived(app.plan.portfolio);
  const n = $derived(safe?.startYearsTested ?? app.sim.data?.windows ?? 0);

  const lead = $derived.by(() => {
    if (!safe) return 'The highest floor that never failed in the past start years, and the portfolio a floor would need.';
    if (safe.value === null || safe.value <= 0) return 'With these inputs, no floor above zero was paid in every past start year.';
    const share = portfolio > 0 ? `, ${percent(safe.value / portfolio, 2)} of the portfolio` : '';
    return `With these inputs, the highest floor that was paid in every one of the ${n} past start years was ${money(safe.value)} a year${share}.`;
  });

  const needRatio = $derived(need && need.result.value !== null && portfolio > 0 ? need.result.value / portfolio : null);
  const margin = $derived(safe?.value != null && floor > 0 ? safe.value - floor : null);

  let usedMsg = $state('');
  let usedEl: HTMLElement | undefined = $state();
  async function useIt(): Promise<void> {
    if (!safe || safe.value === null) return;
    app.plan.floorOn = true;
    app.setFloor(safe.value);
    // The button disables itself; put focus on the message that says what happened.
    usedMsg = `The plan’s floor is now ${money(safe.value)}. It has no margin: this is the edge of what the past allowed.`;
    await tick();
    usedEl?.focus();
  }
</script>

<Section id="floor-solver" title="What floor can this plan carry?" {lead} busy={running && !!slot.data}>
  <div {@attach visible(start)}>
    {#if slot.status === 'error'}
      <Notice level="bad">This could not be worked out ({slot.error}). Change any input to try again.</Notice>
    {/if}

    <div class={['answers', { stale: running && !!slot.data }]}>
      <div class="answer">
        <h3>Highest floor that never failed</h3>
        {#if safe}
          <p class="big">{safe.value !== null && safe.value > 0 ? money(safe.value) : 'None'}</p>
          {#if safe.value !== null && safe.value > 0}
            <p class="small">
              {#if margin !== null}
                {#if margin > 0.5}Your floor of {money(floor)} is {money(margin)} below it.{:else if margin < -0.5}Your floor of {money(floor)} is {money(-margin)} above it, so
                  in at least one past start year it could not have been paid.{:else}Your floor is at that edge.{/if}
              {:else}The floor is off at the moment.{/if}
              {#if safe.atUpperBound}The search stopped at its upper limit, so the true figure may be higher.{/if}
            </p>
            <button type="button" class="button" onclick={useIt} disabled={app.plan.floorOn && Math.abs(floor - safe.value) < 0.5}>Use this floor</button>
            <p class={['small', 'used', { shown: !!usedMsg }]} role="status" tabindex="-1" bind:this={usedEl}>{usedMsg}</p>
          {/if}
          <p class="small caveat">
            This is the edge of what the past allowed, found to the nearest $100. {pastCaveat(app.sim.data, app.plan)} One more bad era, or returns a point
            lower (try the haircut), would lower it. A floor set right at this figure has no margin.
          </p>
        {:else}
          <p class="waiting" role="status">Working…</p>
        {/if}
      </div>

      <div class="answer">
        <h3>Portfolio a floor would need</h3>
        <div class="field-wrap">
          <MoneyField label="Floor to test" unit="a year, today’s dollars" bind:value={target} bind:message={targetMsg} min={1000} max={1e8} />
        </div>
        {#if need && Math.abs(need.floor - target) < 0.5}
          {#if need.result.value !== null}
            <p class="big">{money(need.result.value)}</p>
            <p class="small">
              The smallest portfolio, to the nearest $1,000, with which a {money(need.floor)} floor was paid in every one of the {need.result.startYearsTested} past
              start years, with everything else as it is now.{#if need.result.atUpperBound} The search stopped at its upper limit; the true figure may be higher.{/if}
              {#if needRatio !== null}{#if needRatio >= 3}That is about {Math.round(needRatio)} times your portfolio.{:else}That is
                  {percent(Math.abs(needRatio - 1), 0)} {needRatio >= 1 ? 'more than' : 'less than'} your portfolio.{/if}{/if}
            </p>
          {:else}
            <p class="big">Not found</p>
            <p class="small">No portfolio in the search range paid this floor in every past start year, usually because the floor is large next to the plan’s income.</p>
          {/if}
          <p class="small caveat">The same caveat applies: the past start years are few and overlapping, and the future can be worse.</p>
        {:else}
          <p class="waiting" role="status">Working…</p>
        {/if}
      </div>
    </div>
  </div>
</Section>

<style>
  .answers {
    display: grid;
    grid-template-columns: repeat(auto-fit, minmax(16rem, 1fr));
    gap: 1.25rem 2rem;
    transition: opacity 0.2s ease;
    border-top: 1px solid var(--ink);
    padding-top: 12px;
    margin-top: 0.5rem;
  }
  .answers.stale {
    opacity: 0.6;
  }
  h3 {
    font-family: var(--sans);
    font-size: 0.95rem;
    font-weight: 700;
  }
  .big {
    font-family: var(--serif);
    font-size: 2rem;
    line-height: 1.2;
    margin: 0.25rem 0 0.25rem;
    font-variant-numeric: tabular-nums lining-nums;
  }
  .caveat {
    color: var(--muted);
    margin-top: 0.75rem;
  }
  .used {
    margin: 0;
  }
  .used.shown {
    margin-top: 0.5rem;
  }
  .waiting {
    color: var(--muted);
    font-size: 0.9rem;
    padding: 0.75rem 0;
  }
  .field-wrap {
    max-width: 18rem;
    margin-top: 0.5rem;
  }
  .button:disabled {
    opacity: 0.55;
    cursor: default;
  }
</style>
