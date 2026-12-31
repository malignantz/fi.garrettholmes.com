<!--
  "What moves the answer?": this year's figure under one change at a time, as paired bars from a
  zero line, largest first, with the dollar change in words.
-->
<script lang="ts">
  import { app } from '../state/app.svelte';
  import Section from '../ui/Section.svelte';
  import DataTable from '../ui/DataTable.svelte';
  import type { Column } from '../ui/table';
  import Readout from './parts/Readout.svelte';
  import { sensitivityStrip, signedMoney } from './parts/sens';
  import type { SensPair } from './parts/sens';
  import { money, moneyCompact } from '../format';
  import { linear, stepIndex } from '../charts/scale';

  const strip = $derived(sensitivityStrip(app.plan, app.mode === 'january'));
  const pairs = $derived(strip.pairs);

  const lead = $derived.by(() => {
    const top = pairs.find((p) => p.key !== 'portfolio' && p.key !== 'floor');
    if (!top || top.size < 0.5) return 'How this year’s figure changes with one input at a time.';
    const side = top.sides.reduce((a, b) => (Math.abs(b.delta) > Math.abs(a.delta) ? b : a));
    const lc = (t: string) => t.charAt(0).toLowerCase() + t.slice(1);
    return `Apart from the portfolio itself, the ${lc(top.label)} moves this year’s ${money(strip.spend, 100)} the most (${lc(side.label)}: ${money(side.spend, 100)}, ${signedMoney(side.delta)}).`;
  });

  let w = $state(0);
  const labelW = $derived(w < 620 ? 0 : 220);
  const rowH = $derived(w < 620 ? 74 : 54);
  const m = { t: 6, r: 8, b: 6 };
  const height = $derived(m.t + pairs.length * rowH + m.b);
  const maxAbs = $derived(Math.max(1, ...pairs.map((p) => p.size)));
  const sideW = 92;
  const plotL = $derived(labelW + sideW);
  const x = $derived(linear(-maxAbs, maxAbs, plotL + 54, Math.max(plotL + 55, w - m.r - 54)));
  const barTop = (i: number, j: number) => m.t + i * rowH + (labelW ? 8 : 26) + j * 16;

  let index = $state<number | null>(null);
  const sel = $derived(index !== null && index < pairs.length ? pairs[index] : null);
  function key(e: KeyboardEvent): void {
    const k = e.key === 'ArrowDown' ? 'ArrowRight' : e.key === 'ArrowUp' ? 'ArrowLeft' : e.key;
    const next = stepIndex(k, index, pairs.length, 1);
    if (next === null) return;
    e.preventDefault();
    index = next;
  }
  let svg: SVGSVGElement | undefined = $state();
  function move(e: PointerEvent): void {
    if (!svg) return;
    const rect = svg.getBoundingClientRect();
    const i = Math.floor((((e.clientY - rect.top) * height) / Math.max(1, rect.height) - m.t) / rowH);
    if (i >= 0 && i < pairs.length) index = i;
  }
  const label = $derived(`How this year’s figure of ${money(strip.spend, 100)} changes: ${pairs.map((p) => `${p.label}, ${p.sides.map((s) => `${s.label} ${signedMoney(s.delta)}`).join(', ')}`).join('; ')}.`);

  interface Row extends Record<string, unknown> {
    what: string;
    change: string;
    spend: number;
    delta: string;
    base: number;
  }
  const rows = $derived(pairs.flatMap((p: SensPair) => p.sides.map((s): Row => ({ what: p.label, change: s.label, spend: s.spend, delta: signedMoney(s.delta), base: s.base }))));
  const m100 = (v: unknown) => money(v as number, 100);
  const cols: Column<Row>[] = [
    { key: 'what', label: 'Input', align: 'left' },
    { key: 'change', label: 'Changed to', align: 'left' },
    { key: 'spend', label: 'This year', format: m100 },
    { key: 'delta', label: 'Change' },
    { key: 'base', label: 'Of which base', format: m100 },
  ];
