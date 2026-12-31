<!--
  One row per rule on a shared money axis from zero: a thin line from the lowest single year to
  the 90th percentile of all yearly spending, a thick bar for the 10th to 90th percentile, a dot
  for the median and a cross for the lowest year. The floor is a dashed ink line. Arrow keys
  (up/down) and the pointer pick a rule for the readout.
-->
<script lang="ts">
  import type { SpendSpread } from '../../worker/protocol';
  import { moneyCompact } from '../../format';
  import { fin, linear, maxOf, stepIndex, ticksFor, zeroTicks } from '../../charts/scale';

  export interface DotRow {
    key: string;
    name: string;
    spread: SpendSpread;
    first: number;
    combined: boolean;
  }
  interface Props {
    rows: DotRow[];
    floor: number;
    label: string;
    index?: number | null;
    describedby?: string;
  }
  let { rows, floor, label, index = $bindable(null), describedby }: Props = $props();

  let w = $state(0);
  const rowH = 52;
  const m = { t: 8, r: 16, b: 26, l: 10 };
  const height = $derived(m.t + rows.length * rowH + m.b);
  const ticks = $derived(zeroTicks(maxOf(rows.map((r) => r.spread.p90), rows.map((r) => r.first), floor) * 1.05, Math.min(5, ticksFor(w - m.l - m.r, 64))));
  const top = $derived(ticks[ticks.length - 1] || 1);
  const x = $derived(linear(0, top, m.l, Math.max(m.l + 1, w - m.r)));
  const yRow = (i: number) => m.t + i * rowH + 34;
  const sel = $derived(index !== null && index >= 0 && index < rows.length ? index : null);
  let svg: SVGSVGElement | undefined = $state();

  function move(e: PointerEvent): void {
    if (!svg) return;
    const rect = svg.getBoundingClientRect();
    const py = ((e.clientY - rect.top) * height) / Math.max(1, rect.height);
    const i = Math.floor((py - m.t) / rowH);
    if (i >= 0 && i < rows.length) index = i;
  }
  function key(e: KeyboardEvent): void {
    const k = e.key === 'ArrowDown' ? 'ArrowRight' : e.key === 'ArrowUp' ? 'ArrowLeft' : e.key;
    const next = stepIndex(k, sel, rows.length, 1);
    if (next === null) return;
    e.preventDefault();
    index = next;
  }
  const cross = (cx: number, cy: number, s = 4) => `M${cx - s},${cy - s}L${cx + s},${cy + s}M${cx - s},${cy + s}L${cx + s},${cy - s}`;
</script>

<div class="dots" bind:clientWidth={w} style:min-height={`${height}px`}>
  {#if w > 0}
    <!-- svelte-ignore a11y_no_noninteractive_tabindex, a11y_no_noninteractive_element_interactions (focusable so the arrow keys can move the readout) -->
    <svg
      bind:this={svg}
      role="img"
      aria-label={label}
      aria-describedby={describedby}
      tabindex="0"
      width={w}
      {height}
      viewBox={`0 0 ${w} ${height}`}
      onpointermove={move}
      onpointerdown={move}
      onkeydown={key}
    >
      <g class="grid" aria-hidden="true">
        {#each ticks as t (t)}
          <line x1={x(t)} x2={x(t)} y1={m.t} y2={height - m.b} class={{ zero: t === 0 }} />
          <text x={x(t)} y={height - 8} text-anchor={t === 0 ? 'start' : t === ticks[ticks.length - 1] ? 'end' : 'middle'}>{moneyCompact(t)}</text>
        {/each}
      </g>
      {#if floor > 0}
        <line class="floor" x1={x(floor)} x2={x(floor)} y1={m.t} y2={height - m.b} />
      {/if}
      {#each rows as r, i (r.key)}
        <g class={['row', r.combined ? 'r-combined' : 'r-compare', { on: sel === i, off: sel !== null && sel !== i }]}>
          {#if sel === i}<rect class="hl" x="0" y={m.t + i * rowH} width={w} height={rowH} />{/if}
          <text class="name" x={m.l} y={m.t + i * rowH + 15}>{r.name}</text>
          <line class="thin" x1={x(fin(r.spread.lowest))} x2={x(fin(r.spread.p90))} y1={yRow(i)} y2={yRow(i)} />
          <line class="thick" x1={x(fin(r.spread.p10))} x2={x(fin(r.spread.p90))} y1={yRow(i)} y2={yRow(i)} />
          <path class="low" d={cross(x(fin(r.spread.lowest)), yRow(i))} />
          <circle class="mid" cx={x(fin(r.spread.median))} cy={yRow(i)} r="5.5" />
        </g>
      {/each}
    </svg>
  {/if}
</div>

<style>
  .dots {
    width: 100%;
    margin-top: 0.5rem;
  }
  svg {
    display: block;
    overflow: visible;
    font-family: var(--sans);
    font-variant-numeric: tabular-nums lining-nums;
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
  .name {
    font-size: 13px;
    font-weight: 600;
    fill: var(--ink);
    paint-order: stroke;
    stroke: var(--paper);
    stroke-width: 4px;
    stroke-linejoin: round;
  }
  .hl {
    fill: var(--wash);
  }
  .thin {
    stroke-width: 1.5;
  }
  .thick {
    stroke-width: 8;
    stroke-linecap: butt;
    opacity: 0.45;
  }
  .low {
    stroke-width: 2;
    fill: none;
  }
  .mid {
    stroke: var(--paper);
    stroke-width: 2;
  }
  .r-combined .thin,
  .r-combined .thick,
  .r-combined .low {
    stroke: var(--ink);
  }
  .r-combined .mid {
    fill: var(--ink);
  }
  .r-compare .thin,
  .r-compare .thick,
  .r-compare .low {
    stroke: var(--compare);
  }
  .r-compare .mid {
    fill: var(--compare);
  }
  .off {
    opacity: 0.6;
  }
  .floor {
    stroke: var(--ink);
    stroke-width: 1.5;
    stroke-dasharray: 6 4;
  }
</style>
