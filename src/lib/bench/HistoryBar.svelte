<!--
  A slider along history: one small bar per start year, as tall as that start year's leanest year.
  Drag, tap or use the arrow keys to choose the start year drawn above it.
-->
<script lang="ts">
  import type { PathLine } from '../worker/protocol';
  import { money } from '../format';
  import { nearestIndex, plural, stepIndex } from '../charts/scale';
  import { outcome } from './stage';

  interface Props {
    lines: readonly PathLine[];
    floor: number;
    /** Base and bonus: green bars. Any other strategy: the plain colour of the chart above. */
    split: boolean;
    /** This year's figure: a bar of full height never went below it. */
    reference: number;
    year: number;
    onpick: (year: number) => void;
  }
  let { lines, floor, split, reference, year, onpick }: Props = $props();

  const H = 78;
  const TOP = 24;
  const BASE = 62;
  let w = $state(0);
  let el: HTMLElement | undefined = $state();
  let dragging = false;

  const slot = $derived(lines.length ? w / lines.length : 0);
  const xs = $derived(lines.map((_, i) => slot * (i + 0.5)));
  const index = $derived(Math.max(0, lines.findIndex((l) => l.startYear === year)));
  const now = $derived(lines[index]);
  const tall = (l: PathLine) => Math.max(3, (BASE - TOP) * Math.min(1, reference > 0 ? l.lowestSpend / reference : 1));
  const decades = $derived(lines.flatMap((l, i) => (l.startYear % (w < 560 ? 40 : 20) === 0 ? [{ year: l.startYear, x: xs[i] }] : [])));
  const firstPartial = $derived(lines.findIndex((l) => l.partial));
  const tagX = $derived(Math.min(w - 22, Math.max(22, xs[index] ?? 0)));

  const valueText = $derived.by(() => {
    if (!now) return '';
    const o = outcome(now, floor);
    const how = o === 'fail' ? `, could not pay ${floor > 0 ? 'the floor' : 'in full'} in ${plural(now.failed.length, 'year')}` : o === 'floor' ? `, at the floor in ${plural(now.floorYears, 'year')}` : '';
    return `${now.startYear}: lowest year ${money(now.lowestSpend, 100)}${how}${now.partial ? ', data end early' : ''}`;
  });

  function at(e: PointerEvent): void {
    const r = el?.getBoundingClientRect();
    if (!r || !lines.length) return;
    onpick(lines[nearestIndex(xs, e.clientX - r.left)].startYear);
  }
  function key(e: KeyboardEvent): void {
    const next = stepIndex(e.key, index, lines.length, 10);
    if (next === null) return;
    e.preventDefault();
    onpick(lines[next].startYear);
  }
</script>

<div
  class="history"
  role="slider"
  tabindex="0"
  aria-label="Start year"
  aria-valuemin={lines[0]?.startYear}
  aria-valuemax={lines[lines.length - 1]?.startYear}
  aria-valuenow={year}
  aria-valuetext={valueText}
  bind:this={el}
  bind:clientWidth={w}
  onkeydown={key}
  onpointerdown={(e) => {
    dragging = true;
    el?.setPointerCapture(e.pointerId);
    at(e);
  }}
  onpointermove={(e) => dragging && at(e)}
  onpointerup={() => (dragging = false)}
  onpointercancel={() => (dragging = false)}
>
  {#if w > 0 && lines.length}
    <svg width={w} height={H} viewBox={`0 0 ${w} ${H}`} aria-hidden="true">
      {#if firstPartial > 0}
        <rect class="partial" x={slot * firstPartial} y={TOP} width={w - slot * firstPartial} height={BASE - TOP} />
      {/if}
      {#each lines as l, i (l.startYear)}
        {const o = $derived(outcome(l, floor))}
        {#if o === 'fail'}<rect class="fail-wash" x={slot * i} y={TOP} width={slot} height={BASE - TOP} />{/if}
        <rect class={['h', o, { plain: !split,  faint: l.partial }]} x={slot * i} y={BASE - tall(l)} width={Math.max(1, slot - (slot > 3 ? 1 : 0.5))} height={tall(l)} />
      {/each}
      <line class="axis" x1="0" x2={w} y1={BASE + 0.5} y2={BASE + 0.5} />
      {#each decades as d (d.year)}
        <text class="decade" x={Math.min(w - 14, Math.max(14, d.x))} y={H - 2} text-anchor="middle">{d.year}</text>
      {/each}
      {#if now}
        <line class="thumb" x1={xs[index]} x2={xs[index]} y1={18} y2={BASE} />
        <rect class="tag" x={tagX - 22} y="0" width="44" height="20" rx="3" />
        <text class="tag-text" x={tagX} y="14.5" text-anchor="middle">{now.startYear}</text>
      {/if}
    </svg>
  {/if}
</div>

<style>
  .history {
    min-height: 78px;
    cursor: ew-resize;
    touch-action: pan-y;
    user-select: none;
    -webkit-user-select: none;
  }
  .history:focus-visible {
    outline: 3px solid var(--focus);
    outline-offset: 3px;
  }
  svg {
    display: block;
    font-variant-numeric: tabular-nums lining-nums;
  }
  .above {
    fill: var(--base);
  }
  .above.plain {
    fill: var(--compare);
  }
  .floor {
    fill: var(--line);
  }
  .fail {
    fill: var(--bad);
  }
  .fail-wash {
    fill: color-mix(in srgb, var(--bad) 30%, transparent);
  }
  .faint {
    opacity: 0.45;
  }
  .partial {
    fill: var(--wash);
  }
  .axis {
    stroke: var(--line);
  }
  .decade {
    font-size: 11px;
    fill: var(--muted);
  }
  .thumb {
    stroke: var(--ink);
    stroke-width: 2;
  }
  .tag {
    fill: var(--ink);
  }
  .tag-text {
    font-size: 12.5px;
    font-weight: 700;
    fill: var(--paper);
  }
</style>
