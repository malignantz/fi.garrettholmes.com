<!-- The assumptions column: every input group, closed by default, each showing its current value. -->
<script lang="ts">
  import People from './People.svelte';
  import PortfolioReturn from './PortfolioReturn.svelte';
  import FloorSpending from './FloorSpending.svelte';
  import SocialSecurity from './SocialSecurity.svelte';
  import OtherIncome from './OtherIncome.svelte';
  import OneOffs from './OneOffs.svelte';
  import Taxes from './Taxes.svelte';
  import Stress from './Stress.svelte';
  import { app } from '../state/app.svelte';

  function reset(): void {
    if (app.dirty && !confirm('Put every assumption back to its default? Your saved plans are not touched.')) return;
    app.resetToDefaults();
  }
</script>

<aside class="assumptions" aria-labelledby="assumptions-title">
  <div class="assumptions-head">
    <h2 id="assumptions-title">Assumptions</h2>
    <button type="button" class="link-button no-print" onclick={reset}>Reset to defaults</button>
  </div>
  <p class="assumptions-lead">Everything is filled in with a sensible default. Open a line to change it.</p>
  <People />
  <PortfolioReturn />
  <FloorSpending />
  <SocialSecurity />
  <OtherIncome />
  <OneOffs />
  <Taxes />
  <Stress />
</aside>
