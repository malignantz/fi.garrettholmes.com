<!-- The three inputs that matter most, always in reach: portfolio, age and floor. -->
<script lang="ts">
  import { app } from '../state/app.svelte';
  import { money, parseMoney, parseNumber, percentShort } from '../format';
  import { PLAN_LIMITS } from '../../engine/plan';
  import Dial from './Dial.svelte';
  import { AGE_STOPS, floorStops, PORTFOLIO_STOPS } from './steps';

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

<section class="dials" aria-labelledby="dials-title">
  <div class="dials-head">
    <h2 id="dials-title">Your plan</h2>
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

  <Dial
    label="Portfolio"
    value={p.portfolio}
    stops={PORTFOLIO_STOPS}
    min={PLAN_LIMITS.portfolio[0]}
    max={PLAN_LIMITS.portfolio[1]}
    parse={(t) => parseMoney(t)}
    format={(v) => money(v)}
    onset={(v) => (app.plan.portfolio = v)}
  >
    Everything invested for spending, all accounts together.
  </Dial>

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
  >
    {#if pastPlanTo}
      At or past the plan-to age of {p.person1.planToAge}, so the plan looks 10 years ahead.
    {:else}
      The plan runs to age {p.person1.planToAge}.
    {/if}
  </Dial>

  {#if p.floorOn}
    <Dial
      label="Floor"
      value={app.floor}
      stops={floorStops(p.portfolio)}
      min={PLAN_LIMITS.floor[0]}
      max={PLAN_LIMITS.floor[1]}
      parse={(t) => parseMoney(t)}
      format={(v) => money(v)}
      onset={(v) => app.setFloor(v)}
    >
      The least you would accept in a year{#if p.floorFollowsPortfolio}, now {percentShort(p.floorShare, 1)} of the portfolio.{:else}.
        <button type="button" class="link-button" onclick={() => app.floorBackToDefault()}>Back to {percentShort(p.floorShare, 1)} of the portfolio</button>{/if}
    </Dial>
  {:else}
    <p class="no-floor">
      <strong>No floor.</strong>
      <button type="button" class="link-button" onclick={() => (app.plan.floorOn = true)}>Add one</button>
    </p>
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
    margin: 8px 0;
  }
  .no-floor .link-button {
    margin-left: 8px;
  }
</style>
