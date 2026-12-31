<!-- The plain-text readout under a chart. It follows the pointer, touch or arrow keys. -->
<script lang="ts">
  import type { Snippet } from 'svelte';

  let {
    id,
    children,
    active = true,
    hint = 'Move along the chart, or focus it and use the arrow keys, to read each year.',
  }: { id: string; children?: Snippet; active?: boolean; hint?: string } = $props();
</script>

<p class="readout" {id} aria-live="polite">
  {#if children && active}{@render children()}{:else}<span class="muted">{hint}</span>{/if}
</p>

<style>
  .readout {
    min-height: 3.1em;
    margin: 0.4rem 0 0;
    padding: 6px 0 0;
    border-top: 1px solid var(--rule);
    font-size: 0.9rem;
    line-height: 1.5;
    font-variant-numeric: tabular-nums lining-nums;
    max-width: none;
  }
</style>
