<!--
  "Replay one start year": one past start year, year by year. Base and bonus bars with the floor,
  the balance, a table, and a two-sentence summary. The risk strip also picks the year here.
-->
<script lang="ts">
  import { app } from '../state/app.svelte';
  import Section from '../ui/Section.svelte';
  import DataTable from '../ui/DataTable.svelte';
  import Fold from '../ui/Fold.svelte';
  import Notice from '../ui/Notice.svelte';
  import type { Column } from '../ui/table';
  import type { YearRow } from '../../engine/types';
  import AgeChart from '../charts/AgeChart.svelte';
  import IncomeNote from './parts/IncomeNote.svelte';
  import Legend from './parts/Legend.svelte';
  import Readout from './parts/Readout.svelte';
  import ReplayBars from './parts/ReplayBars.svelte';
  import SlotNote from './parts/SlotNote.svelte';
  import { results } from './parts/shared.svelte';
  import { limitHeld, replaySummary, shockWords } from './parts/replaySummary';
  import { money, percent, percentShort } from '../format';
  import { plural } from '../charts/scale';

  const sim = $derived(app.sim.data);
  const range = $derived(sim?.replayRange ?? null);
  const split = $derived(sim ? sim.rule === 'combined' : app.combined);
  const floor = $derived(sim?.floor ?? (app.combined ? app.floor : 0));
  const horizon = $derived(sim?.horizon ?? app.thisYear.horizon);
  const badYear = $derived(sim?.badYear?.startYear ?? null);

  $effect(() => {
    app.ensureReplay(results.replayYear);
  });
  const slot = $derived(app.replay);
  const path = $derived(slot.data);
  const current = $derived(path && path.startYear === results.replayYear ? path : null);
  const shown = $derived(path);
  const rows = $derived(shown?.rows ?? []);

  const years = $derived.by(() => {
    if (!range) return [] as number[];
    const out: number[] = [];
    for (let y = range.first; y <= range.partialLast; y++) out.push(y);
    return out;
  });
  const yearsLeft = (y: number) => (range ? range.dataLastYear - y + 1 : 0);
  const partialNote = (y: number) => (range && y + horizon - 1 > range.dataLastYear ? ` (data end after ${plural(yearsLeft(y), 'year')})` : '');

  const quick = $derived.by(() => {
    const list: { year: number; label: string }[] = [
      { year: 1929, label: '1929' },
      { year: 1966, label: '1966' },
      { year: 2000, label: '2000' },
    ];
    if (badYear !== null && !list.some((q) => q.year === badYear)) list.push({ year: badYear, label: `${badYear}, a bad case` });
    return list.filter((q) => !range || (q.year >= range.first && q.year <= range.partialLast));
  });

  function pick(y: number): void {
    if (Number.isFinite(y)) results.replayYear = y;
  }

  let index = $state<number | null>(null);
  let balIndex = $state<number | null>(null);
  const sel = $derived(index !== null && index < rows.length ? index : null);
  const balSel = $derived(balIndex !== null && balIndex < rows.length ? balIndex : null);

  const basis = $derived(app.plan.shock.basis === 'real' ? 'real' : 'nominal');
  const statusWord = (r: YearRow): string => {
    if (r.failed && floor > 0) return 'floor not paid';
    if (r.failed || r.ranOut) return 'ran out';
    if (r.status === 'shock') return `shock: ${percentShort(r.bonusShare, 0)} of the bonus`;
    if (r.status === 'recovery') return `recovery: ${percentShort(r.bonusShare, 0)} of the bonus`;
    if (floor > 0 && r.spendActual <= floor + 0.005) return 'at the base';
    if (split && limitHeld(r, floor)) return `limit on cuts: ${money(r.spend)}, not ${money(Math.max(r.target, floor))}`;
    return 'normal';
  };
  const limitYears = $derived(split ? rows.filter((r) => limitHeld(r, floor)) : []);
  const bonusPaid = (r: YearRow) => Math.max(0, r.spendActual - Math.min(r.base, r.spendActual));

  const shockYears = $derived(rows.filter((r) => r.status === 'shock').map((r) => r.year).filter((y): y is number => y !== null));
  const recoveryYears = $derived(rows.filter((r) => r.status === 'recovery').map((r) => r.year).filter((y): y is number => y !== null));
  /** One line per shock or recovery year, from the row's data. */
  const shockLines = $derived(
    rows.map((r, i) => (r.status === 'normal' ? null : `${r.year ?? `age ${r.age}`}: ${shockWords(rows, i, basis)}`)).filter((x): x is string => x !== null),
  );
  const summary = $derived(shown ? replaySummary(shown, floor, split) : '');
  const lastRow = $derived(rows.length ? rows[rows.length - 1] : null);

  const label = $derived(shown ? `Spending each year for the ${shown.startYear} start year${split ? ', base and bonus' : ''}. ${summary}` : 'Replay chart. No result yet.');
  const balLabel = $derived(
    shown && lastRow ? `Portfolio balance for the ${shown.startYear} start year, from ${money(rows[0].balance, 1000)} to ${money(lastRow.endBalance, 1000)}.` : 'Balance chart.',
  );

  interface TRow extends Record<string, unknown> {
    age: number;
    year: number | null;
    ret: number;
    balance: number;
    base: number;
    bonus: number;
    spend: number;
    withdrawal: number;
    status: string;
  }
  const tableRows = $derived(
    rows.map(
      (r): TRow => ({
        age: r.age,
        year: r.year,
        ret: r.realReturn,
        balance: r.balance,
        base: Math.min(r.base, r.spendActual),
        bonus: bonusPaid(r),
        spend: r.spendActual,
        withdrawal: r.withdrawal,
        status: statusWord(r),
      }),
    ),
  );
  const m = (v: unknown) => money(typeof v === 'number' ? v : NaN);
  const cols = $derived<Column<TRow>[]>([
    { key: 'age', label: 'Age', align: 'left' },
    { key: 'year', label: 'Year' },
    { key: 'ret', label: 'Return after inflation', format: (v) => percent(v as number, 1) },
    { key: 'balance', label: 'Balance at the start', format: m },
    ...(split
      ? [
          { key: 'base', label: 'Base', format: m },
          { key: 'bonus', label: 'Bonus paid', format: m },
        ]
      : []),
    { key: 'spend', label: 'Spending', format: m },
    { key: 'withdrawal', label: 'Withdrawal', format: m },
    { key: 'status', label: 'What happened', align: 'left' as const },
  ]);
  const lead = $derived(summary || 'Walk through one past start year, year by year.');
