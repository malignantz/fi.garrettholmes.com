<!-- Why only part of the benefit is counted, and what the Social Security figures leave out. -->
<script lang="ts">
  import { trusteesWords } from './logic';

  interface Props {
    /** Heading level of the two small headings. */
    level?: 'h4' | 'h5';
  }
  let { level = 'h4' }: Props = $props();
  const t = trusteesWords();
</script>

<div class="ss-notes">
  <svelte:element this={level} class="notes-head">Why count only part of it?</svelte:element>
  <p>
    The share counted is how much of the benefit the plan relies on. The {t.report} Trustees report projects that
    {t.combined}; {t.retirement}. The default of 80% sits between those figures. Set it to 100% to assume Congress closes
    the gap in full, or 0% to plan as if no benefit arrives; the rest of the plan then has to carry the whole
    spending.
  </p>
  <svelte:element this={level} class="notes-head">Not modelled</svelte:element>
  <ul>
    <li><strong>Spousal and survivor benefits:</strong> each person’s own benefit only; a spouse can get up to half of the other’s, and a survivor keeps the larger of the two.</li>
    <li><strong>The earnings test:</strong> claiming before full retirement age while still working can hold back some payments for a while.</li>
    <li><strong>The first month at 62:</strong> SSA pays for a month only if you are 62 throughout it, so most people’s earliest start is 62 and 1 month (those born on the 1st or 2nd of a month can start at 62). The page treats 62 as a whole year of age.</li>
    <li><strong>Pensions from work without Social Security tax:</strong> the two reductions that used to apply (WEP and GPO) were repealed by the Social Security Fairness Act, signed in January 2025, for benefits from January 2024 on, so neither is applied.</li>
    <li><strong>Tax on benefits:</strong> part of the benefit can be taxable income; the tax-rate field is the only tax the page applies.</li>
    <li><strong>Other countries’ pensions:</strong> only US Social Security is worked out; add others as an income row.</li>
  </ul>
  <p class="more"><a href="methodology/#social-security">How the benefit is worked out, and its sources</a></p>
</div>

<style>
  .ss-notes {
    margin-top: 1.25rem;
    padding-top: 0.75rem;
    border-top: 1px solid var(--rule);
    font-size: 0.9rem;
  }
  .notes-head {
    font-family: var(--sans);
    font-size: 0.95rem;
    font-weight: 700;
    margin: 0.5rem 0 0.25rem;
  }
  p {
    margin: 0 0 0.5rem;
  }
  ul {
    margin: 0 0 0.5rem;
    padding-left: 1.1em;
  }
  li {
    margin-bottom: 0.3rem;
  }
</style>
