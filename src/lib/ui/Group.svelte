<!-- A disclosure whose closed line shows the label and, under it, the current value. -->
<script lang="ts">
  import type { Snippet } from 'svelte';

  interface Props {
    label: string;
    /** The current value in words, shown while closed (and open). */
    summary: string;
    open?: boolean;
    id?: string;
    children: Snippet;
  }
  let { label, summary, open = $bindable(false), id, children }: Props = $props();
</script>

<details class="group" bind:open {id}>
  <summary>
    <span class="group-label">{label}<span class="sr-only">: </span></span>
    <span class="group-value">{summary}</span>
  </summary>
  <div class="group-body">
    {@render children()}
  </div>
</details>
