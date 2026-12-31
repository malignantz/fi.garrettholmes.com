<script lang="ts">
  import FutureMoneyNote from '../hero/FutureMoneyNote.svelte';
  import { app } from '../state/app.svelte';
  import Group from '../ui/Group.svelte';
  import MoneyField from '../ui/MoneyField.svelte';
  import NumberField from '../ui/NumberField.svelte';
  import PercentField from '../ui/PercentField.svelte';
  import Segmented from '../ui/Segmented.svelte';
  import Switch from '../ui/Switch.svelte';
  import { PLAN_LIMITS } from '../../engine/plan';
  import { incomeSummary } from './summaries';

  const p = $derived(app.plan);
  const max = PLAN_LIMITS.maxIncomeRows[1];

  function add(): void {
    app.plan.otherIncome.push({ label: '', amount: 10_000, person: 1, startAge: p.person1.age, endAge: null, countedShare: 1 });
  }
</script>

<Group label="Other income" summary={incomeSummary(p)}>
  <p class="hint-static small muted">
    Money that arrives every year for a while: a pension, rent, part-time work. It counts toward this year’s total, so the portfolio
    pays less.
  </p>
  <ul class="rows-list">
    {#each app.plan.otherIncome as row, i (i)}
      <li class="row-card">
        <div class="row-card-head">
          <h3>{row.label || `Income ${i + 1}`}</h3>
          <button type="button" class="link-button" onclick={() => app.plan.otherIncome.splice(i, 1)}>Remove<span class="sr-only"> {row.label || `income ${i + 1}`}</span></button>
        </div>
        <div class="field">
          <div class="field-head"><label for={`inc-label-${i}`}>Name</label></div>
          <input
            id={`inc-label-${i}`}
            class="text-input"
            type="text"
            maxlength={PLAN_LIMITS.label[1]}
            placeholder="Pension, rent, part-time work"
            value={row.label}
            oninput={(e) => (row.label = e.currentTarget.value)}
          />
        </div>
        <MoneyField label="Amount" unit="a year, today’s dollars" bind:value={row.amount} min={0} max={PLAN_LIMITS.incomeAmount[1]} hint="Before tax, in today’s dollars." />
        {#if p.person2}
          <Segmented
            label="Whose age dates it"
            size="small"
            options={[
              { value: 1, label: 'Yours' },
              { value: 2, label: 'Partner’s' },
            ]}
            value={row.person}
            onchange={(v) => (row.person = v as 1 | 2)}
          />
        {/if}
        <div class="field-row">
          <NumberField label="From age" bind:value={row.startAge} integer min={PLAN_LIMITS.incomeAge[0]} max={PLAN_LIMITS.incomeAge[1]} hint="First age it pays." />
          {#if row.endAge !== null}
            <NumberField label="Until age" bind:value={row.endAge} integer min={row.startAge + 1} max={PLAN_LIMITS.incomeAge[1]} hint="It stops at this age." />
          {/if}
        </div>
        <Switch
          label="Pays for life"
          checked={row.endAge === null}
          onchange={(on) => (row.endAge = on ? null : Math.min(row.startAge + 10, PLAN_LIMITS.incomeAge[1]))}
        />
        <PercentField
          label="Share counted"
          bind:value={row.countedShare}
          min={0}
          max={1}
          digits={0}
          hint="Count less than 100% if the income is uncertain."
        />
      </li>
    {/each}
  </ul>
  {#if app.plan.otherIncome.length < max}
    <button type="button" class="button" onclick={add}>Add an income</button>
  {/if}
  <FutureMoneyNote compact />
</Group>
