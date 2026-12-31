<script lang="ts">
  import FutureMoneyNote from '../hero/FutureMoneyNote.svelte';
  import { app } from '../state/app.svelte';
  import Group from '../ui/Group.svelte';
  import MoneyField from '../ui/MoneyField.svelte';
  import NumberField from '../ui/NumberField.svelte';
  import Segmented from '../ui/Segmented.svelte';
  import { PLAN_LIMITS } from '../../engine/plan';
  import { oneOffSummary } from './summaries';

  const p = $derived(app.plan);
  const max = PLAN_LIMITS.maxOneOffRows[1];
  const directions = [
    { value: 'in' as const, label: 'Money in' },
    { value: 'cost' as const, label: 'Cost' },
  ];

  function add(): void {
    app.plan.oneOffs.push({ label: '', amount: -20_000, year: p.currentYear + 5 });
  }
</script>

<Group label="One-off amounts" summary={oneOffSummary(p)}>
  <p class="hint-static small muted">
    Money that comes in or goes out once, in a given year: a house sale or an inheritance, a new roof, a reserve for long-term care.
    It moves the portfolio in its year and counts in total wealth from now.
  </p>
  <ul class="rows-list">
    {#each app.plan.oneOffs as row, i (i)}
      <li class="row-card">
        <div class="row-card-head">
          <h3>{row.label || `One-off ${i + 1}`}</h3>
          <button type="button" class="link-button" onclick={() => app.plan.oneOffs.splice(i, 1)}>Remove<span class="sr-only"> {row.label || `one-off ${i + 1}`}</span></button>
        </div>
        <div class="field">
          <div class="field-head"><label for={`one-label-${i}`}>Name</label></div>
          <input
            id={`one-label-${i}`}
            class="text-input"
            type="text"
            maxlength={PLAN_LIMITS.label[1]}
            placeholder="House sale, new roof"
            value={row.label}
            oninput={(e) => (row.label = e.currentTarget.value)}
          />
        </div>
        <Segmented
          label="Money in or a cost"
          size="small"
          options={directions}
          value={row.amount < 0 ? 'cost' : 'in'}
          onchange={(v) => (row.amount = v === 'cost' ? -Math.abs(row.amount) : Math.abs(row.amount))}
        />
        <div class="field-row">
          <MoneyField
            label="Amount"
            unit="today’s dollars"
            value={Math.abs(row.amount)}
            oncommit={(v) => v !== null && (row.amount = row.amount < 0 ? -v : v)}
            min={0}
            max={PLAN_LIMITS.oneOffAmount[1]}
          />
          <NumberField
            label="Year"
            bind:value={row.year}
            integer
            min={p.currentYear}
            max={p.currentYear + 100}
          />
        </div>
      </li>
    {/each}
  </ul>
  {#if app.plan.oneOffs.length < max}
    <button type="button" class="button" onclick={add}>Add a one-off amount</button>
  {/if}
  <FutureMoneyNote compact />
</Group>
