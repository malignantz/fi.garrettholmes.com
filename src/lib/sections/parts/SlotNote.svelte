<!-- What a result slot is doing: a quiet "Working…" before the first answer, a plain message on error. -->
<script lang="ts">
  import Notice from '../../ui/Notice.svelte';
  import type { SlotStatus } from '../../state/app.svelte';

  interface Props {
    status: SlotStatus;
    error: string | null;
    hasData: boolean;
    /** What is being worked out, for the waiting line. */
    what?: string;
  }
  let { status, error, hasData, what = 'the past start years' }: Props = $props();
</script>

{#if status === 'error'}
  <Notice level="bad">This part could not be worked out{error ? ` (${error})` : ''}. Change any input to try again; the rest of the page is unaffected.</Notice>
{:else if !hasData}
  <p class="working-note" role="status">Working through {what}…</p>
{/if}

<style>
  .working-note {
    color: var(--muted);
    font-size: 0.9rem;
    padding: 2rem 0;
    margin: 0;
  }
</style>
