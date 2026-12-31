<!-- Entry (c): a quick estimate from years worked and a typical yearly pay. -->
<script lang="ts">
  import MoneyField from '../ui/MoneyField.svelte';
  import NumberField from '../ui/NumberField.svelte';
  import { money } from '../format';
  import { quickOutcome } from './logic';
  import type { ComputedOutcome } from './logic';

  interface Props {
    birthYear: number | null;
    currentYear: number;
    outcome?: ComputedOutcome;
  }
  let { birthYear, currentYear, outcome = $bindable() }: Props = $props();

  let yearsWorked = $state<number | null>(null);
  let salary = $state<number | null>(null);
  const result = $derived(quickOutcome({ yearsWorked, salary, birthYear, currentYear }));
  $effect(() => {
    outcome = result;
  });
</script>

<div class="quick">
  <p class="field-note">
    Rough, for a first look: it treats every year as the same pay, ending last year, with no more work after
    today. A pasted earnings record gives a better answer.
  </p>
  <div class="field-row">
    <NumberField label="Years worked" bind:value={yearsWorked} nullable integer min={0} max={60} hint="Years with pay that paid Social Security tax." />
    <MoneyField
      label="Typical yearly pay"
      unit="today’s dollars"
      bind:value={salary}
      nullable
      min={0}
      max={1e7}
      hint="Before tax. Pay above the taxable maximum does not count."
    />
  </div>
  {#if result.ok && result.result}
    <p class="field-note">
      The highest 35 years average {money(result.averageYearly)} a year after wage indexing{#if result.zeroYears > 0}, with
        <strong>{result.zeroYears} of the 35 years at zero</strong>{/if}.
      {#if result.result.insured === 'no'}Fewer than 40 credits: the benefit is $0 unless more work is added.{/if}
    </p>
  {:else if result.message}
    <p class="field-note">{result.message}</p>
  {/if}
</div>

<style>
  .quick {
    margin-top: 0.75rem;
  }
</style>
