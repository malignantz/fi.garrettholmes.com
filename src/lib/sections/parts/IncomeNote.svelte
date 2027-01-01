<!-- Says what outside income is inside the spending figures, and links to where it is set. -->
<script lang="ts">
  import { app } from '../../state/app.svelte';
  import { incomeWords } from './spendingSteps';

  const words = $derived(incomeWords(app.plan));
</script>

<p class="income-note small">
  {#if words}
    Spending here <strong>includes {words}</strong>, as well as what comes out of the portfolio.
  {:else}
    Spending here comes from the portfolio alone: <strong>no Social Security is counted</strong>.
  {/if}
  <!-- One link for both, so Back can find it after the answer has changed. -->
  <a class="no-print" href="#social-security">{words ? 'Change it' : 'Add it'}</a>
</p>

<style>
  .income-note {
    margin: 0.75rem 0;
  }
  a {
    white-space: nowrap;
  }
</style>
