<!-- The setup: the strategy, then the two or three amounts that matter most to it. -->
<script lang="ts">
  import { app } from '../state/app.svelte';
  import { money, parseMoney, parseNumber, parsePercent, percentShort } from '../format';
  import { PLAN_LIMITS } from '../../engine/plan';
  import Dial from './Dial.svelte';
  import StrategyPicker from './StrategyPicker.svelte';
  import Segmented from '../ui/Segmented.svelte';
  import { RATE_LIMITS } from '../persist/strategy';
  import { AGE_STOPS, floorStops, PORTFOLIO_STOPS, RATE_STOPS } from './steps';

  const p = $derived(app.plan);
  const pastPlanTo = $derived(!p.person2 && p.person1.age >= p.person1.planToAge);
  let asking = $state(false);

  function reset(): void {
    if (app.dirty && !asking) {
      asking = true;
      return;
    }
    asking = false;
    app.resetToDefaults();
  }
</script>

{#snippet pastNote()}At or past the plan-to age of {p.person1.planToAge}, so the plan looks 10 years ahead.{/snippet}
{#snippet floorNote()}<button type="button" class="link-button" onclick={() => app.floorBackToDefault()}>Back to {percentShort(p.floorShare, 1)} of the portfolio</button>{/snippet}

<section class="dials" aria-labelledby="dials-title">
  <div class="dials-head">
    <h2 id="dials-title">Strategy</h2>
    {#if asking}
      <span class="ask">
        <button type="button" class="link-button" onclick={reset}>Yes, reset</button>
        <button type="button" class="link-button" onclick={() => (asking = false)}>Keep mine</button>
      </span>
    {:else}
      <button type="button" class="link-button" onclick={reset}>Reset</button>
    {/if}
  </div>
  {#if asking}<p class="ask-note" role="status">This puts every assumption back to its default. Saved plans are not touched.</p>{/if}

  <StrategyPicker />

  <div class="amounts">
    <Dial
      label="Portfolio"
      value={p.portfolio}
      stops={PORTFOLIO_STOPS}
      min={PLAN_LIMITS.portfolio[0]}
      max={PLAN_LIMITS.portfolio[1]}
      parse={(t) => parseMoney(t)}
      format={(v) => money(v)}
      onset={(v) => (app.plan.portfolio = v)}
    />

    <Dial
      label="Your age"
      value={p.person1.age}
      stops={AGE_STOPS}
      min={PLAN_LIMITS.age[0]}
      max={PLAN_LIMITS.age[1]}
      parse={(t) => parseNumber(t)}
      format={(v) => String(v)}
      integer
      onset={(v) => (app.plan.person1.age = v)}
      note={pastPlanTo ? pastNote : undefined}
    />

    {#if !app.combined}
      {#if app.strategy !== 'vpw'}
        <Dial
          label="Starting rate"
          value={app.rate}
          stops={RATE_STOPS}
          min={RATE_LIMITS[0]}
          max={RATE_LIMITS[1]}
          parse={(t) => parsePercent(t)}
          format={(v) => percentShort(v, 2)}
          onset={(v) => app.setRate(v)}
        />
      {/if}
    {:else if p.floorOn}
      <Dial
        label="Floor"
        value={app.floor}
        stops={floorStops(p.portfolio)}
        min={PLAN_LIMITS.floor[0]}
        max={PLAN_LIMITS.floor[1]}
        parse={(t) => parseMoney(t)}
        format={(v) => money(v)}
        onset={(v) => app.setFloor(v)}
        note={p.floorFollowsPortfolio ? undefined : floorNote}
      />
    {:else}
      <p class="no-floor">
        <strong>No floor.</strong>
        <button type="button" class="link-button" onclick={() => (app.plan.floorOn = true)}>Add one</button>
      </p>
    {/if}
  </div>

  {#if app.combined}
    <div class="mode no-print">
      <Segmented
        label="Use it for"
        hideLegend
        size="small"
        options={[
          { value: 'explore', label: 'Trying things out' },
          { value: 'january', label: 'January check-in' },
        ]}
        value={app.mode}
        onchange={(m) => app.setMode(m)}
      />
    </div>
  {/if}
</section>

<style>
  .dials-head {
    display: flex;
    align-items: center;
    justify-content: space-between;
  }
  h2 {
    font-size: 1.25rem;
    margin: 0;
  }
  .ask {
    display: inline-flex;
    gap: 16px;
  }
  .ask-note {
    margin: 0 0 4px;
    font-size: 0.85rem;
    color: var(--muted);
  }
  .no-floor {
    margin: 20px 0;
  }
  .amounts {
    display: grid;
    gap: 0 40px;
    margin-top: 10px;
  }
  .mode {
    width: fit-content;
  }
  .mode :global(.field) {
    margin: 4px 0;
  }
  @media (min-width: 720px) {
    .amounts {
      grid-template-columns: repeat(3, minmax(0, 1fr));
      margin-top: 16px;
    }
  }
  .no-floor .link-button {
    margin-left: 8px;
  }
</style>
