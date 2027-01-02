<!--
  The picture that answers every control: this plan, run through a past start year of the reader's
  choosing. The start-year slider sits right under the bars, so cause and effect share one screen.
-->
<script lang="ts">
  import { app } from '../state/app.svelte';
  import { money } from '../format';
  import { percentileSorted } from '../../engine/aggregates';
  import { plural } from '../charts/scale';
  import { results, showReplay } from '../sections/parts/shared.svelte';
  import IncomeNote from '../sections/parts/IncomeNote.svelte';
  import Legend from '../sections/parts/Legend.svelte';
  import SlotNote from '../sections/parts/SlotNote.svelte';
  import PathChart from './PathChart.svelte';
  import HistoryBar from './HistoryBar.svelte';
  import Segmented from '../ui/Segmented.svelte';
  import { sceneTop, inOrder, lowestAt, marketRank, type StartOrder } from './stage';

  const bundle = $derived(app.paths.data);
  const lines = $derived(bundle?.lines ?? []);
  const floor = $derived(bundle?.floor ?? app.floor);
  const line = $derived(lines.find((l) => l.startYear === results.replayYear) ?? null);
  /** The picture follows the strategy of the last finished run, not the one just picked. */
  const split = $derived(bundle?.rule === 'combined');
  const startAge = $derived(app.plan.person1.age);

  /** What all full start years spent at each age, from the same run as the bars in front of them. */
  const hills = $derived.by(() => {
    const full = lines.filter((l) => !l.partial);
    if (!bundle || !full.length) return null;
    const byAge = Array.from({ length: bundle.horizon }, (_, i) => full.map((l) => l.spend[i] ?? 0).sort((a, b) => a - b));
    return { far: byAge.map((v) => percentileSorted(v, 90)), mid: byAge.map((v) => percentileSorted(v, 50)), near: byAge.map((v) => percentileSorted(v, 10)) };
  });

  // The last axis is remembered, so it changes only when the bars no longer suit it.
  let lastTop: number | null = null;
  const top = $derived((lastTop = sceneTop(lines, floor, Math.max(0, ...(hills?.far ?? [])), lastTop)));

  const ranked = $derived(inOrder(lines, 'market'));
  let chosen = $state<StartOrder>('time');
  /** A start year whose data end early has no place in the ranking, so it is shown in time order. */
  const order = $derived<StartOrder>(line?.partial || ranked.length < 2 ? 'time' : chosen);
  const shown = $derived(inOrder(lines, order));
  const at = $derived(shown.findIndex((l) => l.startYear === results.replayYear));
  /** Strategies that spend a share of what is left always pay in full. */
  const canFail = $derived(floor > 0 || (bundle?.rule !== 'vpw' && !split));
  /** What the bar colours mean: every outcome the strategy allows, so the key keeps its size. */
  const outcomes = $derived<('above' | 'floor' | 'fail')[]>(floor > 0 ? ['above', 'floor', 'fail'] : canFail ? ['above', 'fail'] : ['above']);
  const outcomeWord = $derived({ above: floor > 0 ? 'Always had some bonus' : 'Paid in full', floor: 'Bonus fell to nothing', fail: floor > 0 ? 'Base not paid' : 'Not paid in full' });

  let index = $state<number | null>(null);
  const sel = $derived(line && index !== null && index < line.spend.length ? index : null);

  let playing = $state(false);
  function pick(year: number): void {
    playing = false;
    results.replayYear = year;
  }
  function reorder(to: StartOrder): void {
    playing = false;
    // From a start year with no place in the ranking, go to the last one that has a place.
    if (to === 'market' && line?.partial) results.replayYear = Math.max(...ranked.map((l) => l.startYear));
    chosen = to;
  }
  function step(by: number): void {
    const next = shown[at + by];
    if (next) pick(next.startYear);
  }
  /** Playing runs over the full start years only. */
  const reel = $derived(shown.filter((l) => !l.partial));
  function play(): void {
    if (!playing && reel.length && (line?.partial || results.replayYear === reel[reel.length - 1].startYear)) results.replayYear = reel[0].startYear;
    playing = !playing;
  }
  $effect(() => {
    if (!playing) return;
    const t = setInterval(() => {
      const i = reel.findIndex((l) => l.startYear === results.replayYear);
      if (i < 0 || i >= reel.length - 1) playing = false;
      else results.replayYear = reel[i + 1].startYear;
    }, 200);
    return () => clearInterval(t);
  });

  const low = $derived(line ? lowestAt(line) : 0);
  const label = $derived(
    line ? `Yearly spending for the ${line.startYear} start year${split ? ', base and bonus' : ''}. Lowest ${money(line.spend[low], 100)} at age ${startAge + low}.` : 'Yearly spending. No result yet.',
  );
</script>

