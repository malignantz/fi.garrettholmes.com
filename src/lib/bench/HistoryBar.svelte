<!--
  The start years as a rack of test tiles: one plan, fired once in every past. One tile each, as tall as the market was good to a retiree who started
  then (`levelRate`), in the order they came or from worst to best. Drag, tap or use the arrow keys.
  The worst and the best are named above their tiles, and the names are buttons.
  A tile's glazed height is the data. The one picked is drawn forward and lifts its neighbours a
  little; what shows under a lifted tile is its bare foot, so the lift never adds to the height.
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
    /** Base and bonus: the base colour. Any other strategy: the plain colour of the chart above. */
    split: boolean;
    year: number;
    onpick: (year: number) => void;
  }
  let { lines, order, floor, split, year, onpick }: Props = $props();

  let w = $state(0);
  const TOP = 24;
  const RAIL = 22;
  const LIFT = 18;
  /** The line the tiles stand on; lower, for taller tiles, where there is room across. */
  const BASE = $derived(w < 560 ? 114 : 146);
  const H = $derived(BASE + 34);
  const LABEL = 92;
  const PARTIAL = 6;
  let el: HTMLElement | undefined = $state();
  let dragging = $state(false);
  let over = $state<number | null>(null);
  const uid = $props.id();

  const shown = $derived(inOrder(lines, order));
  const ranked = $derived(inOrder(lines, 'market'));
  const slot = $derived(shown.length ? w / shown.length : 0);
  const xs = $derived(shown.map((_, i) => slot * (i + 0.5)));
  const index = $derived(Math.max(0, shown.findIndex((l) => l.startYear === year)));
  const now = $derived(shown[index]);
  const highest = $derived(ranked[ranked.length - 1]?.levelRate ?? 0);
  const tall = (l: PathLine) => (l.partial || highest <= 0 ? PARTIAL : Math.max(3, ((BASE - TOP) * l.levelRate) / highest));
  const firstPartial = $derived(shown.findIndex((l) => l.partial));
  const tagX = $derived(Math.min(w - 29, Math.max(29, xs[index] ?? 0)));
  /** Half the width of the tile drawn forward. */
  const big = $derived(w < 560 ? 9 : 13);
  const nowX = $derived(Math.min(w - big, Math.max(big, xs[index] ?? 0)));
  /** The glaze on that tile stops at a wavering line, as it does on every other piece. */
  const dipped = (h: number, b: number) =>
    `M${-b} ${BASE - h + 2}Q${-b} ${BASE - h} ${-b + 2} ${BASE - h}H${b - 2}Q${b} ${BASE - h} ${b} ${BASE - h + 2}V${BASE}C${b * 0.72} ${BASE + 1} ${b * 0.55} ${BASE + 4} ${b * 0.2} ${BASE + 3}S${-b * 0.4} ${BASE - 1} ${-b} ${BASE + 1}Z`;
  /** Where each start year stands now, so a new order slides the tiles instead of redrawing them. */
  const place = $derived(new Map(shown.map((l, i) => [l.startYear, i])));
  const swell = (x: number, at: number, reach: number) => Math.max(0, 1 - Math.abs(x - at) / reach) ** 2;
  const lift = (x: number) => Math.max((LIFT - 3) * swell(x, nowX, 64), over === null || dragging ? 0 : 11 * swell(x, over, 44));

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
    return all.filter((t) => Math.abs(t.x - tagX) > 33 + t.text.length * 3.2);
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
  onpointermove={(e) => {
    if (dragging) at(e);
    else if (e.pointerType === 'mouse') over = e.clientX - (el?.getBoundingClientRect().left ?? 0);
  }}
  onpointerleave={() => (over = null)}
  onpointerup={() => (dragging = false)}
  onpointercancel={() => (dragging = false)}
