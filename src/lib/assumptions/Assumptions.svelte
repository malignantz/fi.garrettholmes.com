<!--
  Every other input group, behind one line that says what the plan assumes now. Each group inside is
  a line of its own with its current value, and stays in its column when another one opens.
-->
<script lang="ts">
  import { app } from '../state/app.svelte';
  import { percentShort } from '../format';
  import People from './People.svelte';
  import PortfolioReturn from './PortfolioReturn.svelte';
  import FloorSpending from './FloorSpending.svelte';
  import SocialSecurity from './SocialSecurity.svelte';
  import OtherIncome from './OtherIncome.svelte';
  import OneOffs from './OneOffs.svelte';
  import Taxes from './Taxes.svelte';
  import Stress from './Stress.svelte';

  const p = $derived(app.plan);
  const ss = $derived([p.socialSecurity.person1, ...(p.person2 ? [p.socialSecurity.person2] : [])].some((x) => x.mode !== 'none' && x.monthlyBenefitAtClaim > 0 && x.countedShare > 0));
  const line = $derived(
    [
      `to age ${p.person1.planToAge}`,
      p.stockShare >= 1 ? 'all stocks' : `${percentShort(p.stockShare, 0)} stocks`,
      ss ? 'Social Security counted' : 'no Social Security',
      ...(p.otherIncome.length ? ['other income'] : []),
      ...(p.oneOffs.length ? ['one-off amounts'] : []),
      ...(p.taxRate > 0 ? [`${percentShort(p.taxRate, 1)} tax`] : []),
    ].join(' · '),
  );
</script>

<details class="assumptions">
  <summary><h2>Assumptions</h2><span class="line">{line}</span></summary>
  <div class="groups">
    <div>
      <People />
      <PortfolioReturn />
      {#if app.combined}<FloorSpending />{/if}
      <Taxes />
      <Stress />
    </div>
    <div>
      <SocialSecurity />
      <OtherIncome />
      <OneOffs />
    </div>
  </div>
</details>

<style>
  .assumptions > summary {
    cursor: pointer;
    min-height: 48px;
    display: flex;
    align-items: center;
    gap: 10px;
    list-style: none;
  }
  .assumptions > summary::-webkit-details-marker {
    display: none;
  }
  .assumptions > summary::before {
    content: '';
    width: 8px;
    height: 8px;
    border-right: 2px solid var(--muted);
    border-bottom: 2px solid var(--muted);
    transform: rotate(-45deg);
  }
  .assumptions[open] > summary::before {
    transform: translateY(-2px) rotate(45deg);
  }
  .line {
    color: var(--muted);
    font-size: 0.92rem;
  }
  .assumptions {
    border-top: 1px solid var(--line);
    border-bottom: 1px solid var(--line);
  }
  .groups {
    padding-bottom: 16px;
  }
  @media (min-width: 960px) {
    .groups {
      display: grid;
      grid-template-columns: repeat(2, minmax(0, 1fr));
      gap: 0 48px;
      align-items: start;
    }
  }
  h2 {
    font-family: var(--sans);
    font-size: 1rem;
    font-weight: 700;
    margin: 0;
  }
</style>