</script>

<Section id="replay" title="Replay one start year" {lead} busy={(app.replay.status === 'running' || !current) && !!app.replay.data}>
  <div class="controls">
    <div class="quick" role="group" aria-label="Start years to replay">
      {#each quick as q (q.year)}
        <button type="button" class="button" aria-pressed={results.replayYear === q.year} onclick={() => pick(q.year)}>{q.label}</button>
      {/each}
    </div>
    {#if years.length > 0}
      <label class="pick">
        <span>Any start year</span>
        <select class="text-input" value={results.replayYear} onchange={(e) => pick(Number((e.currentTarget as HTMLSelectElement).value))}>
          {#each years as y (y)}
            <option value={y}>{y}{partialNote(y)}</option>
          {/each}
        </select>
      </label>
    {/if}
  </div>

  <SlotNote status={slot.status} error={slot.error} hasData={!!shown} what="that start year" />
  {#if slot.status === 'ready' && path === null}
    <Notice level="caution">There are no returns for {results.replayYear} in the data. Choose a year from {range?.first ?? '—'} to {range?.partialLast ?? '—'}.</Notice>
  {/if}
  {#if shown && rows.length > 0}
    <div class={['body', { stale: slot.status === 'running' || !current }]}>
      {#if shown.partial}
        <Notice level="caution" title="Partial">
          The data end after {plural(rows.length, 'year')}, in {lastRow?.year}, so this replay stops at age {lastRow?.age} instead of running all {horizon} years. It
          is not one of the start years behind the counts above or the bands under Ranges.
        </Notice>
      {/if}

      <IncomeNote />
      <Legend
        items={[
          ...(split ? [{ kind: 'base' as const, label: 'Base' }, { kind: 'bonus' as const, label: 'Bonus paid' }] : [{ kind: 'compare' as const, label: 'Spending' }]),
          ...(floor > 0 ? [{ kind: 'floor' as const, label: `Fixed costs ${money(floor)}` }] : []),
          ...(rows.some((r) => r.failed) ? [{ kind: 'bad' as const, label: floor > 0 ? '× Floor not paid' : '× Not paid in full' }] : []),
        ]}
      />
      {#if shockYears.length || recoveryYears.length}
        <p class="marks small"><span aria-hidden="true">▼</span> shock year (less of the bonus after a fall) · <span aria-hidden="true">▽</span> recovery year</p>
      {/if}
      <ReplayBars {rows} {floor} {split} {label} bind:index describedby="replay-readout" />
      <Readout id="replay-readout" active={sel !== null}>
        {#if sel !== null}
          {@render yearLine(rows[sel])}
        {/if}
      </Readout>

      {#if shockYears.length || recoveryYears.length || limitYears.length}
        <p class="small status-list">
          {#if shockYears.length || recoveryYears.length}Shock and recovery years: {shockLines.join('; ')}.{/if}
          {#if limitYears.length}
            The limit on cuts held spending up in {limitYears.map((r) => r.year ?? `age ${r.age}`).join(', ')}: those years spent more than the rule’s
            own figure, and the years after paid for it.
          {/if}
        </p>
      {/if}

      <Fold summary="The balance over the same years">
      <AgeChart
        xs={rows.map((r) => r.age)}
        lines={[{ values: rows.map((r) => r.balance), kind: 'median', label: 'Balance' }]}
        label={balLabel}
        height={170}
        bind:index={balIndex}
        describedby="replay-bal-readout"
      />
      <Readout id="replay-bal-readout" active={balSel !== null}>
        {#if balSel !== null}
          <strong>Age {rows[balSel].age}</strong>{rows[balSel].year !== null ? ` (${rows[balSel].year})` : ''}: balance {money(rows[balSel].balance, 1000)} at the start of the year,
          return {percent(rows[balSel].realReturn, 1)} after inflation.
        {/if}
      </Readout>

      </Fold>
      <Fold summary="About this replay">
        {#if badYear !== null}
          <p>{badYear} is the start year whose average spending over the plan was nearest the 10th percentile of all start years: a typical bad case, not the worst.</p>
        {/if}
        {#if split}<p>
          {#if !(app.plan.shock.on && floor > 0)}
            The shock rule is off, so every year pays the full bonus the rule works out.
          {:else if !(shockYears.length || recoveryYears.length)}
            No shock years in this start year.
          {/if}
          {#if app.plan.cutLimit.on && !limitYears.length}
            The limit on cuts ({percentShort(app.plan.cutLimit.maxCut, 0)}) never raised spending in this start year.
          {/if}
        </p>{/if}
      </Fold>

      <DataTable caption={`The ${shown.startYear} start year, today’s dollars`} columns={cols} rows={tableRows} />
    </div>
  {/if}
</Section>

{#snippet yearLine(r: YearRow)}
  <strong>Age {r.age}</strong>{r.year !== null ? ` (${r.year})` : ''}: spending {money(r.spendActual, 100)}{#if split}{' '}= base {money(Math.min(r.base, r.spendActual), 100)} + bonus
  {money(bonusPaid(r), 100)}{/if}; {statusWord(r)}; balance {money(r.balance, 1000)}; return {percent(r.realReturn, 1)} after inflation.
{/snippet}

<style>
  .controls {
    display: flex;
    flex-wrap: wrap;
    gap: 12px 20px;
    align-items: flex-end;
    margin-bottom: 0.5rem;
  }
  .quick {
    display: flex;
    flex-wrap: wrap;
    gap: 8px;
  }
  .quick .button[aria-pressed='true'] {
    background: linear-gradient(var(--near-top), var(--near));
    border-color: var(--near);
    box-shadow: var(--lift-near);
    color: var(--near-ink);
    transform: none;
  }
  .pick {
    display: flex;
    flex-direction: column;
    font-size: 0.9rem;
    font-weight: 600;
    min-width: 12rem;
  }
  .body {
    transition: opacity 0.2s ease;
  }
  .body.stale {
    opacity: 0.6;
  }
  .marks {
    margin: 0.25rem 0 0;
    color: var(--muted);
  }
  .status-list {
    margin-top: 0.5rem;
  }
</style>
