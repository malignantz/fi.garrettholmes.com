<!--
  The warning shown when this year's figure counts heavily on outside money that has not arrived
  yet (Social Security, pensions, one-off amounts still to come). `compact` is the short form for
  the assumption groups.
-->
<script lang="ts">
  import { app } from '../state/app.svelte';
  import { percent, years } from '../format';
  import Fold from '../ui/Fold.svelte';
  import { futureMoney } from './futureMoney';

  let { compact = false }: { compact?: boolean } = $props();
  const fm = $derived(futureMoney(app.thisYear.result));
</script>

{#if fm.warn}
  <div class={['future-note', { compact }]} role="note">
    {#if fm.usedUpIn !== null}
      <strong>This plan counts on money that has not arrived yet.</strong>
    {:else if compact}
      <strong>Spent before it arrives.</strong>
    {:else}
      <strong>{fm.share > 0.5 ? 'Most' : 'A large part'} of this figure rests on money that has not arrived yet.</strong>
    {/if}
    {#if !compact}<a href="#social-security">Count less of it</a>{/if}
    <Fold summary="Why it matters">
      <p>
        {#if fm.usedUpIn !== null}
          More is due in {years(fm.usedUpIn)}, and the plan would use up the portfolio by then. If that money came late or smaller, there would be
          little to fall back on.
        {:else}
          Social Security and other amounts still to come are {percent(fm.share, 0)} of the wealth the rule spends from. If they came late or smaller,
          the portfolio would already have paid for them.{#if compact}{' '}Lower the share counted, or leave an amount out until it is certain.{/if}
        {/if}
      </p>
    </Fold>
  </div>
{/if}

<style>
  .future-note {
    margin: 10px 0 8px;
    padding: 9px 14px;
    border-radius: 10px;
    background: var(--bad-wash);
    color: var(--ink);
    font-size: 0.95rem;
  }
  .future-note :global(.fold > summary) {
    font-size: 0.85rem;
  }
  .future-note.compact {
    font-size: 0.875rem;
    margin: 0.75rem 0;
  }
</style>
