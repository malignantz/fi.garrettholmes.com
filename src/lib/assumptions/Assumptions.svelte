<!--
  Every other input group, each closed line showing its current value. On phones the whole list sits
  behind one line, so that the picture stays close to the main controls.
-->
<script lang="ts">
  import { onMount } from 'svelte';
  import People from './People.svelte';
  import PortfolioReturn from './PortfolioReturn.svelte';
  import FloorSpending from './FloorSpending.svelte';
  import SocialSecurity from './SocialSecurity.svelte';
  import OtherIncome from './OtherIncome.svelte';
  import OneOffs from './OneOffs.svelte';
  import Taxes from './Taxes.svelte';
  import Stress from './Stress.svelte';

  let open = $state(true);
  onMount(() => {
    const wide = matchMedia('(min-width: 960px)');
    const follow = () => (open = wide.matches);
    follow();
    wide.addEventListener('change', follow);
    return () => wide.removeEventListener('change', follow);
  });
</script>

<details class="assumptions" bind:open>
  <summary><h2>More assumptions</h2></summary>
  <p class="assumptions-lead">Filled in with sensible defaults. Open a line to change it.</p>
  <People />
  <PortfolioReturn />
  <FloorSpending />
  <SocialSecurity />
  <OtherIncome />
  <OneOffs />
  <Taxes />
  <Stress />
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
  h2 {
    font-family: var(--sans);
    font-size: 1rem;
    font-weight: 700;
    margin: 0;
  }
</style>
