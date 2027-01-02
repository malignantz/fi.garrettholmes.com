<!--
  The start-year picker of the strategy comparison: one bar per start year, hardest market on the
  left, as tall as the level withdrawal that year's market could have carried. It is a slider (press
  or drag, or the arrow keys), with buttons for the usual percentiles underneath.
-->
<script lang="ts">
  import Segmented from '../../ui/Segmented.svelte';
  import { linear, maxOf, nearestIndex, stepIndex } from '../../charts/scale';
  import { percent } from '../../format';
  import { rankWords, stopRank, STOPS } from './compareYears';

  interface Props {
    /** Start years and level rates, hardest market first. */
    years: number[];
    rates: number[];
    /** The shared starting rate, drawn as a reference line. */
    rate: number;
    rank: number;
    /** The chosen percentile, or null when a year was chosen directly. */
    stop: number | null;
    onrank: (rank: number) => void;
    onstop: (q: number) => void;
  }
  let { years, rates, rate, rank, stop, onrank, onstop }: Props = $props();

  let w = $state(0);
  const height = 96;
  const m = { t: 20, b: 2 };
  const n = $derived(years.length);
  const slotW = $derived(n > 0 ? w / n : 0);
  const gap = $derived(slotW >= 5 ? 2 : 1);
  const y = $derived(linear(0, maxOf(rates, rate), height - m.b, m.t));
  const xs = $derived(years.map((_, i) => (i + 0.5) * slotW));
  const labelX = $derived(Math.max(18, Math.min(w - 18, xs[rank] ?? 0)));
  const calendar = $derived([...years].sort((a, b) => a - b));
  let svg: SVGSVGElement | undefined = $state();

  function at(e: PointerEvent): void {
    if (!svg || (e.type === 'pointermove' && e.buttons === 0)) return;
    const i = nearestIndex(xs, e.clientX - svg.getBoundingClientRect().left);
    if (i >= 0 && i !== rank) onrank(i);
  }
  function key(e: KeyboardEvent): void {
    const next = stepIndex(e.key, rank, n, 10);
    if (next === null) return;
    e.preventDefault();
    if (next !== rank) onrank(next);
  }
</script>

<div class="ranker">
  <p class="head"><span>Hardest market</span><span>Kindest market</span></p>
  <div class="bars" bind:clientWidth={w} style:min-height={`${height}px`}>
    {#if w > 0 && n > 0}
      <svg
        bind:this={svg}
        role="slider"
        tabindex="0"
        aria-label="Start year, from the hardest market to the kindest"
        aria-valuemin={1}
        aria-valuemax={n}
        aria-valuenow={rank + 1}
        aria-valuetext={`${years[rank]}, ${rankWords(rank, n)}`}
        width={w}
        {height}
        viewBox={`0 0 ${w} ${height}`}
        onpointerdown={at}
        onpointermove={at}
        onkeydown={key}
      >
        {#each rates as r, i (years[i])}
          <rect class={['bar', { on: i === rank }]} x={i * slotW + gap / 2} width={Math.max(1, slotW - gap)} y={y(r)} height={Math.max(1, y(0) - y(r))} />
        {/each}
        <line class="rate" x1="0" x2={w} y1={y(rate)} y2={y(rate)} />
        <text class="year" x={labelX} y={Math.max(13, y(rates[rank] ?? 0) - 6)} text-anchor="middle">{years[rank]}</text>
      </svg>
    {/if}
  </div>
  <div class="stops">
    <Segmented label="Jump to a percentile of start years" hideLegend size="small" options={STOPS.map((s) => ({ value: s.q as number, label: s.label }))} value={stop ?? -1} onchange={onstop} />
  </div>
  <label class="direct small">
    <span>Or pick a year</span>
    <select value={years[rank]} onchange={(e) => onrank(years.indexOf(Number(e.currentTarget.value)))}>
      {#each calendar as yr (yr)}<option value={yr}>{yr}</option>{/each}
    </select>
  </label>
  <p class="small muted note">
    {#if n > 0}
      In {years[rank]} the market could have carried a level {percent(rates[rank], 1)} of the starting portfolio a year, {rankWords(rank, n)}. That ranking
      depends on returns alone, so it favours no strategy. The line across the bars is at {percent(rate, 2).replace(/\.?0+%$/, '%')}.{#if stop !== null && stopRank(stop, n) === rank && stop > 0 && stop < 100 && stop !== 50}{' '}It is the start year nearest the {stop}th percentile.{/if}
    {/if}
  </p>
</div>

<style>
  .ranker {
    margin: 0.75rem 0 1.25rem;
  }
  .head {
    display: flex;
    justify-content: space-between;
    margin: 0;
    font-size: 0.8rem;
    color: var(--muted);
    max-width: none;
  }
  .bars {
    width: 100%;
    touch-action: pan-y;
  }
  svg {
    display: block;
    font-family: var(--sans);
    font-variant-numeric: tabular-nums lining-nums;
    cursor: ew-resize;
    user-select: none;
  }
  svg:focus-visible {
    outline: 3px solid var(--focus);
    outline-offset: 3px;
  }
  .bar {
    fill: color-mix(in srgb, var(--ink) 20%, var(--paper));
  }
  .bar.on {
    fill: var(--ink);
  }
  .rate {
    stroke: var(--compare);
    stroke-width: 1;
  }
  text {
    paint-order: stroke;
    stroke: var(--paper);
    stroke-width: 4px;
    stroke-linejoin: round;
  }
  .year {
    font-size: 14px;
    font-weight: 700;
    fill: var(--ink);
  }
  .stops :global(.segmented-field) {
    margin: 0;
  }
  .stops :global(.seg-option) {
    padding: 0 2px;
  }
  .direct {
    display: inline-flex;
    align-items: center;
    gap: 10px;
    margin-top: 0.5rem;
  }
  .direct select {
    min-height: 44px;
    padding: 0 10px;
    font: inherit;
    color: var(--ink);
    background: linear-gradient(var(--stone-top), var(--stone));
    box-shadow: var(--lift-stone);
    cursor: pointer;
    border: 1px solid var(--line);
    border-radius: 12px;
  }
  .note {
    margin: 0.5rem 0 0;
  }
</style>
