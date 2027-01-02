<!-- A chart legend: each entry has a drawn sample (line style or swatch), never colour alone. -->
<script lang="ts">
  export interface LegendItem {
    kind: 'band' | 'median' | 'fixed' | 'compare' | 'context' | 'floor' | 'base' | 'bonus' | 'bad';
    label: string;
  }
  let { items }: { items: LegendItem[] } = $props();
  const box = (k: LegendItem['kind']) => k === 'base' || k === 'bonus' || k === 'bad';
</script>

<ul class="legend">
  {#each items as it (it.label)}
    <li>
      <svg
        width={box(it.kind) ? 10 : 26}
        height="12" aria-hidden="true" class="sample">
        {#if it.kind === 'band'}
          <rect x="1" y="1" width="24" height="10" class="s-band" />
        {:else if box(it.kind)}
          <rect x="0" y="1" rx="2" width="10" height="10" class={`s-${it.kind}`} />
        {:else}
          <line x1="1" x2="25" y1="6" y2="6" class={`s-${it.kind}`} />
        {/if}
      </svg>
      <span>{it.label}</span>
    </li>
  {/each}
</ul>

<style>
  .legend {
    list-style: none;
    margin: 0.25rem 0 0.25rem;
    padding: 0;
    display: flex;
    flex-wrap: wrap;
    gap: 4px 18px;
    font-size: 0.85rem;
    color: var(--ink);
  }
  .legend li {
    display: flex;
    align-items: baseline;
    gap: 6px;
    max-width: 100%;
  }
  .sample {
    flex: none;
    transform: translateY(1px);
  }
  .s-band {
    fill: color-mix(in srgb, var(--ink) 11%, transparent);
  }
  .s-median {
    stroke: var(--ink);
    stroke-width: 2.25;
  }
  .s-fixed {
    stroke: var(--base);
    stroke-width: 1.5;
  }
  .s-compare {
    stroke: var(--compare);
    stroke-width: 2;
  }
  .s-context {
    stroke: var(--compare);
    stroke-width: 1;
    opacity: 0.5;
  }
  .s-floor {
    stroke: var(--ink);
    stroke-width: 1.5;
    stroke-dasharray: 6 4;
  }
  .s-base {
    fill: var(--base);
  }
  .s-bonus {
    fill: var(--bonus);
  }
  .s-bad {
    fill: var(--bad);
  }
</style>
