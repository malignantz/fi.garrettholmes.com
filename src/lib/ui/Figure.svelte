<!-- A labelled number. -->
<script lang="ts">
  import type { Snippet } from 'svelte';

  interface Props {
    label: string;
    value: string;
    note?: string;
    tone?: 'plain' | 'base' | 'bonus' | 'bad' | 'compare';
    children?: Snippet;
  }
  let { label, value, note, tone = 'plain', children }: Props = $props();
</script>

<div class="figure figure-{tone}">
  <div class="figure-label">{#if tone !== 'plain'}<span class="swatch swatch-{tone}" aria-hidden="true"></span>{/if}{label}</div>
  <div class="figure-value">{value}</div>
  {#if note}<div class="figure-note">{note}</div>{/if}
  {#if children}{@render children()}{/if}
</div>
