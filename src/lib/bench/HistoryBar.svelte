<!--
  The start years as a slider: one bar each, as tall as the market was good to a retiree who started
  then (`levelRate`), in the order they came or from worst to best. Drag, tap or use the arrow keys.
  The worst and the best are named above their bars, and the names are buttons. The bars stand on an
  engraved scale with a line for every start year, and the one chosen is read through the glass
  cursor of a slide rule: a hairline over the bar, and a grip under it with the year.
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

  const H = 136;
  const TOP = 12;
  const BASE = 98;
  const LABEL = 92;
  const PARTIAL = 6;
  let w = $state(0);
  let el: HTMLElement | undefined = $state();
  let dragging = $state(false);

  const shown = $derived(inOrder(lines, order));
  const ranked = $derived(inOrder(lines, 'market'));
  const slot = $derived(shown.length ? w / shown.length : 0);
  const xs = $derived(shown.map((_, i) => slot * (i + 0.5)));
  const index = $derived(Math.max(0, shown.findIndex((l) => l.startYear === year)));
  const now = $derived(shown[index]);
  const highest = $derived(ranked[ranked.length - 1]?.levelRate ?? 0);
  const tall = (l: PathLine) => (l.partial || highest <= 0 ? PARTIAL : Math.max(3, ((BASE - TOP) * l.levelRate) / highest));
  const firstPartial = $derived(shown.findIndex((l) => l.partial));
  const tagX = $derived(Math.min(w - 25, Math.max(25, xs[index] ?? 0)));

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
    return all.filter((t) => Math.abs(t.x - tagX) > 30 + t.text.length * 3.2);
  });

  /** One line for each start year, longer at each decade, or at each tenth place in the ranking. */
  const scale = $derived(shown.map((l, i) => `M${xs[i].toFixed(1)} ${BASE + 2}v${(order === 'time' ? l.startYear : i) % 10 === 0 ? 8 : 4}`).join(''));
  const glass = $derived(Math.max(20, slot + 10));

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
</script>

<div class="tuner">
<div class="ends">
  {#each ends as e (e.word)}
    <button type="button" class="end" style:left={`${e.at - LABEL / 2}px`} style:width={`${LABEL}px`} aria-pressed={year === e.line.startYear} onclick={() => onpick(e.line.startYear)}>
      <span class="flag">{e.word} <strong>{e.line.startYear}</strong></span>
    </button>
  {/each}
</div>
<div
  class={['history', 'window', { dragging }]}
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
      {#each ends as e (e.word)}
        <path class="lead" d={`M${Math.abs(e.at - e.x) < LABEL / 2 ? e.x : e.at} 0V3H${e.x}V${Math.max(3, BASE - tall(e.line) - 1)}`} />
      {/each}
      <path class="scale" d={scale} />
      {#each ticks as t (t.text)}
        <text class="tick" x={Math.min(w - 14, Math.max(14, t.x))} y={BASE + 24} text-anchor="middle">{t.text}</text>
      {/each}
      {#if now}
        <g class="cursor" style:transform={`translateX(${xs[index]}px)`}>
          <rect class="glass" x={-glass / 2} y="2" width={glass} height={BASE + 8} rx="3" />
          <line class="hair" x1="0" x2="0" y1="2" y2={BASE + 10} />
        </g>
        <g class="cursor" style:transform={`translateX(${tagX}px)`}>
          <rect class="grip-side" x="-25" y={BASE + 11} width="50" height="25" rx="5" />
          <rect class="grip" x="-25" y={BASE + 8} width="50" height="25" rx="5" />
          <path class="grip-top" d={`M-20.5 ${BASE + 9}h41`} />
          <text class="tag-text" y={BASE + 25.5} text-anchor="middle">{now.startYear}</text>
        </g>
      {/if}
    </svg>
  {/if}
</div>
</div>

<style>
  /* Both rows share one width, so a name stands over its bar. */
  .tuner {
    padding: 0 0 2px;
  }
  .ends {
    position: relative;
    height: 44px;
  }
  .end {
    position: absolute;
    bottom: 0;
    height: 44px;
    padding: 0 0 4px;
    display: flex;
    align-items: flex-end;
    justify-content: center;
    border: 0;
    background: none;
    color: var(--ink);
    font: inherit;
    font-size: 0.85rem;
    white-space: nowrap;
    cursor: pointer;
  }
  .flag {
    padding: 2px 8px 3px;
    border-radius: 4px;
    background: linear-gradient(var(--cap-hi), var(--cap));
    box-shadow: var(--raised-low);
  }
  .flag strong {
    font-weight: 600;
  }
  .end:hover .flag {
    background: var(--cap-hover);
  }
  .end:active .flag,
  .end[aria-pressed='true'] .flag {
    background: var(--on);
    color: var(--on-ink);
    box-shadow: var(--down);
    transform: translateY(1px);
  }
  .lead {
    fill: none;
    stroke: var(--muted);
  }
  .history {
    min-height: 136px;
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
  .faint {
    opacity: 0.45;
  }
  .partial {
    fill: var(--wash);
  }
  .scale {
    fill: none;
    stroke: var(--muted);
    stroke-width: 1;
  }
  .tick {
    font-size: 12px;
    font-weight: 500;
    fill: var(--muted);
  }
  .cursor {
    transition: transform 0.14s ease-out;
  }
  .dragging .cursor {
    transition: none;
  }
  .glass {
    fill: var(--glass);
    stroke: var(--ink);
    stroke-width: 1.25;
  }
  .hair {
    stroke: var(--ink);
    stroke-width: 1.5;
  }
  .grip-side {
    fill: var(--on-side);
  }
  .grip {
    fill: var(--on);
  }
  .grip-top {
    stroke: var(--on-ink);
    opacity: 0.45;
  }
  .tag-text {
    font-size: 14.5px;
    font-weight: 600;
    fill: var(--on-ink);
  }
  .history:hover .grip {
    fill: color-mix(in srgb, var(--on) 86%, var(--on-ink));
  }
  .dragging .grip,
  .dragging .grip-top,
  .dragging .tag-text {
    transform: translateY(2px);
  }
</style>
