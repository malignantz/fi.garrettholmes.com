<!--
  The warning shown when this year's figure counts heavily on outside money that has not arrived
  yet (Social Security, pensions, one-off amounts still to come). `compact` is the short form for
  the assumption groups.
-->
<script lang="ts">
  import { app } from '../state/app.svelte';
  import { percent, years } from '../format';
  import { futureMoney } from './futureMoney';

  let { compact = false }: { compact?: boolean } = $props();
  const fm = $derived(futureMoney(app.thisYear.result));
</script>

{#if fm.warn}
  <p class={['future-note', { compact }]} role="note">
    {#if fm.usedUpIn !== null}
      <strong>This plan counts on money that has not arrived yet.</strong>
      More is due in {years(fm.usedUpIn)}, and the plan would use up the portfolio by then. If that money came late or smaller, there would be
      little to fall back on. {#if !compact}<a href="#social-security">Count less of it</a>{/if}
    {:else if compact}
      <strong>Spent before it arrives.</strong> Outside money still to come makes up {percent(fm.share, 0)} of the total wealth behind this
      year’s figure, and the rule spends it from this year. Lower the share counted, or leave an amount out until it is certain.
    {:else}
      <strong>{fm.share > 0.5 ? 'Most' : 'A large part'} of this figure rests on money that has not arrived yet.</strong>
      Social Security and other amounts still to come are {percent(fm.share, 0)} of the wealth the rule spends from. If they came late or
      smaller, the portfolio would already have paid for them. <a href="#social-security">Count less of it</a>
    {/if}
  </p>
{/if}

<style>
  .future-note {
    margin: 10px 0 8px;
    padding: 8px 12px;
    border-radius: var(--radius);
    box-shadow: inset 0 0 0 1px var(--bad);
    background: var(--bad-wash);
    font-size: 0.95rem;
  }
  .future-note.compact {
    font-size: 0.875rem;
    margin: 0.75rem 0;
  }
</style>
