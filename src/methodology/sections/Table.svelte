<!-- A real table that scrolls inside its own box on a narrow screen, never the page. -->
<script lang="ts">
  import type { Snippet } from 'svelte';

  interface Props {
    caption: string;
    children: Snippet;
  }
  let { caption, children }: Props = $props();
</script>

<!-- svelte-ignore a11y_no_noninteractive_tabindex (a scrollable region must be reachable by keyboard) -->
<div class="table-scroll m-table" role="region" aria-label={caption} tabindex="0">
  <table>
    <caption>{caption}</caption>
    {@render children()}
  </table>
</div>
