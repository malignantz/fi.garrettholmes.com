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
  import { PLAN_LIMITS, ssFromPortfolio } from '../../engine/plan';
  import { money } from '../format';
  import { ssSummary } from './summaries';

  const p = $derived(app.plan);
  const people = $derived(p.person2 ? (['person1', 'person2'] as const) : (['person1'] as const));
  const modes = [
    { value: 'none' as const, label: 'None' },
    { value: 'known' as const, label: 'I have a figure' },
    { value: 'estimated' as const, label: 'Estimate it' },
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
    {:else if app.plan.socialSecurity[who].mode === 'estimated'}
      {const est = $derived(ssFromPortfolio(p, who))}
      <p class="estimate" aria-live="polite">
        {#if est?.insured}
          <strong>{money(est.monthly)} a month</strong> from {p.socialSecurity[who].claimAge}, in today’s dollars. {money(p.person2 ? p.portfolio / 2 : p.portfolio)}
          saved by {p[who]?.age} at this rate takes pay of about {money(est.pay, 1000)} a year in today’s wages.
        {:else}
          <strong>$0 a month.</strong> A benefit takes about ten years of work, and the estimate starts work at 22.
        {/if}
      </p>
      <PercentField
        label="Share of pay you saved"
        bind:value={app.plan.socialSecurity[who].savingsRate}
        min={PLAN_LIMITS.savingsRate[0]}
        max={PLAN_LIMITS.savingsRate[1]}
        digits={0}
        hint="On average since you started work. 40% is more than most people save, which keeps the estimate low. If you saved less, a lower figure here gives a larger benefit."
      />
      <Fold summary="How good is this estimate?">
        <p class="field-note">
          It assumes work every year from 22 until now, the same share of pay saved each year, and savings that grew with US stocks.
          {#if p.person2}Each of you is taken to have saved half the portfolio.{/if} It stops at what you have already earned, with no future pay.
        </p>
        <p class="field-note">
          For most people it is too low, and more so from about 50. It can be too high after a large inheritance, a few very good
          investments, or saving more than the share above. Your earnings record from ssa.gov, below, is always better.
          <a href="/methodology/#ss-estimate">How it was tested</a>.
        </p>
      </Fold>
    {/if}
    {#if app.plan.socialSecurity[who].mode !== 'none'}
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

<style>
  /* The line under the label is one or two lines on a phone: keep the buttons below it still. */
  @media (max-width: 30rem) {
    :global(#social-security[open] .group-value) {
      min-height: 3em;
    }
  }
  .estimate {
    margin: 0 0 1rem;
    font-size: 0.95rem;
  }
  .estimate strong {
    font-variant-numeric: tabular-nums;
  }
</style>
