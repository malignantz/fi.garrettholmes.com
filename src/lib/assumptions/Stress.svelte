<script lang="ts">
  import { app } from '../state/app.svelte';
  import Group from '../ui/Group.svelte';
  import SliderField from '../ui/SliderField.svelte';
  import { PLAN_LIMITS } from '../../engine/plan';
  import { parseNumber } from '../format';
  import { stressSummary } from './summaries';

  const points = (v: number) => `${(v * 100).toFixed(2).replace(/0+$/, '').replace(/\.$/, '')} pt`;
</script>

<Group label="What if the future is worse" summary={stressSummary(app.plan)}>
  <SliderField
    label="Take this much off every past year’s return"
    bind:value={app.plan.haircut}
    min={PLAN_LIMITS.haircut[0]}
    max={PLAN_LIMITS.haircut[1]}
    step={0.0005}
    format={points}
    parse={(t) => {
      const v = parseNumber(t.replace(/\s*(pts?|points?|%)$/i, ''));
      return v === null ? null : v / 100;
    }}
    hint="In percentage points a year, 0 to 2. It tests the historical results against a poorer future; it does not change this year’s figure."
  />
</Group>
