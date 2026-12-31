<!--
  The warning shown when most of this year's figure rests on outside money that has not arrived
  yet (Social Security, pensions, one-off amounts still to come). `compact` is the short form for
  the assumption groups.
-->
<script lang="ts">
  import { app } from '../state/app.svelte';
  import { money, percent } from '../format';
  import { futureMoney } from './futureMoney';

  let { compact = false }: { compact?: boolean } = $props();
  const fm = $derived(futureMoney(app.thisYear.result));
</script>

{#if fm.warn}
  <p class={['future-note', { compact }]} role="note">
    {#if compact}
      <strong>Spent before it arrives.</strong> Outside money still to come makes up {percent(fm.share, 0)} of the total wealth behind this
      year’s figure, and the rule spends it from this year. Lower the share counted, or leave an amount out until it is certain.
    {:else}
      <strong>{fm.share > 0.5 ? 'Most' : 'A large part'} of this figure rests on money that has not arrived yet.</strong>
      Social Security, pensions or one-off amounts still to come are worth {money(fm.future, 1000)} today, {percent(fm.share, 0)} of the total
      wealth the rule spends from, and the rule starts spending them this year, before they are paid. If that money comes late, smaller or not
      at all, the portfolio would already have paid for it. To be cautious, lower the share counted, or leave an amount out until it is certain.
    {/if}
  </p>
{/if}

<style>
  .future-note {
    margin: 10px 0 8px;
    padding: 8px 12px;
    border-left: 3px solid var(--bad);
    background: var(--bad-wash);
    font-size: 0.95rem;
  }
  .future-note.compact {
    font-size: 0.875rem;
    margin: 0.75rem 0;
  }
</style>
