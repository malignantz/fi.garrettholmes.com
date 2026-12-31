<script lang="ts">
  import { app } from '../state/app.svelte';
  import Group from '../ui/Group.svelte';
  import PercentField from '../ui/PercentField.svelte';
  import { PLAN_LIMITS } from '../../engine/plan';
  import { taxSummary } from './summaries';
</script>

<Group label="Taxes" summary={taxSummary(app.plan)}>
  <PercentField
    label="Effective tax rate"
    unit="a rough figure"
    bind:value={app.plan.taxRate}
    min={PLAN_LIMITS.taxRate[0]}
    max={PLAN_LIMITS.taxRate[1]}
    digits={1}
    hint="Total tax as a share of what you spend. The page shows the answer before tax and, when this is set, roughly after it. It does not model accounts or brackets."
  />
  <p class="field-note">Fees are under Portfolio and return.</p>
</Group>
