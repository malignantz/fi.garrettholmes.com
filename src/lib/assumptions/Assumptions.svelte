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
  import { ssCounts } from '../ss/words';

  const p = $derived(app.plan);
  const ss = $derived(ssCounts(p, 'person1') || ssCounts(p, 'person2'));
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
  /* A cover plate: press it and the trims behind it are on show. */
  .assumptions {
    margin: 6px 1px 4px;
    border-radius: 7px;
    background: var(--plate);
    box-shadow: var(--raised-low);
  }
  .assumptions > summary {
    cursor: pointer;
    min-height: 46px;
    padding: 4px 14px;
    border-radius: 7px;
    display: flex;
    align-items: center;
    gap: 12px;
    list-style: none;
    background: var(--plate);
    box-shadow: inset 0 1px 0 var(--lit-strong);
  }
  .assumptions > summary:hover {
    background: var(--cap);
  }
  .assumptions > summary:active {
    box-shadow: inset 0 2px 4px var(--shade);
  }
  .assumptions[open] > summary {
    border-radius: 7px 7px 0 0;
    box-shadow: inset 0 1px 0 var(--lit-strong), 0 1px 0 var(--line);
  }
  .assumptions > summary::-webkit-details-marker {
    display: none;
  }
  .assumptions > summary::before {
    content: '';
    flex: none;
    width: 9px;
    height: 9px;
    border-right: 2px solid var(--ink);
    border-bottom: 2px solid var(--ink);
    transform: rotate(-45deg);
    transition: transform 0.12s ease;
  }
  .assumptions[open] > summary::before {
    transform: translateY(-2px) rotate(45deg);
  }
  .line {
    color: var(--muted);
    font-size: 0.95rem;
  }
  .groups {
    padding: 4px 16px 16px;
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
    font-size: 1.05rem;
    margin: 0;
  }
</style>
