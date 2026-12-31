<!-- Entry (a): "I know my benefit" — a figure from the SSA statement, at the age it is given for. -->
<script lang="ts">
  import MoneyField from '../ui/MoneyField.svelte';
  import Notice from '../ui/Notice.svelte';
  import { money } from '../format';
  import { CLAIM_AGES, fraLabel, knownOutcome } from './logic';
  import type { KnownOutcome } from './logic';

  interface Props {
    birthYear: number | null;
    currentYear: number;
    /** The amount the plan uses now, offered as the starting figure. */
    start: number | null;
    /** The age that amount is paid from. */
    startAge: number;
    outcome?: KnownOutcome;
  }
  let { birthYear, currentYear, start, startAge, outcome = $bindable() }: Props = $props();
  const uid = $props.id();

  // svelte-ignore state_referenced_locally (the plan's figure is only the starting value)
  let amount = $state<number | null>(start);
  // svelte-ignore state_referenced_locally (only the starting choice)
  let stated = $state<string>(startAge === 67 && (birthYear === null || fraLabel(birthYear) === '67') ? 'fra' : String(startAge));
  const fra = $derived(birthYear === null ? '67' : fraLabel(birthYear));
  const result = $derived(knownOutcome(amount, stated === 'fra' ? 'fra' : Number(stated), birthYear, currentYear));
  $effect(() => {
    outcome = result;
  });
</script>

<Notice level="caution" title="Stopping work early">
  The statement figure assumes you keep earning about what you earn now until you claim. The benefit rests
  on your highest 35 years of pay, so every year you do not work puts a zero into that average: stop at
  40 and the real figure could be far lower. If you have stopped or plan to stop well before {fra}, use
  <strong>From my earnings record</strong> instead.
</Notice>

<div class="known-row">
  <MoneyField
    label="Monthly amount on your statement"
    unit="today’s dollars"
    bind:value={amount}
    nullable
    min={0}
    max={20000}
    hint="From the my Social Security statement at ssa.gov, or the paper one."
  />
  <div class="field">
    <div class="field-head"><label for={`stated-${uid}`}>At age</label></div>
    <select id={`stated-${uid}`} class="text-input" bind:value={stated}>
      <option value="fra">Full retirement age ({fra})</option>
      {#each CLAIM_AGES as a (a)}<option value={String(a)}>{a}</option>{/each}
    </select>
  </div>
</div>
{#if result.ok && stated !== 'fra'}
  <p class="field-note">
    That is {money(result.impliedPia)} a month at full retirement age ({fra}), converted to each claiming age
    below by SSA’s reduction and delayed-credit rules.
  </p>
{:else if !result.ok && result.message}
  <p class="field-note">{result.message}</p>
{/if}

<style>
  .known-row {
    margin-top: 0.75rem;
  }
  select.text-input {
    appearance: auto;
  }
</style>
