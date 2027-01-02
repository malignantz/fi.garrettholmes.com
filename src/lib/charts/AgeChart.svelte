<!--
  Money by age: an optional 10th–90th percentile band, lines (median ink, "returns equal the
  assumed rate" thin base blue, comparison rule campion, rules in the background thin and faint), and the floor as a
  dashed ink line labelled on the chart. The y-axis starts at zero. Pointer, touch and the arrow
  keys move `index`; the parent shows the readout as plain text outside the SVG.
-->
<script lang="ts">
  import { moneyCompact } from '../format';
  import { bandPath, fin, linear, linePath, maxOf, ticksFor, wholeTicks, zeroTicks } from './scale';
  import { scrub } from './scrub';

  export interface ChartLine {
    values: readonly (number | null | undefined)[];
    kind: 'median' | 'fixed' | 'compare' | 'context';
    label: string;
  }
  /** A named moment, drawn as a faint upright line with its label at the top. */
  export interface ChartMark {
    /** Position in `xs`. */
    at: number;
    label: string;
  }
  export interface ChartBand {
    lo: readonly number[];
    hi: readonly number[];
  }

  interface Props {
    xs: readonly number[];
    band?: ChartBand | null;
    lines?: ChartLine[];
    marks?: ChartMark[];
    floor?: number;
    floorLabel?: string;
    /** States the main result in words. */
    label: string;
    index?: number | null;
    height?: number;
    /** Id of the readout, for aria-describedby. */
    describedby?: string;
    yFormat?: (v: number) => string;
  }
  let {
    xs,
    band = null,
    lines = [],
    marks = [],
    floor = 0,
    floorLabel = 'Base',
    label,
    index = $bindable(null),
    height = 280,
    describedby,
    yFormat = moneyCompact,
  }: Props = $props();

  let w = $state(0);
  // Each mark's label has a row of its own above the plot, so neighbours never collide.
  const m = $derived({ t: 14 + marks.length * 16, r: 12, b: 28, l: 50 });
  const n = $derived(xs.length);
  const ticksY = $derived(zeroTicks(maxOf(band?.hi ?? [], ...lines.map((l) => l.values), floor) * 1.04, height < 200 ? 3 : 4));
  const yTop = $derived(ticksY[ticksY.length - 1] || 1);
  const x = $derived(linear(fin(xs[0]), fin(xs[n - 1], fin(xs[0]) + 1), m.l, Math.max(m.l + 1, w - m.r)));
  const y = $derived(linear(0, yTop, height - m.b, m.t));
  const px = $derived(xs.map((v) => x(v)));
  const ticksX = $derived(wholeTicks(fin(xs[0]), fin(xs[n - 1]), Math.min(8, ticksFor(w - m.l - m.r, 44))));
  const sel = $derived(index !== null && index >= 0 && index < n ? index : null);
  const floorY = $derived(y(floor));
  const lineStyle = { median: 'l-median', fixed: 'l-fixed', compare: 'l-compare', context: 'l-context' } as const;
</script>

<div class="age-chart" bind:clientWidth={w} style:min-height={`${height}px`}>
  {#if w > 0 && n > 0}
    <!-- svelte-ignore a11y_no_noninteractive_tabindex (focusable so the arrow keys can move the readout) -->
    <svg
      role="img"
      aria-label={label}
      aria-describedby={describedby}
      tabindex="0"
      width={w}
      {height}
      viewBox={`0 0 ${w} ${height}`}
      {@attach scrub(() => ({ xs: px, width: w, index: sel, set: (i) => (index = i) }))}
    >
      <g class="grid" aria-hidden="true">
        {#each ticksY as t (t)}
          <line x1={m.l} x2={w - m.r} y1={y(t)} y2={y(t)} class={{ zero: t === 0 }} />
          <text x={m.l - 6} y={y(t)} dy="0.32em" text-anchor="end">{yFormat(t)}</text>
        {/each}
        {#each ticksX as t (t)}
          <text x={x(t)} y={height - 8} text-anchor="middle">{t}</text>
        {/each}
      </g>
      {#each marks as k, i (i)}
        <g class="mark" aria-hidden="true">
          <line x1={px[k.at]} x2={px[k.at]} y1={4 + i * 16} y2={height - m.b} />
          <text x={px[k.at] + (px[k.at] > w / 2 ? -5 : 5)} y={13 + i * 16} text-anchor={px[k.at] > w / 2 ? 'end' : 'start'}>{k.label}</text>
        </g>
      {/each}
      {#if band}
        <path class="band" d={bandPath(px, band.lo.map((v) => y(v)), band.hi.map((v) => y(v)))} />
      {/if}
      {#each lines as l, i (i)}
        <path class={['line', lineStyle[l.kind]]} d={linePath(px, l.values.map((v) => (typeof v === 'number' ? y(v) : null)))} />
      {/each}
      {#if floor > 0}
        <line class="floor" x1={m.l} x2={w - m.r} y1={floorY} y2={floorY} />
        <text class="floor-label" x={w - m.r - 2} y={floorY + 15 < height - m.b - 2 ? floorY + 15 : floorY - 5} text-anchor="end">{floorLabel} {yFormat(floor)}</text>
      {/if}
      {#if sel !== null}
        <g class="cross" aria-hidden="true">
          <line x1={px[sel]} x2={px[sel]} y1={m.t} y2={height - m.b} />
          {#if band}
            <circle class="dot-band" cx={px[sel]} cy={y(fin(band.lo[sel]))} r="3" />
            <circle class="dot-band" cx={px[sel]} cy={y(fin(band.hi[sel]))} r="3" />
          {/if}
          {#each lines as l, i (i)}
            {#if l.kind !== 'context' && typeof l.values[sel] === 'number' && Number.isFinite(l.values[sel])}
              <circle class={['dot', lineStyle[l.kind]]} cx={px[sel]} cy={y(l.values[sel] as number)} r="4" />
            {/if}
          {/each}
        </g>
      {/if}
    </svg>
  {/if}
</div>

<style>
  .age-chart {
    position: relative;
    width: 100%;
    margin: 0.5rem 0 0;
    touch-action: pan-y;
  }
  svg {
    display: block;
    overflow: visible;
    font-family: var(--sans);
    font-variant-numeric: tabular-nums lining-nums;
    cursor: crosshair;
  }
  svg:focus-visible {
    outline: 3px solid var(--focus);
    outline-offset: 4px;
  }
  .grid line {
    stroke: var(--rule);
    stroke-width: 1;
  }
  .grid line.zero {
    stroke: var(--line);
  }
  .grid text {
    font-size: 12px;
    fill: var(--muted);
  }
  .mark line {
    stroke: var(--line);
    stroke-width: 1;
    stroke-dasharray: 2 3;
  }
  .mark text {
    font-size: 12px;
    fill: var(--ink);
    paint-order: stroke;
    stroke: var(--paper);
    stroke-width: 4px;
    stroke-linejoin: round;
  }
  .band {
    fill: color-mix(in srgb, var(--crest) 36%, transparent);
  }
  .line {
    fill: none;
    stroke-linejoin: round;
    stroke-linecap: round;
  }
  .l-median {
    stroke: var(--ink);
    stroke-width: 2.25;
  }
  .l-fixed {
    stroke: var(--base);
    stroke-width: 1.5;
  }
  .l-compare {
    stroke: var(--compare);
    stroke-width: 2;
  }
  .l-context {
    stroke: var(--compare);
    stroke-width: 1;
    opacity: 0.5;
  }
  .floor {
    stroke: var(--ink);
    stroke-width: 1.5;
    stroke-dasharray: 6 4;
  }
  .floor-label {
    font-size: 12px;
    font-weight: 600;
    fill: var(--ink);
    paint-order: stroke;
    stroke: var(--paper);
    stroke-width: 4px;
    stroke-linejoin: round;
  }
  .cross line {
    stroke: var(--muted);
    stroke-width: 1;
  }
  .dot {
    stroke: var(--paper);
    stroke-width: 2;
  }
  .dot.l-median {
    fill: var(--ink);
  }
  .dot.l-fixed {
    fill: var(--base);
  }
  .dot.l-compare {
    fill: var(--compare);
  }
  .dot-band {
    fill: var(--paper);
    stroke: var(--muted);
    stroke-width: 1.5;
  }
</style>
