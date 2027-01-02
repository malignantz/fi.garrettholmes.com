<!--
  The picture that answers every control: this plan, run through a past start year of the reader's
  choosing. The start-year slider sits right under the bars, so cause and effect share one screen.
-->
<script lang="ts">
  import { app } from '../state/app.svelte';
  import { money } from '../format';
  import { plural } from '../charts/scale';
  import { results, showReplay } from '../sections/parts/shared.svelte';
  import IncomeNote from '../sections/parts/IncomeNote.svelte';
  import Legend from '../sections/parts/Legend.svelte';
  import SlotNote from '../sections/parts/SlotNote.svelte';
  import PathChart from './PathChart.svelte';
  import HistoryBar from './HistoryBar.svelte';
  import Segmented from '../ui/Segmented.svelte';
  import { axisTop, inOrder, lowestAt, marketRank, type StartOrder } from './stage';

  const bundle = $derived(app.paths.data);
  const lines = $derived(bundle?.lines ?? []);
  const floor = $derived(bundle?.floor ?? app.floor);
  const line = $derived(lines.find((l) => l.startYear === results.replayYear) ?? null);
  /** The picture follows the strategy of the last finished run, not the one just picked. */
  const split = $derived(bundle?.rule === 'combined');
  const startAge = $derived(app.plan.person1.age);

  // The last axis is remembered, so it changes only when the bars no longer suit it.
  let lastTop: number | null = null;
  const top = $derived((lastTop = axisTop(lines, floor, lastTop)));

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

<section class="stage sheet" aria-labelledby="stage-title">
  <div class="stage-head">
    <h2 id="stage-title">If your plan had started in <span class="tabular">{results.replayYear}</span></h2>
    <Legend
      items={[
        ...(split ? [{ kind: 'base' as const, label: 'Base' }, { kind: 'bonus' as const, label: 'Bonus' }] : []),
        ...(floor > 0 ? [{ kind: 'floor' as const, label: `Fixed costs ${money(floor)}` }] : []),
        ...(canFail ? [{ kind: 'bad' as const, label: floor > 0 ? '× Base not paid' : '× Not paid in full' }] : []),
      ]}
    />
  </div>

  <SlotNote status={app.paths.status} error={app.paths.error} hasData={!!bundle} what="past start years" />

  {#if line && bundle}
    <IncomeNote link />
    <PathChart {line} horizon={bundle.horizon} {startAge} {floor} {split} {top} {label} bind:index describedby="stage-readout" />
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

    <div class="picker">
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
      <ul class="key">
        {#each outcomes as o (o)}<li><span class={['swatch', o, { plain: !split }]}></span>{outcomeWord[o]}</li>{/each}
      </ul>
      <div class="controls">
        <div class="transport">
          <button type="button" class="step" aria-label="Previous start year" disabled={at <= 0} onclick={() => step(-1)}><span class="chev back" aria-hidden="true"></span></button>
          <button type="button" class="button primary play" onclick={play}><span class={['glyph', { playing }]} aria-hidden="true"></span>{playing ? 'Pause' : 'Play'}</button>
          <button type="button" class="step" aria-label="Next start year" disabled={at >= shown.length - 1} onclick={() => step(1)}><span class="chev" aria-hidden="true"></span></button>
        </div>
        <span class="place"><strong>{results.replayYear}</strong> {line.partial ? 'data end early, not ranked' : marketRank(ranked.indexOf(line), ranked.length)}</span>
        <button type="button" class="link-button" onclick={() => { playing = false; showReplay(results.replayYear); }}>Year by year ↓</button>
      </div>
    </div>
  {/if}
</section>

<style>
  .stage {
    position: relative;
    z-index: 1;
    margin-top: -30px;
    margin-bottom: 18px;
  }
  .stage-head {
    display: flex;
    flex-wrap: wrap;
    align-items: baseline;
    justify-content: space-between;
    gap: 0 24px;
    margin-bottom: 2px;
  }
  h2 {
    font-size: 1.5rem;
  }
  .readout {
    min-height: 3.1em;
    margin: 4px 0 2px;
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
    margin: 8px 0 0;
    padding: 0;
    display: flex;
    flex-wrap: wrap;
    gap: 2px 18px;
    font-size: 0.85rem;
  }
  .swatch {
    display: inline-block;
    width: 10px;
    height: 10px;
    margin-right: 6px;
    border-radius: 3px;
    background: var(--base);
  }
  .swatch.plain {
    background: var(--compare);
  }
  .swatch.floor {
    background: var(--line);
  }
  .swatch.fail {
    background: linear-gradient(var(--bad) 45%, var(--paper) 45% 65%, var(--bad) 65%);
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
  /* One slot holds the three that move the start year; Play is the key in the middle. */
  .transport {
    display: inline-flex;
    align-items: center;
    padding: 3px;
    border: 1px solid var(--line);
    border-radius: 27px;
    background: var(--surface);
    box-shadow: inset 0 2px 3px var(--edge);
  }
  .step {
    display: grid;
    place-items: center;
    width: 46px;
    height: 44px;
    border: 0;
    border-radius: 22px;
    background: none;
    color: var(--accent);
    cursor: pointer;
  }
  .step:hover {
    background: var(--cap);
    box-shadow: var(--lift-cap);
  }
  .step:active {
    box-shadow: var(--press-cap);
  }
  .step:disabled {
    color: var(--line);
    background: none;
    box-shadow: none;
    cursor: not-allowed;
  }
  .chev {
    width: 10px;
    height: 10px;
    border: solid currentColor;
    border-width: 2.5px 2.5px 0 0;
    border-radius: 2px;
    transform: translateX(-2px) rotate(45deg);
  }
  .chev.back {
    transform: translateX(2px) rotate(-135deg);
  }
  .play {
    min-width: 6.4em;
    justify-content: center;
    border-radius: 22px;
    font-weight: 700;
  }
  .play:hover,
  .play:active {
    transform: none;
  }
  .glyph {
    width: 11px;
    height: 13px;
    background: currentColor;
    clip-path: polygon(0 0, 100% 50%, 0 100%);
  }
  .glyph.playing {
    clip-path: polygon(0 0, 36% 0, 36% 100%, 64% 100%, 64% 0, 100% 0, 100% 100%, 0 100%);
  }
  /* Keep the same height whichever strategy or start year is shown. */
  .stage-head {
    min-height: 30px;
  }
  @media (max-width: 719px) {
    .stage-head {
      min-height: 80px;
      align-content: flex-start;
    }
    .readout {
      min-height: 3lh;
    }
    .key {
      min-height: 46px;
      align-content: flex-start;
    }
  }
</style>
