<!--
  One bar per year of a replay: base (blue) under the bonus actually paid (orange), the floor as a
  dashed ink line, shock years marked with a filled triangle and recovery years with an open one,
  failed years in crimson with a cross. Pointer, touch and arrow keys move `index`.
-->
<script lang="ts">
  import type { YearRow } from '../../../engine/types';
  import { moneyCompact } from '../../format';
  import { fin, linear, maxOf, ticksFor, wholeTicks, zeroTicks } from '../../charts/scale';
  import { scrub } from '../../charts/scrub';

  interface Props {
    rows: YearRow[];
    floor: number;
    /** Base and bonus bars; any other strategy gets one plain bar a year. */
    split?: boolean;
    label: string;
    index?: number | null;
    describedby?: string;
    height?: number;
  }
  let { rows, floor, split = true, label, index = $bindable(null), describedby, height = 260 }: Props = $props();

  let w = $state(0);
  const m = { t: 18, r: 10, b: 28, l: 50 };
  const n = $derived(rows.length);
  const parts = $derived(
    rows.map((r) => {
      const paid = Math.max(0, fin(r.spendActual));
      const base = Math.min(Math.max(0, fin(r.base)), paid);
      return { base, bonus: Math.max(0, paid - base), paid, failed: r.failed, status: r.status };
    }),
  );
  const ticksY = $derived(zeroTicks(maxOf(parts.map((p) => p.paid), floor) * 1.05, 4));
  const yTop = $derived(ticksY[ticksY.length - 1] || 1);
  const y = $derived(linear(0, yTop, height - m.b, m.t));
  const slot = $derived(n > 0 ? (w - m.l - m.r) / n : 0);
  const bw = $derived(Math.max(1, slot - (slot > 6 ? 2 : 1)));
  const cx = $derived(rows.map((_, i) => m.l + slot * (i + 0.5)));
  const ages = $derived(rows.map((r) => r.age));
  const ageX = $derived(linear(fin(ages[0]), fin(ages[n - 1], fin(ages[0]) + 1), cx[0] ?? m.l, cx[n - 1] ?? w - m.r));
  const ticksX = $derived(n ? wholeTicks(ages[0], ages[n - 1], Math.min(8, ticksFor(w - m.l - m.r, 44))) : []);
  const sel = $derived(index !== null && index >= 0 && index < n ? index : null);
  const tri = (x: number, top: number) => `M${x - 3.5},${top - 8}L${x + 3.5},${top - 8}L${x},${top - 2}Z`;
</script>

<div class="bars" bind:clientWidth={w} style:min-height={`${height}px`}>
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
      {@attach scrub(() => ({ xs: cx, width: w, index: sel, set: (i) => (index = i) }))}
    >
      <g class="grid" aria-hidden="true">
        {#each ticksY as t (t)}
          <line x1={m.l} x2={w - m.r} y1={y(t)} y2={y(t)} class={{ zero: t === 0 }} />
          <text x={m.l - 6} y={y(t)} dy="0.32em" text-anchor="end">{moneyCompact(t)}</text>
        {/each}
        {#each ticksX as t (t)}
          <text x={ageX(t)} y={height - 8} text-anchor="middle">{t}</text>
        {/each}
      </g>
      <g class={{ dimmed: sel !== null }}>
        {#each parts as p, i (i)}
          <g class={{ on: sel === i }}>
            <rect class={p.failed ? 'b-bad' : split ? 'b-base' : 'b-plain'} x={cx[i] - bw / 2} y={y(split ? p.base : p.paid)} width={bw} height={Math.max(0, y(0) - y(split ? p.base : p.paid))} />
            {#if split && p.bonus > 0.5}
              <rect class="b-bonus" x={cx[i] - bw / 2} y={y(p.paid)} width={bw} height={Math.max(0, y(p.base) - y(p.paid) - (bw > 4 ? 1 : 0))} />
            {/if}
            {#if p.failed}
              <text class="mark-bad" x={cx[i]} y={y(p.paid) - 3} text-anchor="middle">×</text>
            {:else if p.status === 'shock'}
              <path class="mark-shock" d={tri(cx[i], y(p.paid))} />
            {:else if p.status === 'recovery'}
              <path class="mark-recovery" d={tri(cx[i], y(p.paid))} />
            {/if}
          </g>
        {/each}
      </g>
      {#if floor > 0}
        <line class="floor" x1={m.l} x2={w - m.r} y1={y(floor)} y2={y(floor)} />
        <text class="floor-label" x={m.l + 4} y={y(floor) - 5}>Base {moneyCompact(floor)}</text>
      {/if}
      {#if sel !== null}
        <rect class="sel" x={cx[sel] - slot / 2} y={m.t - 4} width={slot} height={height - m.b - m.t + 4} />
      {/if}
    </svg>
  {/if}
</div>

<style>
  .bars {
    width: 100%;
    margin-top: 0.5rem;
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
  }
  .grid line.zero {
    stroke: var(--line);
  }
  .grid text {
    font-size: 12px;
    fill: var(--muted);
  }
  .b-plain {
    fill: var(--compare);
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
  .mark-shock {
    fill: var(--ink);
  }
  .mark-recovery {
    fill: var(--paper);
    stroke: var(--ink);
    stroke-width: 1.25;
  }
  .mark-bad {
    fill: var(--bad);
    font-size: 13px;
    font-weight: 600;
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
    stroke-width: 1;
  }
</style>
