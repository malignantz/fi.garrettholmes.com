<!-- One group of results. Stays mounted while hidden; find-in-page can open it (beforematch). -->
<script lang="ts">
  import type { Snippet } from 'svelte';
  import { VIEWS, view, type ViewId } from './views.svelte';

  let { id, children }: { id: ViewId; children: Snippet } = $props();

  const next = $derived(VIEWS[VIEWS.findIndex((v) => v.id === id) + 1]);

  function found(node: HTMLElement): () => void {
    const show = (): void => void (view.current = id);
    node.addEventListener('beforematch', show);
    return () => node.removeEventListener('beforematch', show);
  }
</script>

<div class="view" data-view={id} hidden={view.current === id ? undefined : 'until-found'} {@attach found}>
  {@render children()}
  {#if next}
    <p class="next no-print">Next: <a href={`#${next.first}`}>{next.next}</a></p>
  {/if}
</div>

<style>
  .next {
    border-top: 1px solid var(--rule);
    margin: 0;
    padding: 1.25rem 0 2.5rem;
    color: var(--muted);
  }
  .next a {
    color: var(--ink);
    display: inline-block;
    padding: 10px 0;
  }
</style>
