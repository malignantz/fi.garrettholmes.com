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
  // Research B5 (default plan, 81 start years): tight limits on cuts made plans fail.
  const tight = $derived(p.cutLimit.on && p.cutLimit.maxCut < 0.1 - 1e-9);
</script>

<Group label="Fixed costs and spending shape" summary={floorSummary(app.resolved, app.floorSource, app.floorKnown)}>
  <Switch
    label="Set aside fixed costs"
    checked={p.floorOn}
    onchange={(on) => (app.plan.floorOn = on)}
    hint="Fixed costs are the base, and the floor under spending: what you must pay every year. A year in which they could not be paid counts as a failure."
  />

  {#if p.floorOn}
    <MoneyField
      label="Fixed costs"
      unit="a year"
      value={app.floorKnown ? app.floor : null}
      oncommit={(v) => v !== null && app.setFloor(v)}
      min={PLAN_LIMITS.floor[0]}
      max={PLAN_LIMITS.floor[1]}
      hint="Worked out as the most that was paid in every past start year. It has no margin. Type your own figure to test that instead. The figure rises with prices for life, so it understates what you could carry if part of it is a fixed-rate mortgage, which gets easier as prices rise, and ends."
    />
    {#if p.floorFollowsPortfolio}
      <p class="field-note">{#if app.floorSource === 'carried'}Last year’s base, carried into today’s dollars by the January check-in.{:else}Worked out again whenever the plan changes, until you type a figure.{/if}</p>
    {:else}
      <p class="field-note">
        You set {money(p.floor)}.
        <button type="button" class="link-button" onclick={() => app.floorBackToDefault()}>
          Work out the most instead
        </button>
      </p>
    {/if}
  {/if}

  <Segmented
    label="Lifetime tilt"
    options={tilts}
    value={tiltValue}
    onchange={(v) => (app.plan.tilt = v)}
    hint="Above 100% spends a little more now and a little less later. It leaves less for fixed costs: in the default plan the most that never failed in the past is $31,500 at 100%, $29,800 at 105% and $27,500 at 110%."
  />

  <Switch
    label="Limit on cuts"
    checked={p.cutLimit.on}
    onchange={(on) => (app.plan.cutLimit.on = on)}
    hint="On by default. In a year after a bad market, planned spending falls by at most this much from last year’s, even if the plan’s figure falls further. The floor still wins, and the limit never plans more than the portfolio holds. It creates no money: what it holds up is spent from later years. It does not cap rises."
  />
  {#if p.cutLimit.on}
    <PercentField
      label="Largest cut in one year"
      unit="below last year’s planned spending"
      bind:value={app.plan.cutLimit.maxCut}
      min={PLAN_LIMITS.maxCut[0]}
      max={PLAN_LIMITS.maxCut[1]}
      digits={0}
      hint="Default 25%. It compares with last year’s planned spending after inflation. With 25% the default plan had the same failures and the same highest floor as with no limit in the past start years tested, and its largest one-year cut fell from 39% to 25%."
    />
    {#if tight}
      <p class="field-note warn">
        A tight limit can make the plan fail. This plan already spends what the portfolio can pay to the end, so spending held up for
        long in a falling market spends money meant for later. In the past, in the default plan, a 5% limit made 12 of the 81 start
        years fail (none fail with 25% or no limit) and lowered the highest floor that never failed from $31,500 to $17,200; a 3%
        limit made 56 fail. Nothing tighter than 7.5% was free of failures. The results on this page use your setting: see how bad it got.
      </p>
    {/if}
    {#if p.shock.on && p.floorOn}
      <p class="field-note">The limit acts on the year’s total before the shock rule, so it does not stop the shock rule’s own cut: with Gradual on, the default plan’s worst one-year cut was 83% with or without the limit.</p>
    {/if}
  {/if}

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
      hint={`Gradual: after a fall of more than ${percentShort(gradStart, 0)}, less of the bonus is paid, down to none after a fall of ${percentShort(p.shock.deep, 0)}. All-or-nothing: after a fall of ${percentShort(p.shock.bunker, 0)} or more, the base only. After a fall of ${percentShort(p.shock.deep, 0)} or more, both pay half the bonus the year after. In the default plan the worst one-year cut in the past was 25% with this off (39% with the limit on cuts off too), 83% with Gradual and 82% with All-or-nothing; the limit on cuts does not stop these.`}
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