<section class="stage" aria-labelledby="stage-title">
  <div class="stage-head">
    <h2 id="stage-title">If your plan had started in <span class="tabular">{results.replayYear}</span></h2>
    {#if line}<IncomeNote link />{/if}
  </div>

  <SlotNote status={app.paths.status} error={app.paths.error} hasData={!!bundle} what="past start years" />

  {#if line && bundle}
    <PathChart {line} horizon={bundle.horizon} {startAge} {floor} {split} {top} {hills} {label} bind:index describedby="stage-readout" />
    <div class="picture-key">
    <Legend
      items={[
        ...(split ? [{ kind: 'base' as const, label: 'Base' }, { kind: 'bonus' as const, label: 'Bonus' }] : []),
        ...(floor > 0 ? [{ kind: 'floor' as const, label: `Fixed costs ${money(floor)}` }] : []),
        ...(canFail ? [{ kind: 'bad' as const, label: floor > 0 ? '× Base not paid' : '× Not paid in full' }] : []),
        { kind: 'hills' as const, label: 'Behind: all start years, 90th, 50th and 10th percentile' },
      ]}
    />
    </div>
    <p class="readout" id="stage-readout" aria-live={playing ? 'off' : 'polite'}>
      {#if sel !== null}
        <strong>Age {startAge + sel}</strong> ({line.startYear + sel}): would have spent <strong>{money(line.spend[sel], 100)}</strong>{#if split}, {money(line.base[sel], 100)} base and
        {money(line.spend[sel] - line.base[sel], 100)} bonus{/if}{#if line.failed.includes(sel)}, <span class="bad">short of the {floor > 0 ? 'base' : 'full amount'}</span>{/if}. Balance {money(line.balance[sel], 1000)}.
      {:else}
        {#if line.failed.length}<span class="bad">The money would have run out at age {startAge + line.failed[0]}</span> ({line.startYear + line.failed[0]}), {floor > 0 ? 'with the base unpaid' : 'with spending short'} in {plural(line.failed.length, 'year')}. After that, the worst year had only {money(Math.min(...line.failed.map((i) => line.spend[i])), 100)} to spend.
        {:else}Lowest year: <strong>{money(line.spend[low], 100)}</strong> at age {startAge + low} ({line.startYear + low}).{/if}
        {#if !line.failed.length && floor > 0 && line.floorYears > 0}No bonus in {plural(line.floorYears, 'year')}.{/if}
        {#if line.partial}The data end after {plural(line.spend.length, 'year')}, so this start year is drawn but not counted above.{/if}
      {/if}
    </p>

    <div class="picker sheet">
      <div class="picker-head">
        <p class="picker-title"><strong>Pick a start year.</strong> <span class="muted">Taller bar = better market to retire into.</span></p>
        {#if ranked.length > 1}
          <Segmented
            label="Order of start years"
            hideLegend
            size="small"
            options={[
              { value: 'time', label: 'By year' },
              { value: 'market', label: 'Worst to best' },
            ]}
            value={order}
            onchange={reorder}
          />
        {/if}
      </div>
      <HistoryBar {lines} {order} {floor} {split} year={results.replayYear} onpick={pick} />
      <div class="controls">
        <button type="button" class="button square" aria-label="Previous start year" disabled={at <= 0} onclick={() => step(-1)}>‹</button>
        <button type="button" class="button square" aria-label="Next start year" disabled={at >= shown.length - 1} onclick={() => step(1)}>›</button>
        <button type="button" class="button play" onclick={play}>{playing ? 'Pause' : 'Play'}</button>
        <span class="place"><strong>{results.replayYear}</strong> {line.partial ? 'data end early, not ranked' : marketRank(ranked.indexOf(line), ranked.length)}</span>
        <button type="button" class="link-button" onclick={() => { playing = false; showReplay(results.replayYear); }}>Year by year ↓</button>
        <ul class="key">
          {#each outcomes as o (o)}<li><span class={['swatch', o, { plain: !split }]}></span>{outcomeWord[o]}</li>{/each}
        </ul>
      </div>
    </div>
  {/if}
</section>

<style>
  .stage {
    margin: 14px 0 34px;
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
  /* The start years lie on a near sheet of their own, at the foot of the picture. */
  .picker {
    padding: 12px 16px 8px;
  }
  @media (min-width: 720px) {
    .picker {
      padding: 14px 28px 18px;
    }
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
    margin: 0;
  }
  .picker-head :global(.segmented-field) {
    margin: 0;
  }
  .picker-head :global(.field-head) {
    display: contents;
  }
  .picker-head :global(.seg-option) {
    white-space: nowrap;
  }
  .key {
    list-style: none;
    margin: 0 0 0 auto;
    padding: 0;
    display: flex;
    flex-wrap: wrap;
    gap: 2px 18px;
    font-size: 0.85rem;
  }
  .swatch {
    display: inline-block;
    width: 12px;
    height: 12px;
    border-radius: 3px;
    margin-right: 6px;
    background: var(--base);
  }
  .swatch.plain {
    background: var(--compare);
  }
  .swatch.floor {
    background: var(--line);
  }
  .swatch.fail {
    background: var(--bad);
  }
  .controls {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 8px;
    margin-top: 10px;
  }
  .place {
    margin: 0 8px;
    font-size: 0.95rem;
    font-variant-numeric: tabular-nums lining-nums;
  }
  .square {
    min-width: 44px;
    padding-inline: 0;
    justify-content: center;
    font-size: 1.3rem;
    line-height: 1;
  }
  .play {
    min-width: 5em;
    justify-content: center;
  }
  /* Keep the same height whichever strategy or start year is shown. */
  .stage-head {
    min-height: 30px;
  }
  @media (max-width: 719px) {
    .stage-head {
      min-height: 58px;
      align-content: flex-start;
    }
    .picture-key {
      min-height: 72px;
    }
    .readout {
      min-height: 3lh;
    }
    .key {
      width: 100%;
      min-height: 46px;
      align-content: flex-start;
    }
  }

  /* At these widths VISTA's longer key takes a second line; the room is kept for every strategy. */
  @media (min-width: 720px) and (max-width: 1199px) {
    .controls {
      min-height: 73px;
      align-content: flex-start;
    }
  }
</style>
