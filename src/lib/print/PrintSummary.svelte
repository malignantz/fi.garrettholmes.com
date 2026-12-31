<!-- Placeholder for the one-page printed summary; rendered only when printing. -->
<script lang="ts">
  import { app } from '../state/app.svelte';
  import { moneyHero } from '../format';
</script>

<div class="print-summary">
  <p>Spend {moneyHero(app.thisYear.result.spend)} this year: {moneyHero(app.thisYear.result.base)} base, {moneyHero(Math.max(app.thisYear.result.spend - app.thisYear.result.base, 0))} bonus.</p>
</div>
