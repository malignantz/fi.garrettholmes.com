<!-- Says what outside income is inside the spending figures, and can link to where it is set (once on the page is enough). -->
<script lang="ts">
  import { app } from '../../state/app.svelte';
  import { incomeWords } from './spendingSteps';

  let { link = false }: { link?: boolean } = $props();
  const words = $derived(incomeWords(app.plan));
</script>

<p class="income-note small">
  {#if words}
    Includes <strong>{words}</strong>.
  {:else}
    From the portfolio alone: <strong>no Social Security is counted</strong>.
  {/if}
  <!-- One link for both, so Back can find it after the answer has changed. -->
  {#if link}<a class="no-print" href="#social-security">{words ? 'Change it ↑' : 'Add it ↑'}</a>{/if}
</p>

<style>
  .income-note {
    margin: 0.75rem 0;
  }
  a {
    white-space: nowrap;
  }
</style>
