<!--
  One cell per start year, one row per decade, shaded by how low that start year's spending went.
  Failures carry a cross and floor years a dot as well as a colour. Arrow keys move between cells
  (left/right a year, up/down a decade); Enter or a click replays that start year.
-->
<script lang="ts">
  import type { StartYearSummary } from '../../worker/protocol';
  import { money } from '../../format';
  import { plural } from '../../charts/scale';
  import { byDecade, gridMove, STRIP_BINS, stripClass } from './strip';
  import type { StripClass } from './strip';

  interface Props {
    starts: StartYearSummary[];
    floor: number;
    /** This year's planned spending (the reference for the shading). */
    reference: number;
    selected: number | null;
    onpick: (year: number) => void;
    shockOn: boolean;
  }
  let { starts, floor, reference, selected, onpick, shockOn }: Props = $props();

  const byYear = $derived(new Map(starts.map((s) => [s.startYear, s])));
  const years = $derived(starts.map((s) => s.startYear));
  const cls = (s: StartYearSummary): StripClass => stripClass(s, floor, reference);
  const rows = $derived(
    byDecade(years).map((r) => ({
      decade: r.decade,
      cells: r.cells.map((y) => {
        const s = y === null ? null : (byYear.get(y) ?? null);
        return s ? { y: s.startYear, s, c: cls(s) } : null;
      }),
    })),
  );
  const counts = $derived.by(() => {
    const c: Record<StripClass, number> = { fail: 0, floor: 0, low: 0, mid: 0, high: 0, top: 0 };
    for (const s of starts) c[cls(s)]++;
    return c;
  });
  const legend = $derived(
    (Object.keys(STRIP_BINS) as StripClass[]).filter((k) => (k !== 'floor' || floor > 0) && (k !== 'fail' || floor > 0)),
  );

  // Roving focus: one cell is in the tab order.
  let focusYear = $state<number | null>(null);
  let shownYear = $state<number | null>(null);
  const tabYear = $derived(focusYear ?? (selected !== null && byYear.has(selected) ? selected : years[0] ?? null));
  const shown = $derived(shownYear);
  const info = $derived(shown !== null ? byYear.get(shown) ?? null : null);
  let grid: HTMLDivElement | undefined = $state();

  function key(e: KeyboardEvent, year: number): void {
    const next = gridMove(e.key, year, years);
    if (next === null) return;
    e.preventDefault();
    focusYear = next;
    grid?.querySelector<HTMLButtonElement>(`[data-year="${next}"]`)?.focus();
  }

  function describe(s: StartYearSummary): string {
    const bits = [`Start year ${s.startYear}`, `lowest year ${money(s.lowestSpend, 100)}`];
    if (s.failedYears > 0) bits.push(`could not pay the base in ${plural(s.failedYears, 'year')}`);
    else if (floor > 0 && s.floorYears > 0) bits.push(`at the base in ${plural(s.floorYears, 'year')}`);
    return bits.join(', ');
  }
</script>

