<script lang="ts">
  import { app } from '../state/app.svelte';
  import Group from '../ui/Group.svelte';
  import MoneyField from '../ui/MoneyField.svelte';
  import PercentField from '../ui/PercentField.svelte';
  import Segmented from '../ui/Segmented.svelte';
  import Switch from '../ui/Switch.svelte';
  import { PLAN_LIMITS } from '../../engine/plan';
  import { DEFAULT_SHOCK } from '../../engine/defaults';
  import type { ShockVariant } from '../../engine/types';
  import { money, percentShort } from '../format';
  import { floorSummary } from './summaries';

  const p = $derived(app.plan);
  const tilts = [
    { value: 1, label: '100%' },
    { value: 1.05, label: '105%' },
    { value: 1.1, label: '110%' },
  ];
  const tiltValue = $derived(tilts.find((t) => Math.abs(t.value - p.tilt) < 1e-9)?.value ?? p.tilt);
  // The two shock-rule variants the page offers (docs/spec/rule-v1.md section 8).
  const shockVariants: { value: ShockVariant; label: string }[] = [
    { value: 'graduated', label: 'Gradual' },
    { value: 'cliff', label: 'All-or-nothing' },
  ];
  const gradStart = DEFAULT_SHOCK.gradStart ?? 0.1;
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
      hint="The base starts here. With Social Security counted, 3% of the portfolio never failed in the past start years tested; without it, it would have failed. That is thin evidence: see the limits."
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
    hint="Above 100% spends a little more now and a little less later. With the default settings and Social Security, 100% held a 3% floor in every past start year tested; 105% failed in one and 110% in five."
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
    label="Pay less of the bonus after a bad market year"
    checked={p.shock.on}
    disabled={!p.floorOn}
    onchange={(on) => (app.plan.shock.on = on)}
    hint="The shock rule. Off by default. When on, a fall in the portfolio last year holds back some or all of this year’s bonus; the base is still paid. In the past it raised the floor a plan could carry by a few hundred dollars a year, and made the worst one-year cut deeper."
  />
  {#if !p.floorOn}
    <p class="field-note">This needs a floor, so it is off while the floor is off.</p>
  {:else if p.shock.on}
    <Segmented
      label="How much to hold back"
      options={shockVariants}
      value={p.shock.variant}
      onchange={(v) => (app.plan.shock.variant = v)}
      hint={`Gradual: after a fall of more than ${percentShort(gradStart, 0)}, less of the bonus is paid, down to none after a fall of ${percentShort(p.shock.deep, 0)}. All-or-nothing: after a fall of ${percentShort(p.shock.bunker, 0)} or more, the base only. After a fall of ${percentShort(p.shock.deep, 0)} or more, both pay half the bonus the year after. In the default plan the worst one-year cut in the past was 39% with this off, 49% with Gradual and 65% with All-or-nothing.`}
    />
    <p class="field-note">
      {#if p.shock.variant === 'cliff'}
        After a fall of {percentShort(p.shock.bunker, 0)} or more, next year pays the base only.
      {:else if p.shock.variant === 'graduated'}
        A {percentShort(0.2, 0)} fall pays half the bonus the next year; {percentShort(p.shock.deep, 0)} or more pays the base only.
      {:else}
        This plan uses a variant the page no longer offers; pick one above.
      {/if}
    </p>
  {/if}
</Group>
