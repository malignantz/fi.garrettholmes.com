<!--
  Yearly spending of one past start year, base under bonus, on a money axis shared by every start
  year. Bars glide to their new height when the plan or the start year changes. A bar taller than
  the axis is cut off with a notch; its amount is in the readout. Pointer or arrow keys move `index`.
-->
<script lang="ts">
  import type { PathLine } from '../worker/protocol';
  import { moneyCompact } from '../format';
  import { linear, ticksFor, wholeTicks, zeroTicks } from '../charts/scale';
  import { scrub } from '../charts/scrub';

  interface Props {
    line: PathLine;
    /** Years in the full plan: the age axis stays put when the data end early. */
    horizon: number;
    startAge: number;
    floor: number;
    top: number;
    label: string;
    index: number | null;
    describedby: string;
  }
  let { line, horizon, startAge, floor, top, label, index = $bindable(null), describedby }: Props = $props();

  let w = $state(0);
  const height = $derived(w < 560 ? 220 : 270);
  const m = $derived({ t: 14, r: 2, b: 26, l: w < 560 ? 44 : 50 });
  const n = $derived(line.spend.length);
  const slot = $derived((w - m.l - m.r) / Math.max(1, horizon));
  const bw = $derived(Math.max(1, slot - (slot > 7 ? 2 : 1)));
  const y = $derived(linear(0, top, height - m.b, m.t));
  const cx = $derived(Array.from({ length: horizon }, (_, i) => m.l + slot * (i + 0.5)));
  const ticksY = $derived(zeroTicks(top, 4).filter((t) => t <= top));
  const ticksX = $derived(wholeTicks(startAge, startAge + horizon - 1, Math.min(8, ticksFor(w - m.l - m.r, 44))));
  const failed = $derived(new Set(line.failed));
  const sel = $derived(index !== null && index < n ? index : null);
</script>

<div class="chart" bind:clientWidth={w} style:min-height={`${height}px`}>
  {#if w > 0}
    <!-- svelte-ignore a11y_no_noninteractive_tabindex (focusable so the arrow keys can move the readout) -->
    <svg
      role="img"
      aria-label={label}
      aria-describedby={describedby}
      tabindex="0"
      width={w}
      {height}
      viewBox={`0 0 ${w} ${height}`}
      onpointerleave={(e) => e.pointerType === 'mouse' && (index = null)}
      {@attach scrub(() => ({ xs: cx.slice(0, n), width: w, index: sel, set: (i) => (index = i) }))}
    >
      <rect class="hit" width={w} {height} />
      <g class="grid">
        {#each ticksY as t (t)}
          <line x1={m.l} x2={w - m.r} y1={y(t)} y2={y(t)} class={{ zero: t === 0 }} />
          <text x={m.l - 6} y={y(t)} dy="0.32em" text-anchor="end">{moneyCompact(t)}</text>
        {/each}
        {#each ticksX as t (t)}
          <text x={cx[t - startAge]} y={height - 6} text-anchor="middle">{t}</text>
        {/each}
      </g>
      <g class={{ dimmed: sel !== null }}>
        {#each { length: horizon } as _, i (i)}
          {@const paid = i < n ? Math.max(0, line.spend[i]) : 0}
          {@const shown = Math.min(paid, top)}
          {@const low = Math.min(line.base[i] ?? 0, shown)}
          <g class={{ on: sel === i }}>
            <rect class={['bar', failed.has(i) ? 'b-bad' : 'b-base']} x={cx[i] - bw / 2} width={bw} y={y(low)} height={y(0) - y(low)} style:y={`${y(low)}px`} style:height={`${y(0) - y(low)}px`} />
            <rect class="bar b-bonus" x={cx[i] - bw / 2} width={bw} y={y(shown)} height={y(low) - y(shown)} style:y={`${y(shown)}px`} style:height={`${y(low) - y(shown)}px`} />
            {#if paid > top}<path class="cut" d={`M${cx[i] - slot / 2},${m.t + 9}L${cx[i] + slot / 2},${m.t + 4}`} />{/if}
            {#if failed.has(i)}<text class="mark-bad" x={cx[i]} y={y(shown) - 3} text-anchor="middle">×</text>{/if}
          </g>
        {/each}
      </g>
      {#if n < horizon}
        <text class="ended" x={w - m.r - 4} y={m.t + 12} text-anchor="end">No data after {line.startYear + n - 1}</text>
      {/if}
      {#if floor > 0}
        <line class="floor" x1={m.l} x2={w - m.r} y1={y(floor)} y2={y(floor)} />
        <text class="floor-label" x={m.l + 4} y={y(floor) - 5}>Floor {moneyCompact(floor)}</text>
      {/if}
      {#if sel !== null}<rect class="sel" x={cx[sel] - slot / 2} y={m.t - 4} width={slot} height={height - m.b - m.t + 4} />{/if}
    </svg>
  {/if}
</div>

<style>
  .chart {
    touch-action: pan-y;
  }
  svg {
    display: block;
    font-variant-numeric: tabular-nums lining-nums;
    cursor: crosshair;
  }
  svg:focus-visible {
    outline: 3px solid var(--focus);
    outline-offset: 2px;
  }
  .hit {
    fill: transparent;
  }
  .bar {
    transition:
      y 0.16s ease-out,
      height 0.16s ease-out;
  }
  .b-base {
    fill: var(--base);
  }
  .b-bonus {
    fill: var(--bonus);
  }
  .b-bad {
    fill: var(--bad);
  }
  .dimmed > g:not(.on) {
    opacity: 0.55;
  }
  .cut {
    stroke: var(--paper);
    stroke-width: 3;
  }
  .grid line {
    stroke: var(--rule);
  }
  .grid line.zero {
    stroke: var(--line);
  }
  .grid text,
  .ended {
    font-size: 12px;
    fill: var(--muted);
  }
  .mark-bad {
    fill: var(--bad);
    font-size: 13px;
    font-weight: 700;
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
  .sel {
    fill: none;
    stroke: var(--ink);
  }
</style>