>
  {#if w > 0 && lines.length}
    {const tw = $derived(Math.max(1, slot - (slot > 7 ? 2 : slot > 3 ? 1 : 0.5)))}
    <svg class={{ dragging }} width={w} height={H} viewBox={`0 0 ${w} ${H}`} aria-hidden="true">
      <defs>
        <linearGradient id={`${uid}rail`} x2="0" y2="1">
          <stop offset="0" class="s-hi" /><stop offset=".09" class="s-hi" /><stop offset=".14" class="s-clay" /><stop offset=".78" class="s-clay" /><stop offset=".82" class="s-side" /><stop offset="1" class="s-side" />
        </linearGradient>
        <linearGradient id={`${uid}deep`} x2="0" y2="1">
          <stop offset="0" class="s-thin" /><stop offset=".3" class="s-none" /><stop offset=".45" class="s-none" /><stop offset="1" class="s-deep" />
        </linearGradient>
        <linearGradient id={`${uid}tag`} x2="0" y2="1">
          <stop offset="0" class="s-ghi" /><stop offset=".07" class="s-ghi" /><stop offset=".2" class="s-glaze" /><stop offset="1" class="s-glo" />
        </linearGradient>
      </defs>
      <rect class="well" y={TOP - 12} width={w} height={BASE - TOP + 14} rx="5" />
      {#if firstPartial > 0}
        {const px = $derived(slot * firstPartial)}
        <rect class="partial" x={px} y={TOP - 12} width={w - px} height={BASE - TOP + 12} />
        {#if w - px > 84}<text class="tick" x={(px + w) / 2} y={(TOP + BASE) / 2 + 4} text-anchor="middle">Data end early</text>{/if}
      {/if}
      {#each lines as l (l.startYear)}
        {const i = $derived(place.get(l.startYear))}
        {const h = $derived(tall(l))}
        {const x = $derived(slot * (i ?? shown.length))}
        {const o = $derived(outcome(l, floor))}
        <g class={['tile', o, { plain: !split, faint: l.partial, gone: i === undefined }]} style:transform={`translate(${x}px, ${-lift(x + slot / 2)}px)`}>
          <rect class="foot" y={BASE} width={tw} height={LIFT + 2} />
          <rect class="glaze" y={BASE - h} width={tw} height={h} />
          <rect class="depth" y={BASE - h} width={tw} height={h} fill={`url(#${uid}deep)`} />
          <rect class="rim" y={BASE - h} width={tw} height={Math.min(1.5, h)} />
          {#if o === 'fail' && !l.partial}<path class="crack" d={`M0 ${BASE - h * 0.72}L${tw * 0.6} ${BASE - h * 0.6}L${tw * 0.35} ${BASE - h * 0.44}L${tw} ${BASE - h * 0.3}`} />{/if}
        </g>
      {/each}
      {#each ends as e (e.word)}
        {const up = $derived(e.line.startYear === year ? LIFT : lift(e.x))}
        <path class="lead" d={`M${Math.abs(e.at - e.x) < LABEL / 2 ? e.x : e.at} 0V4H${e.x}V${Math.max(4, BASE - tall(e.line) - up - 2)}`} />
      {/each}
      {#if now}
        {const h = $derived(tall(now))}
        {const o = $derived(outcome(now, floor))}
        <g class={['tile now', o, { plain: !split, faint: now.partial }]} style:transform={`translate(${nowX}px, ${-LIFT}px)`}>
          <rect class="cast" x={2 - big} y={BASE - h + 5} width={big * 2 + 3} height={h + LIFT} rx="3" />
          <rect class="foot" x={-big} y={BASE - 2} width={big * 2} height={LIFT + 4} />
          <path class="glaze" d={dipped(h, big)} />
          <path class="depth" d={dipped(h, big)} fill={`url(#${uid}deep)`} />
          <rect class="rim" x={1 - big} y={BASE - h} width={big * 2 - 2} height={Math.min(2, h)} rx="1" />
          <rect class="outline" x={-big} y={BASE - h} width={big * 2} height={h + LIFT + 2} rx="2" />
          {#if o === 'fail' && h > 18}<text class="cross" y={BASE - h + 19} text-anchor="middle">×</text>{/if}
        </g>
      {/if}
      <rect class="under" x="2" y={BASE + 4} width={w - 4} height={RAIL + 1} rx="5" />
      <rect class="rail" x="0.5" y={BASE} width={w - 1} height={RAIL} rx="4" fill={`url(#${uid}rail)`} />
      {#each ticks as t (t.text)}
        <text class="tick on-rail" x={Math.min(w - 18, Math.max(18, t.x))} y={BASE + 14.5} text-anchor="middle">{t.text}</text>
      {/each}
      {#if now}
        <g class="tag" style:transform={`translateX(${tagX}px)`}>
          <rect class="tag-cast" x="-27" y={BASE - 1} width="54" height="32" rx="6" />
          <path class="tag-body" d={`M-20 ${BASE - 4}H20Q27 ${BASE - 4} 27 ${BASE + 3}V${BASE + 21}Q27 ${BASE + 28} 19 ${BASE + 28}H-20Q-27 ${BASE + 28} -27 ${BASE + 20}V${BASE + 3}Q-27 ${BASE - 4} -20 ${BASE - 4}Z`} fill={`url(#${uid}tag)`} />
          <text class="tag-text" y={BASE + 17.5} text-anchor="middle">{now.startYear}</text>
        </g>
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
  .end-year {
    font-weight: 700;
    padding: 1px 7px 2px;
    border-radius: 5px 6px 5px 7px;
    background: var(--clay);
    color: var(--clay-ink);
    box-shadow:
      inset 0 1px 0 var(--clay-hi),
      inset 0 0 0 1px var(--clay-edge),
      0 2px 0 var(--clay-edge);
    transition: transform 0.09s ease-out;
  }
  .end:hover .end-year {
    background: var(--clay-hi);
  }
  .end:active .end-year {
    transform: translateY(1px);
  }
  .end[aria-pressed='true'] .end-year {
    background: var(--glazing);
    color: var(--glaze-ink);
  }
  .lead {
    fill: none;
    stroke: var(--muted);
  }
  .history {
    min-height: 148px;
    cursor: grab;
    touch-action: pan-y;
    user-select: none;
    -webkit-user-select: none;
  }
  @media (min-width: 720px) {
    .history {
      min-height: 180px;
    }
  }
  .history:active {
    cursor: grabbing;
  }
  .history:focus-visible {
    outline: 3px solid var(--focus);
    outline-offset: 3px;
    border-radius: 6px;
  }
  svg {
    display: block;
    overflow: visible;
    font-variant-numeric: tabular-nums lining-nums;
  }
  /* The recess the rack stands in. */
  .well {
    fill: var(--wash);
  }
  .tile {
    --c: var(--base);
    --c-hi: var(--base-hi);
    transition:
      transform 0.32s cubic-bezier(0.3, 0.75, 0.3, 1),
      opacity 0.2s;
  }
  .dragging .tile,
  .tile.now {
    transition-duration: 0.1s;
  }
  .tile.plain {
    --c: var(--compare);
    --c-hi: var(--compare-hi);
  }
  .tile.floor {
    --c: var(--held);
    --c-hi: var(--held-hi);
  }
  .tile.fail {
    --c: var(--bad);
    --c-hi: var(--bad-hi);
  }
  .glaze {
    fill: var(--c);
  }
  .depth {
    pointer-events: none;
  }
  .rim {
    fill: var(--c-hi);
  }
  .foot {
    fill: var(--clay-side);
  }
  .now .foot {
    fill: var(--clay);
  }
  .crack {
    fill: none;
    stroke: var(--paper);
    stroke-width: 1.2;
  }
  .cross {
    font-size: 19px;
    font-weight: 800;
    fill: var(--paper);
  }
  .outline {
    fill: none;
    stroke: var(--ink);
    stroke-width: 1.25;
  }
  .cast,
  .tag-cast,
  .under {
    fill: var(--shade);
  }
  .faint {
    opacity: 0.5;
  }
  .gone {
    opacity: 0;
  }
  .partial {
    fill: var(--wash);
  }
  .rail {
    stroke: var(--clay-edge);
  }
  /* Glaze lies thin near the top edge and pools toward the foot. */
  .s-thin {
    stop-color: #fff;
    stop-opacity: 0.16;
  }
  .s-none {
    stop-color: #000;
    stop-opacity: 0;
  }
  .s-deep {
    stop-color: #000;
    stop-opacity: 0.26;
  }
  .s-hi {
    stop-color: var(--clay-hi);
  }
  .s-clay {
    stop-color: var(--clay);
  }
  .s-side {
    stop-color: var(--clay-side);
  }
  .s-ghi {
    stop-color: var(--glaze-hi);
  }
  .s-glaze {
    stop-color: var(--glaze);
  }
  .s-glo {
    stop-color: var(--glaze-lo);
  }
  .tick {
    font-size: 11.5px;
    fill: var(--muted);
  }
  .on-rail {
    fill: var(--clay-ink);
    font-weight: 600;
  }
  .tag {
    transition: transform 0.1s ease-out;
  }
  .tag-body {
    stroke: var(--clay-edge);
  }
  .history:hover .tag-body {
    stroke: var(--ink);
  }
  .tag-text {
    font-size: 15px;
    font-weight: 750;
    fill: var(--glaze-ink);
  }
</style>
