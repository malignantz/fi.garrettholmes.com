<!-- A disclosure for detail that is one click away: how to read a chart, secondary notes, long lists. -->
<script lang="ts">
  import type { Snippet } from 'svelte';

  interface Props {
    /** The line that is always visible. */
    summary: string;
    open?: boolean;
    children: Snippet;
  }
  let { summary, open = $bindable(false), children }: Props = $props();
</script>

<details class="fold" bind:open>
  <summary>{summary}</summary>
  <div class="fold-body">{@render children()}</div>
</details>
