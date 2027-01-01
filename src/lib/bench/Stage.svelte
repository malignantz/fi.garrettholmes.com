<!--
  The picture that answers every control: this plan, run through a past start year of the reader's
  choosing. The start-year slider sits right under the bars, so cause and effect share one screen.
-->
<script lang="ts">
  import { app } from '../state/app.svelte';
  import { money } from '../format';
  import { pastCaveat } from '../caveat';
  import { plural } from '../charts/scale';
  import { results, showReplay } from '../sections/parts/shared.svelte';
  import IncomeNote from '../sections/parts/IncomeNote.svelte';
  import Legend from '../sections/parts/Legend.svelte';
  import SlotNote from '../sections/parts/SlotNote.svelte';
  import PathChart from './PathChart.svelte';
  import HistoryBar from './HistoryBar.svelte';
  import { axisTop, leanest, lowestAt, worstStart } from './stage';

  const bundle = $derived(app.paths.data);
  const lines = $derived(bundle?.lines ?? []);
  const floor = $derived(bundle?.floor ?? app.floor);
  const line = $derived(lines.find((l) => l.startYear === results.replayYear) ?? null);
  const startAge = $derived(app.plan.person1.age);
  const reference = $derived(app.thisYear.result.spend);

  // The last axis is remembered, so it changes only when the bars no longer suit it.
  let lastTop: number | null = null;
  const top = $derived((lastTop = axisTop(lines, floor, lastTop)));

  const full = $derived(lines.filter((l) => !l.partial));
  const worst = $derived(worstStart(lines));
  const lean = $derived(leanest(lines));
  const unpaid = $derived(full.filter((l) => l.failed.length > 0).length);
  const record = $derived({ windows: full.length, firstStartYear: full[0]?.startYear ?? null, lastStartYear: full[full.length - 1]?.startYear ?? null });

  const quick = $derived.by(() => {
    const has = (y: number) => lines.some((l) => l.startYear === y);
    const list = [
      { year: 1929, label: '1929 crash' },
      { year: 1966, label: '1966 inflation' },
    ].filter((q) => has(q.year));
    if (worst && !list.some((q) => q.year === worst.startYear)) list.push({ year: worst.startYear, label: `Worst: ${worst.startYear}` });
    else if (worst) for (const q of list) if (q.year === worst.startYear) q.label += ', the worst';
    return list;
  });

  let index = $state<number | null>(null);
  const sel = $derived(line && index !== null && index < line.spend.length ? index : null);

  let playing = $state(false);
  function pick(year: number): void {
    playing = false;
    results.replayYear = year;
  }
  function step(by: number): void {
    const i = lines.findIndex((l) => l.startYear === results.replayYear);
    const next = lines[i + by];
    if (next) pick(next.startYear);
  }
  function play(): void {
    if (!playing && full.length && results.replayYear >= full[full.length - 1].startYear) results.replayYear = full[0].startYear;
    playing = !playing;
  }
  $effect(() => {
    if (!playing) return;
    const t = setInterval(() => {
      const i = full.findIndex((l) => l.startYear === results.replayYear);
      if (i < 0 || i >= full.length - 1) playing = false;
      else results.replayYear = full[i + 1].startYear;
    }, 200);
    return () => clearInterval(t);
  });

  const low = $derived(line ? lowestAt(line) : 0);
  const label = $derived(
    line ? `Yearly spending for the ${line.startYear} start year, base and bonus. Lowest ${money(line.spend[low], 100)} at age ${startAge + low}.` : 'Yearly spending. No result yet.',
  );
</script>

