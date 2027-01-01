<!-- The picture in miniature, for the bar pinned to the top on phones: it moves while a control is dragged. -->
<script lang="ts">
  import { app } from '../state/app.svelte';
  import { results } from '../sections/parts/shared.svelte';
  import { axisTop } from './stage';

  const H = 34;
  const lines = $derived(app.paths.data?.lines ?? []);
  const floor = $derived(app.paths.data?.floor ?? 0);
  const split = $derived(app.paths.data?.rule === 'combined');
  const line = $derived(lines.find((l) => l.startYear === results.replayYear) ?? null);
  let lastTop: number | null = null;
  const top = $derived((lastTop = axisTop(lines, floor, lastTop)));
  const px = (v: number) => (Math.min(Math.max(v, 0), top) / top) * H;
</script>

{#if line}
  <svg viewBox={`0 0 ${app.paths.data?.horizon ?? 1} ${H}`} preserveAspectRatio="none" aria-hidden="true">
    {#each line.spend as s, i (i)}
      {const low = $derived(split ? Math.min(s, line.base[i]) : s)}
      <rect class="bonus" x={i} width="1" y={H - px(s)} height={px(s)} />
      <rect class={line.failed.includes(i) ? 'bad' : split ? 'base' : 'plain'} x={i} width="1" y={H - px(low)} height={px(low)} />
    {/each}
    {#if floor > 0}<line x1="0" x2={app.paths.data?.horizon} y1={H - px(floor)} y2={H - px(floor)} />{/if}
  </svg>
{/if}

<style>
  svg {
    display: block;
    width: 100%;
    height: 34px;
  }
  .base {
    fill: var(--base);
  }
  .plain {
    fill: var(--compare);
  }
  .bonus {
    fill: var(--bonus);
  }
  .bad {
    fill: var(--bad);
  }
  line {
    stroke: var(--ink);
    stroke-dasharray: 5 4;
    vector-effect: non-scaling-stroke;
  }
</style>
