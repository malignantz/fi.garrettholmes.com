<script lang="ts">
  import { app } from '../state/app.svelte';
  import Group from '../ui/Group.svelte';
  import NumberField from '../ui/NumberField.svelte';
  import Switch from '../ui/Switch.svelte';
  import { PLAN_LIMITS, planHorizon } from '../../engine/plan';
  import { years } from '../format';
  import { peopleSummary } from './summaries';

  const p = $derived(app.plan);
  const horizon = $derived(planHorizon(p));
  const shortSpan = $derived(Math.max(p.person1.planToAge - p.person1.age, p.person2 ? p.person2.planToAge - p.person2.age : -Infinity) < 10);

  function setTwo(on: boolean): void {
    app.plan.person2 = on ? { age: p.person1.age, planToAge: p.person1.planToAge } : null;
    if (!on) {
      app.plan.otherIncome.forEach((row) => {
        if (row.person === 2) row.person = 1;
      });
    }
  }
</script>

<Group label="People and plan length" summary={peopleSummary(p)}>
  <div class="field-row">
    <NumberField
      label="Your age"
      bind:value={app.plan.person1.age}
      integer
      min={PLAN_LIMITS.age[0]}
      max={PLAN_LIMITS.age[1]}
      hint="Your age this year, in whole years."
    />
    <NumberField
      label="Plan to age"
      bind:value={app.plan.person1.planToAge}
      integer
      min={PLAN_LIMITS.planToAge[0]}
      max={PLAN_LIMITS.planToAge[1]}
      hint="The age the money has to last to. 100 leaves room for a long life."
    />
  </div>

  <Switch
    label="Plan for two people"
    checked={p.person2 !== null}
    onchange={setTwo}
    hint="Adds a partner with their own age, plan-to age and Social Security."
  />

  {#if app.plan.person2}
    <div class="field-row">
      <NumberField
        label="Partner’s age"
        bind:value={app.plan.person2.age}
        integer
        min={PLAN_LIMITS.age[0]}
        max={PLAN_LIMITS.age[1]}
        hint="Their age this year."
      />
      <NumberField
        label="Partner plans to"
        bind:value={app.plan.person2.planToAge}
        integer
        min={PLAN_LIMITS.planToAge[0]}
        max={PLAN_LIMITS.planToAge[1]}
        hint="The age their share has to last to."
      />
    </div>
    <p class="field-note">
      The plan runs until the later of the two plan-to ages: {years(horizon)}. Ages in the results are yours.
    </p>
  {:else}
    <p class="field-note">The plan runs {years(horizon)}.</p>
  {/if}
  {#if shortSpan}
    <p class="field-note">
      That is less than 10 years away, so the plan uses 10 years: it does not empty the portfolio at the plan-to age, and the
      results show what would be left.
    </p>
  {/if}
</Group>
