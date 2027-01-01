<!--
  "What happens to the portfolio?": start-of-year balance by age across the past start years, and
  the balance left at the end of the plan.
-->
<script lang="ts">
  import { app } from '../state/app.svelte';
  import Section from '../ui/Section.svelte';
  import DataTable from '../ui/DataTable.svelte';
  import Fold from '../ui/Fold.svelte';
  import Figure from '../ui/Figure.svelte';
  import type { Column } from '../ui/table';
  import AgeChart from '../charts/AgeChart.svelte';
  import Legend from './parts/Legend.svelte';
  import Readout from './parts/Readout.svelte';
  import SlotNote from './parts/SlotNote.svelte';
  import { money, percent } from '../format';
  import { pastRecordWords } from '../caveat';
  import { MIN_YEARS_LEFT } from '../../engine/defaults';

  const slot = $derived(app.sim);
  const d = $derived(slot.data);
  const pc = $derived(d?.percentiles ?? null);
  const ages = $derived(pc?.ages ?? []);
  const year0 = $derived(app.plan.currentYear);
  const fixedBal = $derived(d ? d.fixed.rows.map((r) => r.balance) : []);
  const fixedEnd = $derived(d && d.fixed.rows.length ? d.fixed.rows[d.fixed.rows.length - 1].endBalance : null);
  const endAge = $derived(ages.length ? ages[ages.length - 1] + 1 : null);
  const planTo = $derived.by(() => {
    const p = app.plan;
    return p.person2 ? Math.max(p.person1.planToAge, p.person1.age + (p.person2.planToAge - p.person2.age)) : p.person1.planToAge;
  });
  const extended = $derived(endAge !== null && endAge > planTo);
  const r = $derived(app.thisYear.result);

  let index = $state<number | null>(null);
  const sel = $derived(index !== null && index < ages.length ? index : null);

  const lead = $derived.by(() => {
    if (!d || !pc || d.windows === 0 || endAge === null) return 'The balance by age across the past start years, and what is left at the end of the plan.';
    const e = d.endBalances;
    return `At age ${endAge}, the median start year would have ended with ${money(e.p50, 1000)} in today’s dollars; 9 in 10 start years ended with more than ${money(e.p10, 1000)}.`;
  });
  const label = $derived(
    pc && d && endAge !== null
      ? `Portfolio balance by age, today’s dollars, from ${money(app.plan.portfolio, 1000)} at age ${ages[0]}. At age ${endAge}: median ${money(d.endBalances.p50, 1000)}, 10th percentile ${money(d.endBalances.p10, 1000)}, 90th percentile ${money(d.endBalances.p90, 1000)}.`
      : 'Chart of the portfolio balance by age. No result yet.',
  );

  interface Row extends Record<string, unknown> {
    age: number;
    year: number;
    p10: number;
    p50: number;
    p90: number;
    fixed: number;
  }
  const rows = $derived.by((): Row[] =>
    !pc ? [] : ages.map((a, i) => ({ age: a, year: year0 + i, p10: pc.balance.p10[i], p50: pc.balance.p50[i], p90: pc.balance.p90[i], fixed: fixedBal[i] })),
  );
  const m = (v: unknown) => money(typeof v === 'number' ? v : NaN);
  const cols: Column<Row>[] = [
    { key: 'age', label: 'Age', align: 'left' },
    { key: 'year', label: 'Year' },
    { key: 'p10', label: '10th percentile', format: m },
    { key: 'p50', label: 'Median', format: m },
    { key: 'p90', label: '90th percentile', format: m },
    { key: 'fixed', label: 'Returns at the assumed rate', format: m },
  ];
</script>

<Section id="balance" title="What happens to the portfolio?" {lead} busy={app.sim.status === 'running' && !!app.sim.data}>
  <SlotNote status={slot.status} error={slot.error} hasData={!!d} />
  {#if d && pc && d.windows > 0}
    <div class={['chart-wrap', { stale: slot.status === 'running' }]}>
      <Legend
        items={[
          { kind: 'band', label: '10th to 90th percentile of start years' },
          { kind: 'median', label: 'Median start year' },
          { kind: 'fixed', label: `If returns equal the assumed rate, ${percent(r.r, 1)}` },
        ]}
      />
      <AgeChart
        xs={ages}
        band={{ lo: pc.balance.p10, hi: pc.balance.p90 }}
        lines={[
          { values: fixedBal, kind: 'fixed', label: 'Returns at the assumed rate' },
          { values: pc.balance.p50, kind: 'median', label: 'Median' },
        ]}
        {label}
        bind:index
        describedby="balance-readout"
      />
      <Readout id="balance-readout" active={sel !== null}>
        {#if sel !== null}
          <strong>Age {ages[sel]}</strong> ({year0 + sel}), balance at the start of the year: median {money(pc.balance.p50[sel], 1000)}; 10th percentile
          {money(pc.balance.p10[sel], 1000)}; 90th percentile {money(pc.balance.p90[sel], 1000)}; at the assumed rate {money(fixedBal[sel], 1000)}.
        {/if}
      </Readout>
    </div>

    <h3 class="sub">Left at age {endAge}</h3>
    <div class="figures">
      <Figure label="10th percentile" value={money(d.endBalances.p10, 1000)} note="9 in 10 start years ended with more" />
      <Figure label="Median" value={money(d.endBalances.p50, 1000)} />
      <Figure label="90th percentile" value={money(d.endBalances.p90, 1000)} note="1 in 10 start years ended with more" />
      {#if fixedEnd !== null}<Figure label="At the assumed rate" value={money(fixedEnd, 1000)} />{/if}
    </div>
    <p class="small muted">
      From {pastRecordWords(d)}: only a handful of independent eras.
    </p>
    {#if d.rule === 'combined'}
    <Fold summary={`Why there is money left at age ${endAge}`}>
    <p>
      The rule does not aim to empty the account. It always plans at least {MIN_YEARS_LEFT} years ahead, so at age {endAge} it is still pacing the balance, together with
      any income still to come, to last another {MIN_YEARS_LEFT} years. What is left is that cushion, kept for a longer life than planned, not a sum set aside to leave
      behind.{#if extended}
        The plan-to age is {planTo}, but the plan runs to {endAge} because it always looks at least {MIN_YEARS_LEFT} years ahead.{/if}
    </p>
    </Fold>
    {/if}
    <DataTable caption="Portfolio balance at the start of each year, today’s dollars" columns={cols} {rows} />
  {/if}
</Section>

<style>
  .chart-wrap {
    transition: opacity 0.2s ease;
  }
  .chart-wrap.stale {
    opacity: 0.6;
  }
  .sub {
    font-family: var(--sans);
    font-size: 1rem;
    font-weight: 700;
    margin: 1.5rem 0 0.5rem;
  }
  .figures {
    display: grid;
    grid-template-columns: repeat(auto-fit, minmax(8.5rem, 1fr));
    gap: 12px 20px;
    border-top: 1px solid var(--ink);
    padding-top: 10px;
    margin-bottom: 0.75rem;
  }
</style>
