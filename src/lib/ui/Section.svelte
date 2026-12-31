<!-- A results section: a question as its heading, one sentence of lead, then the body. -->
<script lang="ts">
  import type { Snippet } from 'svelte';

  interface Props {
    id: string;
    title: string;
    lead?: string;
    children?: Snippet;
  }
  let { id, title, lead, children }: Props = $props();
</script>

<section class="section" {id} aria-labelledby={`${id}-title`}>
  <h2 id={`${id}-title`}>{title}</h2>
  {#if lead}<p class="lead">{lead}</p>{/if}
  {#if children}{@render children()}{/if}
</section>
