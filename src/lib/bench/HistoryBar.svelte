<!--
  The start years as a slider: one bar each, as tall as the market was good to a retiree who started
  then (`levelRate`), in the order they came or from worst to best. Drag, tap or use the arrow keys.
  The worst and the best are named above their bars, and the names are buttons.
-->
<script lang="ts">
  import type { PathLine } from '../worker/protocol';
  import { money } from '../format';
  import { nearestIndex, plural, stepIndex } from '../charts/scale';
  import { inOrder, marketRank, outcome, placePair, type StartOrder } from './stage';

  interface Props {
    lines: readonly PathLine[];
    order: StartOrder;
    floor: number;
    /** Base and bonus: green bars. Any other strategy: the plain colour of the chart above. */
    split: boolean;
    year: number;
    onpick: (year: number) => void;
  }
  let { lines, order, floor, split, year, onpick }: Props = $props();

  const H = 134;
  const TOP = 8;
  const BASE = 100;
  const LABEL = 92;
  const PARTIAL = 6;
  let w = $state(0);
  let el: HTMLElement | undefined = $state();
  let dragging = false;

  const shown = $derived(inOrder(lines, order));
  const ranked = $derived(inOrder(lines, 'market'));
  const slot = $derived(shown.length ? w / shown.length : 0);
  const xs = $derived(shown.map((_, i) => slot * (i + 0.5)));
  const index = $derived(Math.max(0, shown.findIndex((l) => l.startYear === year)));
  const now = $derived(shown[index]);
  const highest = $derived(ranked[ranked.length - 1]?.levelRate ?? 0);
  const tall = (l: PathLine) => (l.partial || highest <= 0 ? PARTIAL : Math.max(3, ((BASE - TOP) * l.levelRate) / highest));
  const firstPartial = $derived(shown.findIndex((l) => l.partial));
  const tagX = $derived(Math.min(w - 26, Math.max(26, xs[index] ?? 0)));

  const ends = $derived.by(() => {
    if (ranked.length < 2 || w <= 0) return [];
    const pair = [
      { word: 'Worst', line: ranked[0] },
      { word: 'Best', line: ranked[ranked.length - 1] },
    ].map((e) => ({ ...e, x: xs[shown.findIndex((l) => l.startYear === e.line.startYear)] }));
    const at = placePair(pair[0].x, pair[1].x, LABEL, w);
    return pair.map((e, i) => ({ ...e, at: at[i] }));
  });

  /** Years along the bottom, or places in the ranking; any that the tag would cover are left out. */
  const ticks = $derived.by(() => {
    const all =
      order === 'time'
        ? shown.flatMap((l, i) => (l.startYear % (w < 560 ? 40 : 20) === 0 ? [{ text: String(l.startYear), x: xs[i] }] : []))
        : [25, 50, 75].map((q) => ({ text: q === 50 ? 'Middle' : `${q}th percentile`, x: xs[Math.round((q / 100) * (shown.length - 1))] ?? 0 }));
    return all.filter((t) => Math.abs(t.x - tagX) > 32 + t.text.length * 3.2);
  });

  const valueText = $derived.by(() => {
    if (!now) return '';
    const o = outcome(now, floor);
    const how = o === 'fail' ? `, could not pay ${floor > 0 ? 'the base' : 'in full'} in ${plural(now.failed.length, 'year')}` : o === 'floor' ? `, at the base in ${plural(now.floorYears, 'year')}` : '';
    const place = now.partial ? 'data end early' : marketRank(ranked.indexOf(now), ranked.length);
    return `${now.startYear}: ${place}, lowest year ${money(now.lowestSpend, 100)}${how}`;
  });

  function at(e: PointerEvent): void {
    const r = el?.getBoundingClientRect();
    if (!r || !shown.length) return;
    onpick(shown[nearestIndex(xs, e.clientX - r.left)].startYear);
  }
  function key(e: KeyboardEvent): void {
    const next = stepIndex(e.key, index, shown.length, 10);
    if (next === null) return;
    e.preventDefault();
    onpick(shown[next].startYear);
  }
  /** A cut across each bar of a start year that failed. */
  const cuts = $derived(shown.map((l, i) => (outcome(l, floor) === 'fail' ? `M${slot * i} ${BASE - Math.min(tall(l) / 2, 9)}h${slot}` : '')).join(''));
</script>

