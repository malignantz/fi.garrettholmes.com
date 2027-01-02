<script lang="ts">
  import FutureMoneyNote from '../hero/FutureMoneyNote.svelte';
  import { app } from '../state/app.svelte';
  import Fold from '../ui/Fold.svelte';
  import Group from '../ui/Group.svelte';
  import MoneyField from '../ui/MoneyField.svelte';
  import NumberField from '../ui/NumberField.svelte';
  import PercentField from '../ui/PercentField.svelte';
  import Segmented from '../ui/Segmented.svelte';
  import SsPanel from '../ss/SsPanel.svelte';
  import { PLAN_LIMITS } from '../../engine/plan';
  import { ssSummary } from './summaries';

  const p = $derived(app.plan);
  const people = $derived(p.person2 ? (['person1', 'person2'] as const) : (['person1'] as const));
  const modes = [
    { value: 'none' as const, label: 'None' },
    { value: 'known' as const, label: 'Monthly benefit' },
  ];
</script>

<Group id="social-security" label="Social Security" summary={ssSummary(p)}>
  {#each people as who (who)}
    {#if people.length > 1}<h3 class="subhead">{who === 'person1' ? 'You' : 'Your partner'}</h3>{/if}
    <Segmented
      label={who === 'person1' ? 'Social Security' : 'Partner’s Social Security'}
      hideLegend={people.length === 1}
      options={modes}
      value={app.plan.socialSecurity[who].mode}
      onchange={(v) => (app.plan.socialSecurity[who].mode = v)}
    />
    {#if app.plan.socialSecurity[who].mode === 'known'}
      <MoneyField
        label="Monthly benefit"
        unit="today’s dollars"
        bind:value={app.plan.socialSecurity[who].monthlyBenefitAtClaim}
        min={PLAN_LIMITS.monthlyBenefit[0]}
        max={PLAN_LIMITS.monthlyBenefit[1]}
        hint="The monthly amount at the claiming age below. The ssa.gov figure assumes you keep working to full retirement age, so it can be too high if you stop sooner."
      />
      <div class="field-row">
        <NumberField
          label="Claiming age"
          bind:value={app.plan.socialSecurity[who].claimAge}
          integer
          min={PLAN_LIMITS.claimAge[0]}
          max={PLAN_LIMITS.claimAge[1]}
          hint="62 to 70. The benefit above is the one paid from this age."
        />
        <PercentField
          label="Share counted"
          bind:value={app.plan.socialSecurity[who].countedShare}
          min={0}
          max={1}
          digits={0}
          hint="80% by default: the 2026 Trustees report projects about 80% of scheduled benefits payable once the trust funds run down in the 2030s."
        />
      </div>
    {/if}
    <Fold summary={`Work out the monthly figure${people.length > 1 ? (who === 'person1' ? ': you' : ': your partner') : ''}`}>
      <SsPanel person={who === 'person1' ? 1 : 2} />
    </Fold>
  {/each}
  <FutureMoneyNote compact />
</Group>
