<script lang="ts">
  import { onMount } from 'svelte';
  import { app } from './lib/state/app.svelte';
  import Header from './lib/header/Header.svelte';
  import PlansMenu from './lib/header/PlansMenu.svelte';
  import Footer from './lib/Footer.svelte';
  import Hero from './lib/hero/Hero.svelte';
  import JanuaryPanel from './lib/january/JanuaryPanel.svelte';
  import Assumptions from './lib/assumptions/Assumptions.svelte';
  import Notice from './lib/ui/Notice.svelte';
  import Working from './lib/sections/Working.svelte';
  import Projection from './lib/sections/Projection.svelte';
  import Balance from './lib/sections/Balance.svelte';
  import Risk from './lib/sections/Risk.svelte';
  import Replay from './lib/sections/Replay.svelte';
  import Compare from './lib/sections/Compare.svelte';
  import FloorSolver from './lib/sections/FloorSolver.svelte';
  import Sensitivity from './lib/sections/Sensitivity.svelte';
  import TakeAway from './lib/sections/TakeAway.svelte';
  import Limits from './lib/sections/Limits.svelte';
  import View from './lib/views/View.svelte';
  import ViewNav from './lib/views/ViewNav.svelte';
  import { watchLinks } from './lib/views/views.svelte';
  import PrintSummary from './lib/print/PrintSummary.svelte';

  app.start();
  onMount(watchLinks);

  let printing = $state(false);
  onMount(() => {
    const before = () => (printing = true);
    const after = () => (printing = false);
    window.addEventListener('beforeprint', before);
    window.addEventListener('afterprint', after);
    return () => {
      window.removeEventListener('beforeprint', before);
      window.removeEventListener('afterprint', after);
    };
  });
</script>

<a class="skip-link" href="#answer">Skip to the answer</a>

<Header mode={app.mode} onmode={(m) => app.setMode(m)}>
  {#snippet plans()}<PlansMenu />{/snippet}
</Header>

<main class="page" id="main">
  {#if app.storageNote || app.notices.length > 0}
    <div class="page-notices no-print">
      {#if app.storageNote}<Notice level="caution">{app.storageNote}</Notice>{/if}
      {#each app.notices as n, i (i)}
        <Notice level={n.level} ondismiss={() => app.dismissNotice(i)}>{n.text}{#if n.link}{' '}<a href={n.link.href} rel="noopener noreferrer">{n.link.label}</a>{/if}</Notice>
      {/each}
    </div>
  {/if}

  <Hero />

  {#if app.mode === 'january'}
    <JanuaryPanel />
  {/if}

  <div class="layout">
    <Assumptions />
    <div class="results">
      <ViewNav />
      <View id="ahead">
        <Projection />
        <Balance />
      </View>
      <View id="record">
        <Risk />
        <Replay />
      </View>
      <View id="rules">
        <Compare />
      </View>
      <View id="levers">
        <Sensitivity />
        <FloorSolver />
      </View>
      <View id="working">
        <Working />
        <Limits />
        <TakeAway />
      </View>
    </div>
  </div>
</main>

<Footer />

{#if printing}
  <div class="print-only"><PrintSummary /></div>
{/if}

<style>
  .page-notices {
    padding-top: 16px;
  }
</style>
