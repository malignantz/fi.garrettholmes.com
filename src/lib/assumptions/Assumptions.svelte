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
  /* The next sheet back: it lies partly under the strategy sheet, a little narrower and paler. */
  .assumptions {
    margin: -18px 10px 0;
    padding: 18px 14px 0;
    border-radius: 0 0 20px 20px;
    background: color-mix(in srgb, var(--surface) 55%, var(--paper));
    box-shadow: var(--lift-sheet);
  }
  .assumptions > summary {
    position: relative;
    cursor: pointer;
    min-height: 48px;
    display: flex;
    align-items: center;
    gap: 4px 12px;
    padding: 6px 42px 6px 0;
    list-style: none;
  }
  .assumptions > summary::-webkit-details-marker {
    display: none;
  }
  .assumptions > summary::before {
    content: '';
    position: absolute;
    right: 0;
    top: calc(50% - 15px);
    width: 30px;
    height: 30px;
    border: 1px solid var(--line);
    border-radius: 50%;
    background: linear-gradient(var(--stone-top), var(--stone));
    box-shadow: var(--lift-stone);
  }
  .assumptions > summary::after {
    content: '';
    position: absolute;
    right: 11px;
    top: calc(50% - 6px);
    width: 8px;
    height: 8px;
    border-right: 2px solid var(--ink);
    border-bottom: 2px solid var(--ink);
    transform: rotate(45deg);
    transition: transform 0.15s ease;
  }
  .assumptions > summary:hover::before {
    box-shadow: var(--lift-high);
  }
  .assumptions > summary:hover h2 {
    text-decoration: underline;
    text-decoration-thickness: 1px;
    text-underline-offset: 0.2em;
  }
  .assumptions[open] > summary::before {
    background: var(--well);
    box-shadow: var(--sink);
  }
  .assumptions[open] > summary::after {
    transform: translateY(4px) rotate(-135deg);
  }
  .line {
    color: var(--muted);
    font-size: 0.92rem;
  }
  .groups {
    padding-bottom: 20px;
  }
  @media (max-width: 719px) {
    .assumptions > summary {
      flex-direction: column;
      align-items: flex-start;
      justify-content: center;
      gap: 0;
      padding-block: 4px 8px;
    }
    .line {
      line-height: 1.4;
      font-size: 0.82rem;
    }
  }
  @media (min-width: 720px) {
    .assumptions {
      margin-inline: 16px;
      padding-inline: 12px;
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
    flex: none;
    font-size: 1rem;
    margin: 0;
  }
</style>
