<!--
  A results section: a question as its heading, one sentence of lead, then the body.
  `busy`: the figures below are from before the last edit and are being worked out again. The lead
  dims at once (the body dims itself), and a word "Updating…" appears if it takes more than a moment.
-->
<script lang="ts">
  import type { Snippet } from 'svelte';

  interface Props {
    id: string;
    title: string;
    lead?: string;
    busy?: boolean;
    children?: Snippet;
  }
  let { id, title, lead, busy = false, children }: Props = $props();

  let slow = $state(false);
  $effect(() => {
    if (!busy) {
      slow = false;
      return;
    }
    const t = setTimeout(() => (slow = true), 350);
    return () => clearTimeout(t);
  });
</script>

<section class="section" {id} aria-labelledby={`${id}-title`} aria-busy={busy}>
  <h2 id={`${id}-title`}>{title}{#if slow}<span class="updating" aria-hidden="true">Updating…</span>{/if}</h2>
  {#if lead}<p class={['lead', { 'lead-busy': busy }]}>{lead}</p>{/if}
  {#if children}{@render children()}{/if}
</section>

<style>
  .updating {
    font-family: var(--sans);
    font-size: 0.8rem;
    font-weight: 400;
    color: var(--muted);
    margin-left: 0.75em;
    vertical-align: middle;
    white-space: nowrap;
  }
  .lead-busy {
    opacity: 0.6;
    transition: opacity 0.2s ease;
  }
</style>
