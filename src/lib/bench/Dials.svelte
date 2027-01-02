<!-- The setup: the strategy, then the two or three amounts that matter most to it. -->
<script lang="ts">
  import { app } from '../state/app.svelte';
  import { money, parseMoney, parseNumber, parsePercent, percentShort } from '../format';
  import { PLAN_LIMITS } from '../../engine/plan';
  import Dial from './Dial.svelte';
  import StrategyPicker from './StrategyPicker.svelte';
  import { RATE_LIMITS } from '../persist/strategy';
  import { AGE_STOPS, PORTFOLIO_STOPS, RATE_STOPS } from './steps';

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

<!-- The last dial always has a line under it, so changing the strategy moves nothing. -->
{#snippet pastNote()}At or past the plan-to age of {p.person1.planToAge}, so the plan looks 10 years ahead.{/snippet}
{#snippet rateNote()}{money(app.rate * p.portfolio)} from the portfolio in the first year{/snippet}

<section class="dials sheet" aria-labelledby="dials-title">
  <div class="dials-head">
    <h2 id="dials-title">Strategy</h2>
    {#if asking}
      <span class="ask">
        <button type="button" class="link-button" onclick={reset}>Yes, reset</button>
        <button type="button" class="link-button" onclick={() => (asking = false)}>Keep mine</button>
      </span>
    {:else}
      <span class="head-actions no-print">
        {#if app.combined}
          <button type="button" class="link-button" onclick={() => app.setMode(app.mode === 'january' ? 'explore' : 'january')}>
            {app.mode === 'january' ? 'End January check-in' : 'January check-in'}
          </button>
        {/if}
        <button type="button" class="link-button" onclick={reset}>Reset</button>
      </span>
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
          note={rateNote}
        />
      {:else}
        <p class="no-dial"><strong>No rate to set.</strong> VPW works out each year’s share from your age and mix.</p>
      {/if}
    {:else if p.floorOn && app.floorSource === 'own'}
      <p class="no-dial">
        <strong>Fixed costs: your own figure, {money(p.floor)} a year.</strong>
        <button type="button" class="link-button" onclick={() => app.floorBackToDefault()}>Work out the most instead</button>
      </p>
    {:else if p.floorOn}
      <p class="no-dial"><strong>Fixed costs: nothing to enter.</strong> The page works out the most you could carry. The rest is bonus.</p>
    {:else}
      <p class="no-dial">
        <strong>No base: nothing is set aside for fixed costs.</strong>
        <button type="button" class="link-button" onclick={() => (app.plan.floorOn = true)}>Work out the most</button>
      </p>
    {/if}
  </div>
</section>

<style>
  /* The nearest sheet on the page: everything on it is there to be touched. */
  .dials {
    position: relative;
    z-index: 1;
    padding: 6px 16px 8px;
  }
  .dials-head {
    display: flex;
    align-items: center;
    justify-content: space-between;
  }
  h2 {
    font-size: 1.2rem;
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
  /* As tall as a dial with its note. */
  .no-dial {
    box-sizing: border-box;
    min-height: 126px;
    margin: 0;
    padding: 14px 0 0;
  }
  .amounts {
    display: grid;
    gap: 0 44px;
    margin-top: 6px;
  }
  .head-actions {
    display: inline-flex;
    gap: 20px;
  }
  @media (min-width: 720px) {
    .dials {
      padding: 8px 28px 8px;
    }
    .amounts {
      grid-template-columns: repeat(3, minmax(0, 1fr));
      margin-top: 8px;
    }
  }
  .no-dial .link-button {
    margin-left: 8px;
  }
  @media (min-width: 720px) and (max-width: 1199px) {
    .no-dial {
      min-height: 136px;
    }
  }
</style>