<div class="strip" bind:this={grid} role="grid" aria-label="Start years by decade. Choose one to replay it." aria-describedby="strip-readout">
  {#each rows as row (row.decade)}
    <div class="strip-row" role="row">
      <span class="decade" role="rowheader">{row.decade}s</span>
      {#each row.cells as cell, i (i)}
        {#if cell === null}
          <span class="cell empty" role="gridcell" aria-hidden="true"></span>
        {:else}
          <span role="gridcell" class="gc">
            <button
              type="button"
              class={['cell', `c-${cell.c}`, { selected: selected === cell.y }]}
              data-year={cell.y}
              tabindex={tabYear === cell.y ? 0 : -1}
              aria-label={describe(cell.s)}
              aria-pressed={selected === cell.y}
              onclick={() => onpick(cell.y)}
              onkeydown={(e) => key(e, cell.y)}
              onfocus={() => {
                focusYear = cell.y;
                shownYear = cell.y;
              }}
              onblur={() => (focusYear = focusYear === cell.y ? null : focusYear)}
              onpointerenter={() => (shownYear = cell.y)}
            >
              <span class="digit" aria-hidden="true">{cell.y % 10}</span>
              {#if STRIP_BINS[cell.c].mark}<span class="mark" aria-hidden="true">{STRIP_BINS[cell.c].mark}</span>{/if}
            </button>
          </span>
        {/if}
      {/each}
    </div>
  {/each}
</div>

<p class="strip-readout" id="strip-readout" aria-live="polite">
  {#if info}
    <strong>{info.startYear}</strong>: lowest year {money(info.lowestSpend, 100)}{#if info.failedYears > 0}; <span class="bad">could not pay the base in {plural(info.failedYears, 'year')}</span>{:else if floor > 0 && info.floorYears > 0}; at the base in {plural(info.floorYears, 'year')}{/if};
    average {money(info.lifetimeAverage, 100)} a year; ended with {money(info.endBalance, 1000)}{#if shockOn}; {plural(info.shockYears, 'shock year')}{/if}. Select to replay it.
  {:else}
    <span class="muted">Point at a year, or tab into the grid and use the arrow keys. Select a year to replay it.</span>
  {/if}
</p>

<ul class="strip-legend">
  {#each legend as k (k)}
    <li>
      <span class={['cell', 'sample', `c-${k}`]} aria-hidden="true">{#if STRIP_BINS[k].mark}<span class="mark">{STRIP_BINS[k].mark}</span>{/if}</span>
      {STRIP_BINS[k].label} <span class="muted">({counts[k]})</span>
    </li>
  {/each}
</ul>

<style>
  .strip {
    display: grid;
    gap: 3px;
    margin: 0.75rem 0 0.25rem;
    max-width: 34rem;
  }
  .strip-row {
    display: grid;
    grid-template-columns: 3.4rem repeat(10, minmax(0, 1fr));
    gap: 3px;
    align-items: stretch;
  }
  .decade {
    font-size: 0.8rem;
    color: var(--muted);
    align-self: center;
    font-variant-numeric: tabular-nums lining-nums;
  }
  .gc {
    display: block;
    min-width: 0;
  }
  .cell {
    position: relative;
    display: flex;
    align-items: center;
    justify-content: center;
    width: 100%;
    height: 36px;
    padding: 0;
    border: 1px solid transparent;
    border-radius: 4px 4px 3px 4px;
    font-size: 0.75rem;
    font-variant-numeric: tabular-nums lining-nums;
    cursor: pointer;
    color: var(--ink);
    /* Each start year a small tile: a pale break at the lip, a bare foot. */
    box-shadow: inset 0 1.5px 0 rgba(255, 255, 255, 0.35), inset 0 -3px 0 var(--clay-side);
    transition: transform 0.1s ease-out;
  }
  .cell.empty {
    box-shadow: none;
    background: none;
  }
  .cell:hover:not(.empty, .sample) {
    transform: translateY(-2px);
    border-color: var(--ink);
  }
  .cell.selected {
    z-index: 1;
    outline: 2px solid var(--ink);
    outline-offset: 1px;
    font-weight: 700;
    transform: translateY(-3px);
    box-shadow: 0 5px 5px var(--shade);
  }
  .cell:focus-visible {
    outline: 3px solid var(--focus);
    outline-offset: 1px;
  }
  .mark {
    position: absolute;
    top: 0;
    right: 3px;
    font-size: 0.8rem;
    line-height: 1.1;
    font-weight: 700;
  }
  /* One hue, light to dark: the darker, the higher the lowest year held. */
  .c-top {
    background: var(--base);
    color: var(--paper);
  }
  .c-high {
    background: var(--strip-high-bg);
    color: var(--strip-high-ink);
  }
  .c-mid {
    background: color-mix(in srgb, var(--base) 42%, var(--surface));
  }
  .c-low {
    background: color-mix(in srgb, var(--base) 14%, var(--surface));
  }
  .c-floor {
    background: var(--surface);
    border-color: var(--line);
  }
  .c-fail {
    background: var(--bad);
    color: var(--paper);
  }
  .strip-readout {
    min-height: 3em;
    font-size: 0.9rem;
    margin: 0.4rem 0 0.5rem;
    font-variant-numeric: tabular-nums lining-nums;
  }
  .bad {
    color: var(--bad);
    font-weight: 600;
  }
  .strip-legend {
    list-style: none;
    padding: 0;
    margin: 0 0 1rem;
    display: grid;
    grid-template-columns: repeat(auto-fill, minmax(15rem, 1fr));
    gap: 4px 16px;
    font-size: 0.85rem;
  }
  .strip-legend li {
    display: flex;
    align-items: center;
    gap: 8px;
  }
  .sample {
    width: 26px;
    height: 18px;
    flex: none;
    cursor: default;
  }
  .sample .mark {
    right: 2px;
    top: -1px;
  }
</style>
