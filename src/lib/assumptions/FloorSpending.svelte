<script lang="ts">
  import { app } from '../state/app.svelte';
  import Group from '../ui/Group.svelte';
  import MoneyField from '../ui/MoneyField.svelte';
  import PercentField from '../ui/PercentField.svelte';
  import Segmented from '../ui/Segmented.svelte';
  import Switch from '../ui/Switch.svelte';
  import { PLAN_LIMITS } from '../../engine/plan';
  import { money, percentShort } from '../format';
  import { floorSummary } from './summaries';

  const p = $derived(app.plan);
  const tilts = [
    { value: 1, label: '100%' },
    { value: 1.05, label: '105%' },
    { value: 1.1, label: '110%' },
  ];
  const tiltValue = $derived(tilts.find((t) => Math.abs(t.value - p.tilt) < 1e-9)?.value ?? p.tilt);
</script>

<Group label="Floor and spending shape" summary={floorSummary(p)}>
  <Switch
    label="Keep a floor under spending"
    checked={p.floorOn}
    onchange={(on) => (app.plan.floorOn = on)}
    hint="The floor is the lowest yearly spending the plan accepts. A year in which it could not be paid counts as a failure."
  />

  {#if p.floorOn}
    <MoneyField
      label="Floor"
      unit="a year"
      value={app.floor}
      oncommit={(v) => v !== null && app.setFloor(v)}
      min={PLAN_LIMITS.floor[0]}
      max={PLAN_LIMITS.floor[1]}
      hint="The base starts here. 3% of the portfolio never failed in the past start years tested, which is thin evidence: see the limits."
    />
    {#if p.floorFollowsPortfolio}
      <p class="field-note">Set to {percentShort(p.floorShare, 1)} of the portfolio and follows it until you type a floor.</p>
    {:else}
      <p class="field-note">
        You set {money(p.floor)}.
        <button type="button" class="link-button" onclick={() => app.floorBackToDefault()}>
          Back to {percentShort(p.floorShare, 1)} of the portfolio ({money(p.floorShare * p.portfolio, 100)})
        </button>
      </p>
    {/if}
  {/if}

  <Segmented
    label="Lifetime tilt"
    options={tilts}
    value={tiltValue}
    onchange={(v) => (app.plan.tilt = v)}
    hint="Above 100% spends a little more now and a little less later. 100%, 105% and 110% all held a 3% floor in the tests."
  />

  <PercentField
    label="Base growth"
    unit="a year, after inflation"
    bind:value={app.plan.baseGrowth}
    min={PLAN_LIMITS.baseGrowth[0]}
    max={PLAN_LIMITS.baseGrowth[1]}
    digits={1}
    hint="How fast the base may rise each year, while it stays under two-thirds of the year’s total. It falls only if the total falls below it."
  />

  <Switch
    label={`Spend the base only in the year after a ${percentShort(p.shock.bunker, 0)} fall`}
    checked={p.shock.on}
    disabled={!p.floorOn}
    onchange={(on) => (app.plan.shock.on = on)}
    hint={`After a calendar year in which the portfolio fell ${percentShort(p.shock.bunker, 0)} or more, the next year pays the base only; after ${percentShort(p.shock.deep, 0)} or more, the year after that pays half the bonus. The cut in a shock year can be large, often a third of spending or more.`}
  />
  {#if !p.floorOn}
    <p class="field-note">The shock rule needs a floor, so it is off while the floor is off.</p>
  {/if}
</Group>