<section class="stage" aria-labelledby="stage-title">
  <div class="stage-head">
    <h2 id="stage-title">If your plan had started in <span class="tabular">{results.replayYear}</span></h2>
    <Legend
      items={[
        { kind: 'base', label: 'Base' },
        { kind: 'bonus', label: 'Bonus' },
        ...(floor > 0 ? [{ kind: 'floor' as const, label: `Floor ${money(floor)}` }] : []),
        ...(line?.failed.length ? [{ kind: 'bad' as const, label: '× Floor not paid' }] : []),
      ]}
    />
  </div>

  <SlotNote status={app.paths.status} error={app.paths.error} hasData={!!bundle} what="past start years" />

  {#if line && bundle}
    <IncomeNote />
    <PathChart {line} horizon={bundle.horizon} {startAge} {floor} {top} {label} bind:index describedby="stage-readout" />
    <p class="readout" id="stage-readout" aria-live={playing ? 'off' : 'polite'}>
      {#if sel !== null}
        <strong>Age {startAge + sel}</strong> ({line.startYear + sel}): would have spent <strong>{money(line.spend[sel], 100)}</strong>, {money(line.base[sel], 100)} base and
        {money(line.spend[sel] - line.base[sel], 100)} bonus{#if line.failed.includes(sel)}, <span class="bad">short of the floor</span>{/if}. Balance {money(line.balance[sel], 1000)}.
      {:else}
        Leanest year: <strong>{money(line.spend[low], 100)}</strong> at age {startAge + low} ({line.startYear + low}).
        {#if line.failed.length}<span class="bad">The floor would have gone unpaid in {plural(line.failed.length, 'year')}.</span>
        {:else if floor > 0 && line.floorYears > 0}At the floor in {plural(line.floorYears, 'year')}.{/if}
        {#if line.partial}The data end after {plural(line.spend.length, 'year')}, so this start year is drawn but not counted below.{/if}
      {/if}
    </p>

    <div class="picker">
      <div class="picker-head">
        <span class="picker-title">Drag through history <span class="muted">· taller = a better leanest year</span></span>
      </div>
      <HistoryBar {lines} {floor} {reference} year={results.replayYear} onpick={pick} />
      <div class="quick">
        <span class="controls">
          <button type="button" class="button square" aria-label="Previous start year" onclick={() => step(-1)}>‹</button>
          <button type="button" class="button square" aria-label="Next start year" onclick={() => step(1)}>›</button>
          <button type="button" class="button play" onclick={play}>{playing ? 'Pause' : 'Play'}</button>
        </span>
        {#each quick as q (q.year)}
          <button type="button" class="button" aria-pressed={results.replayYear === q.year} onclick={() => pick(q.year)}>{q.label}</button>
        {/each}
        <button type="button" class="link-button" onclick={() => { playing = false; showReplay(results.replayYear); }}>{results.replayYear} year by year</button>
      </div>
    </div>

    {#if lean}
      <p class="count">
        {#if floor > 0}
          The floor would have been paid in full in <strong>{full.length - unpaid} of {full.length}</strong> start years.
        {/if}
        The leanest single year of them all: <strong>{money(lean.spend, 100)}</strong>, {lean.years.length === 1 ? `starting in ${lean.years[0]}` : `reached from ${lean.years.length} start years`}.
        <span class="muted">{pastCaveat(record, app.plan)} The future could be worse.</span>
      </p>
    {/if}
  {/if}
</section>

<style>
  .stage {
    margin: 10px 0 28px;
    padding-top: 12px;
    border-top: 1px solid var(--line);
  }
  .stage-head {
    display: flex;
    flex-wrap: wrap;
    align-items: baseline;
    justify-content: space-between;
    gap: 0 24px;
  }
  h2 {
    font-size: 1.3rem;
    margin: 0;
  }
  .readout {
    min-height: 3.1em;
    margin: 4px 0 8px;
    font-size: 0.95rem;
    line-height: 1.5;
    max-width: none;
    font-variant-numeric: tabular-nums lining-nums;
  }
  .bad {
    color: var(--bad);
    font-weight: 600;
  }
  .picker-head {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    justify-content: space-between;
    gap: 6px 16px;
    margin-bottom: 4px;
    font-size: 0.9rem;
  }
  .picker-title {
    font-weight: 600;
  }
  .picker-title .muted {
    font-weight: 400;
  }
  .controls,
  .quick {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 8px;
  }
  .quick {
    margin-top: 8px;
    gap: 8px 12px;
  }
  .square {
    min-width: 44px;
    padding-inline: 0;
    justify-content: center;
  }
  .play {
    min-width: 5em;
    justify-content: center;
  }
  .quick .button[aria-pressed='true'] {
    background: var(--ink);
    color: var(--paper);
    border-color: var(--ink);
  }
  .count {
    margin: 14px 0 0;
    font-size: 0.92rem;
    line-height: 1.5;
    max-width: none;
  }
</style>
