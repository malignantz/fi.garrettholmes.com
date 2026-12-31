<!-- A short message. The level is said in a word as well as a colour. -->
<script lang="ts">
  import type { Snippet } from 'svelte';

  interface Props {
    level?: 'info' | 'caution' | 'bad';
    /** Word shown first; default by level: Note, Caution, Problem. */
    title?: string;
    children: Snippet;
    ondismiss?: () => void;
  }
  let { level = 'info', title, children, ondismiss }: Props = $props();
  const word = $derived(title ?? (level === 'bad' ? 'Problem' : level === 'caution' ? 'Caution' : 'Note'));
</script>

<div class="notice notice-{level}" role={level === 'bad' ? 'alert' : undefined}>
  <p><strong class="notice-word">{word}.</strong> {@render children()}</p>
  {#if ondismiss}<button type="button" class="link-button notice-close" onclick={ondismiss}>Dismiss</button>{/if}
</div>