<div class="ends">
  {#each ends as e (e.word)}
    <button type="button" class="end" style:left={`${e.at - LABEL / 2}px`} style:width={`${LABEL}px`} aria-pressed={year === e.line.startYear} onclick={() => onpick(e.line.startYear)}>
      {e.word} <span class="end-year">{e.line.startYear}</span>
    </button>
  {/each}
</div>
<div
  class="history"
  role="slider"
  tabindex="0"
  aria-label={order === 'time' ? 'Start year' : 'Start year, from the worst market to the best'}
  aria-valuemin={order === 'time' ? shown[0]?.startYear : 1}
  aria-valuemax={order === 'time' ? shown[shown.length - 1]?.startYear : shown.length}
  aria-valuenow={order === 'time' ? year : index + 1}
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
        {const px = $derived(slot * firstPartial)}
        <rect class="partial" x={px} y={TOP} width={w - px} height={BASE - TOP} />
        {#if w - px > 84}<text class="tick" x={(px + w) / 2} y={(TOP + BASE) / 2 + 4} text-anchor="middle">Data end early</text>{/if}
      {/if}
      {#each shown as l, i (l.startYear)}
        {const h = $derived(tall(l))}
        <rect class={['h', outcome(l, floor), { plain: !split, faint: l.partial }]} x={slot * i} y={BASE - h} width={Math.max(1, slot - (slot > 3 ? 1 : 0.5))} height={h} />
      {/each}
      <path class="cut" d={cuts} />
      {#each ends as e (e.word)}
        <path class="lead" d={`M${Math.abs(e.at - e.x) < LABEL / 2 ? e.x : e.at} 0V3H${e.x}V${Math.max(3, BASE - tall(e.line) - 1)}`} />
      {/each}
      <rect class="groove" x="0.5" y={BASE + 4.5} width={Math.max(0, w - 1)} height="25" rx="8" />
      {#each ticks as t (t.text)}
        <text class="tick" x={Math.min(w - 14, Math.max(14, t.x))} y={BASE + 21} text-anchor="middle">{t.text}</text>
      {/each}
      {#if now}
        <line class="thumb" x1={xs[index]} x2={xs[index]} y1={BASE - tall(now)} y2={BASE + 4} />
        <rect class="tag-shade" x={tagX - 26} y={BASE + 4} width="52" height="29" rx="9" />
        <rect class="tag" x={tagX - 26} y={BASE + 2} width="52" height="29" rx="8" />
        <path class="tag-light" d={`M${tagX - 19} ${BASE + 3}H${tagX + 19}`} />
        <text class="tag-text" x={tagX} y={BASE + 21.5} text-anchor="middle">{now.startYear}</text>
      {/if}
    </svg>
  {/if}
</div>

<style>
  .ends {
    position: relative;
    height: 44px;
  }
  .end {
    position: absolute;
    bottom: 0;
    height: 44px;
    padding: 0 0 3px;
    display: flex;
    align-items: flex-end;
    justify-content: center;
    gap: 0.3em;
    border: 0;
    background: none;
    color: var(--ink);
    font: inherit;
    font-size: 0.85rem;
    white-space: nowrap;
    cursor: pointer;
  }
  .end:hover {
    color: var(--accent);
  }
  .end-year {
    font-weight: 700;
    text-decoration: underline;
    text-underline-offset: 3px;
  }
  .end[aria-pressed='true'] {
    color: var(--accent);
    font-weight: 700;
  }
  .end[aria-pressed='true'] .end-year {
    text-decoration: none;
  }
  .lead {
    fill: none;
    stroke: var(--muted);
  }
  .history {
    min-height: 134px;
    cursor: grab;
    touch-action: pan-y;
    user-select: none;
    -webkit-user-select: none;
  }
  .history:active {
    cursor: grabbing;
  }
  .history:focus-visible {
    border-radius: 8px;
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
  .faint {
    opacity: 0.45;
  }
  .partial {
    fill: var(--wash);
  }
  /* A start year that failed is also cut through, so colour is not the only sign of it. */
  .cut {
    stroke: var(--paper);
    stroke-width: 2;
  }
  .groove {
    fill: var(--surface);
    stroke: var(--line);
  }
  .tick {
    font-size: 11px;
    fill: var(--muted);
  }
  .thumb {
    stroke: var(--accent);
    stroke-width: 3;
  }
  .tag {
    fill: var(--accent);
  }
  .history:hover .tag {
    fill: var(--accent-deep);
  }
  .tag-shade {
    fill: var(--ink);
    opacity: 0.3;
  }
  .tag-light {
    stroke: #fff;
    stroke-opacity: 0.45;
  }
  .tag-text {
    font-size: 14px;
    font-weight: 700;
    fill: var(--on-accent);
  }
</style>
