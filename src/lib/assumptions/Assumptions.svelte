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
  /* A drawer under the tray: shut, only its front shows. */
  .assumptions {
    margin-top: 10px;
    border-radius: var(--radius-slab);
    background: linear-gradient(to bottom, color-mix(in srgb, var(--clay-hi) 55%, var(--clay)), var(--clay) 46px);
    color: var(--clay-ink);
    box-shadow: var(--raised);
  }
  .assumptions[open] {
    background: linear-gradient(to bottom, var(--clay) 50px, var(--clay-edge) 50px 51px, var(--paper) 51px);
    color: var(--ink);
  }
  .assumptions > summary {
    cursor: pointer;
    min-height: 50px;
    padding: 2px var(--pad) 4px;
    display: flex;
    align-items: center;
    gap: 12px;
    list-style: none;
    color: var(--clay-ink);
    border-radius: var(--radius-slab);
  }
  .assumptions > summary::-webkit-details-marker {
    display: none;
  }
  .assumptions > summary::before {
    content: '';
    flex: none;
    width: 24px;
    height: 24px;
    border-radius: 50%;
    background: var(--chevron) center / 12px no-repeat, var(--clay-hi);
    box-shadow:
      inset 0 2px 3px var(--pool),
      inset 0 0 0 1px var(--clay-edge);
    transition: transform 0.15s ease;
  }
  .assumptions > summary:hover::before {
    box-shadow: inset 0 0 0 2px var(--clay-edge);
  }
  .assumptions[open] > summary::before {
    transform: rotate(90deg);
  }
  .line {
    color: inherit;
    font-size: 0.92rem;
  }
  .groups {
    padding: 8px var(--pad) 16px;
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
    font-size: 1rem;
    font-weight: 700;
    margin: 0;
  }
</style>
