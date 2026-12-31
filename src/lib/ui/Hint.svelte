<!--
  The one-line explanation beside a term. Always visible from 720px wide; on phones it sits behind
  a "?" button. Use part="toggle" and part="text" separately when the button and the text go in
  different places (as fields do), or part="both" (default) for a self-contained hint.
-->
<script lang="ts">
  import type { Snippet } from 'svelte';

  interface Props {
    /** id of the text element (for aria-describedby). */
    id: string;
    /** What the hint explains, for the button's accessible name. */
    label: string;
    text?: string;
    children?: Snippet;
    part?: 'both' | 'toggle' | 'text';
    open?: boolean;
  }

  let { id, label, text = '', children, part = 'both', open = $bindable(false) }: Props = $props();
</script>

{#if part !== 'text'}
  <button
    type="button"
    class="hint-toggle"
    aria-expanded={open}
    aria-controls={id}
    aria-label={`Explain: ${label}`}
    onclick={() => (open = !open)}><span aria-hidden="true">?</span></button
  >
{/if}
{#if part !== 'toggle'}
  <span class={['hint', { open }]} {id}>
    {#if children}{@render children()}{:else}{text}{/if}
  </span>
{/if}