</script>

<Section id="sensitivity" title="What moves the answer?" {lead}>
  <p class="small">
    Each row changes one input and keeps the rest. Bars run left for less and right for more than this year’s {money(strip.spend, 100)}. These move this year’s
    figure only; they say nothing about how the plan would have fared.
  </p>
  <div class="sens" bind:clientWidth={w} style:min-height={`${height}px`}>
    {#if w > 0}
      <!-- svelte-ignore a11y_no_noninteractive_tabindex, a11y_no_noninteractive_element_interactions (focusable so the arrow keys can move the readout) -->
      <svg
        bind:this={svg}
        role="img"
        aria-label={label}
        aria-describedby="sens-readout"
        tabindex="0"
        width={w}
        {height}
        viewBox={`0 0 ${w} ${height}`}
        onkeydown={key}
        onpointermove={move}
        onpointerdown={move}
      >
        
        {#each pairs as p, i (p.key)}
          <g class={{ on: index === i, off: index !== null && index !== i }}>
            {#if index === i}<rect class="hl" x="0" y={m.t + i * rowH} width={w} height={rowH} />{/if}
            {#if labelW}
              <text class="name" x="0" y={barTop(i, 0) + 15}>{p.label}</text>
            {:else}
              <text class="name" x="0" y={m.t + i * rowH + 16}>{p.label}</text>
            {/if}
            <line class="zero" x1={x(0)} x2={x(0)} y1={barTop(i, 0) - 3} y2={barTop(i, p.sides.length - 1) + 14} />
            {#each p.sides as s, j (j)}
              {@render bar(s.delta, s.label, barTop(i, j))}
            {/each}
            <line class="row-rule" x1="0" x2={w} y1={m.t + (i + 1) * rowH - 0.5} y2={m.t + (i + 1) * rowH - 0.5} />
          </g>
        {/each}
      </svg>
    {/if}
  </div>
  <Readout id="sens-readout" active={!!sel} hint="Point at a row, or focus the chart and use the up and down arrow keys.">
    {#if sel}<strong>{sel.label}.</strong> {sel.words}{/if}
  </Readout>
  <DataTable caption="This year’s figure under each change, today’s dollars" columns={cols} {rows} />
</Section>

{#snippet bar(delta: number, name: string, top: number)}
  {@render barInner(delta, name, top, Math.min(x(0), x(delta)), Math.abs(x(delta) - x(0)))}
{/snippet}

{#snippet barInner(delta: number, name: string, top: number, left: number, width: number)}
  <rect class={['bar', delta < 0 ? 'neg' : 'pos']} x={left} y={top} width={Math.max(width, Math.abs(delta) >= 0.5 ? 1.5 : 0)} height="11" />
  <text class="side" x={labelW} y={top + 9.5}>{name}</text>
  <text class="v" x={delta < 0 ? left - 4 : left + width + 4} y={top + 9.5} text-anchor={delta < 0 ? 'end' : 'start'}>
    {Math.abs(delta) < 50 ? '±$0' : `${delta > 0 ? '+' : '−'}${moneyCompact(Math.round(Math.abs(delta) / 100) * 100)}`}
  </text>
{/snippet}

<style>
  .sens {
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
  .zero {
    stroke: var(--ink);
    stroke-width: 1;
  }
  .row-rule {
    stroke: var(--rule);
  }
  .name {
    font-size: 13px;
    font-weight: 600;
    fill: var(--ink);
  }
  .bar.pos {
    fill: var(--ink);
  }
  .bar.neg {
    fill: var(--muted);
  }
  .v {
    font-size: 12px;
    fill: var(--ink);
  }
  .side {
    font-size: 12px;
    fill: var(--muted);
  }
  .hl {
    fill: var(--wash);
  }
  .off {
    opacity: 0.6;
  }
</style>
