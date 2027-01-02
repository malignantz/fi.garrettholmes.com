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
  /* A drawer under the sheet above: its front edge shows, and it opens downwards. */
  .assumptions {
    position: relative;
    margin: 0 16px;
    border-radius: 0 0 14px 14px;
    background: var(--drawer);
    box-shadow:
      inset 0 7px 8px -6px var(--edge),
      inset 0 -1px 0 var(--edge);
  }
  .assumptions > summary {
    cursor: pointer;
    min-height: 48px;
    display: flex;
    align-items: center;
    gap: 2px 14px;
    padding: 4px 12px 2px;
    border-radius: 0 0 14px 14px;
    list-style: none;
  }
  .assumptions > summary::-webkit-details-marker {
    display: none;
  }
  /* The pull. */
  .assumptions > summary::after {
    content: '';
    flex: none;
    width: 30px;
    height: 30px;
    margin-left: auto;
    border: 1px solid var(--line);
    border-radius: 9px;
    background:
      linear-gradient(to bottom left, var(--accent) 50%, transparent 51%) 8px 11px / 6px 7px no-repeat,
      linear-gradient(to bottom right, var(--accent) 50%, transparent 51%) 14px 11px / 6px 7px no-repeat,
      var(--cap);
    box-shadow: var(--lift-cap);
    transition: box-shadow 0.14s ease;
  }
  .assumptions > summary:hover::after {
    border-color: var(--accent);
    box-shadow: var(--lift-cap-hover);
  }
  .assumptions > summary:active::after {
    box-shadow: var(--press-cap);
  }
  .assumptions[open] > summary::after {
    transform: scaleY(-1);
    box-shadow: none;
    background-color: var(--accent-wash);
  }
  .line {
    font-size: 0.92rem;
    line-height: 1.35;
  }
  .groups {
    margin: 0 8px;
    padding: 2px 20px 16px;
    border-radius: 10px;
    background: var(--paper);
    box-shadow: var(--lift-cap);
  }
  .assumptions[open] {
    padding-bottom: 8px;
  }
  @media (max-width: 719px) {
    .assumptions {
      margin: 0 -6px;
    }
    .groups {
      padding-inline: 12px;
      margin: 0 4px;
    }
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
  }
</style>
