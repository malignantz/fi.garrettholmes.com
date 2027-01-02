<!--
  One strategy from every start year: for each, a bar from its lowest year up to its average year
  (with a dot at the average), on a money axis from zero. A start year that fell short is crimson with
  a cross under the axis. The pointer and arrow keys move the readout; a click or Enter picks the year.
-->
<script lang="ts">
  import { moneyCompact } from '../../format';
  import { linear, maxOf, ticksFor, zeroTicks } from '../../charts/scale';
  import { scrub } from '../../charts/scrub';
  import type { Outcome } from './compareYears';

  interface Props {
    /** In drawing order, left to right. */
    points: { year: number; o: Outcome }[];
    combined: boolean;
    /** Drawn when the strategy has a floor; 0 otherwise. */
    floor: number;
    /** Label the axis with years (calendar order) or with the two ends of the ranking. */
    calendar: boolean;
    picked: number | null;
    index?: number | null;
    label: string;
    describedby?: string;
    onpick: (year: number) => void;
  }
  let { points, combined, floor, calendar, picked, index = $bindable(null), label, describedby, onpick }: Props = $props();

  let w = $state(0);
  const height = 300;
  const m = { t: 14, r: 8, b: 44, l: 50 };
  const n = $derived(points.length);
  const ticks = $derived(zeroTicks(maxOf(points.map((p) => p.o.average), floor) * 1.04, 4));
  const y = $derived(linear(0, ticks[ticks.length - 1] || 1, height - m.b, m.t));
  const slotW = $derived(n > 0 ? Math.max(0, w - m.l - m.r) / n : 0);
  const xs = $derived(points.map((_, i) => m.l + (i + 0.5) * slotW));
  const barW = $derived(Math.max(1.5, Math.min(8, slotW - 2)));
  const sel = $derived(index !== null && index >= 0 && index < n ? index : null);
  const step = $derived(ticksFor(w - m.l - m.r, 48) >= 8 ? 10 : 20);
  const marked = $derived(sel ?? points.findIndex((p) => p.year === picked));

  const pick = () => {
    if (sel !== null) onpick(points[sel].year);
  };
  function key(e: KeyboardEvent): void {
    if (e.key !== 'Enter' && e.key !== ' ') return;
    e.preventDefault();
    pick();
  }
</script>

<div class="years" bind:clientWidth={w} style:min-height={`${height}px`}>
  {#if w > 0 && n > 0}
    <!-- svelte-ignore a11y_no_noninteractive_tabindex, a11y_no_noninteractive_element_interactions (focusable so the arrow keys can move the readout) -->
    <svg
      role="img"
      aria-label={label}
      aria-describedby={describedby}
      tabindex="0"
      width={w}
      {height}
      viewBox={`0 0 ${w} ${height}`}
      onclick={pick}
      onkeydown={key}
      {@attach scrub(() => ({ xs, width: w, index: sel, set: (i) => (index = i), page: 10 }))}
    >
      <g class="grid" aria-hidden="true">
        {#each ticks as t (t)}
          <line x1={m.l} x2={w - m.r} y1={y(t)} y2={y(t)} class={{ zero: t === 0 }} />
          <text x={m.l - 6} y={y(t)} dy="0.32em" text-anchor="end">{moneyCompact(t)}</text>
        {/each}
        {#if calendar}
          {#each points as p, i (p.year)}
            {#if p.year % step === 0}<text x={xs[i]} y={height - 8} text-anchor="middle">{p.year}</text>{/if}
          {/each}
        {:else}
          <text x={m.l} y={height - 8}>Hardest market</text>
          <text x={w - m.r} y={height - 8} text-anchor="end">Kindest market</text>
        {/if}
      </g>
      {#if marked >= 0}
        <rect class="hl" x={xs[marked] - slotW / 2 - 1} width={slotW + 2} y={m.t} height={height - m.b - m.t + 20} />
      {/if}
      {#each points as p, i (p.year)}
        <g class={p.o.shortAge !== null ? 'bad' : combined ? 'own' : 'rule'}>
          <rect class="bar" x={xs[i] - barW / 2} width={barW} y={y(p.o.average)} height={Math.max(1, y(p.o.lowest) - y(p.o.average))} />
          <circle class="avg" cx={xs[i]} cy={y(p.o.average)} r={Math.max(1.75, Math.min(4, barW / 2 + 0.75))} />
          {#if p.o.shortAge !== null}
            <path class="x" d={`M${xs[i] - 2.5},${y(0) + 7.5}l5,5m0,-5l-5,5`} />
          {/if}
        </g>
      {/each}
      {#if floor > 0}
        <line class="floor" x1={m.l} x2={w - m.r} y1={y(floor)} y2={y(floor)} />
      {/if}
    </svg>
  {/if}
</div>

<style>
  .years {
    width: 100%;
    margin-top: 0.5rem;
    touch-action: pan-y;
  }
  svg {
    display: block;
    font-family: var(--sans);
    font-variant-numeric: tabular-nums lining-nums;
    cursor: pointer;
  }
  svg:focus-visible {
    outline: 3px solid var(--focus);
    outline-offset: 4px;
  }
  .grid line {
    stroke: var(--rule);
  }
  .grid line.zero {
    stroke: var(--line);
  }
  .grid text {
    font-size: 12px;
    fill: var(--muted);
  }
  .hl {
    fill: color-mix(in srgb, var(--ink) 12%, transparent);
  }
  .bar {
    opacity: 0.45;
  }
  .own .bar,
  .own .avg {
    fill: var(--ink);
  }
  .rule .bar,
  .rule .avg {
    fill: var(--compare);
  }
  .bad .bar,
  .bad .avg {
    fill: var(--bad);
  }
  .x {
    stroke: var(--bad);
    stroke-width: 1.5;
    fill: none;
  }
  .floor {
    stroke: var(--ink);
    stroke-width: 1.5;
    stroke-dasharray: 6 4;
  }
</style>
