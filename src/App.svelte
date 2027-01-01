<script lang="ts">
  import { onMount } from 'svelte';
  import { app } from './lib/state/app.svelte';
  import Header from './lib/header/Header.svelte';
  import PlansMenu from './lib/header/PlansMenu.svelte';
  import Footer from './lib/Footer.svelte';
  import Hero from './lib/hero/Hero.svelte';
  import Dials from './lib/bench/Dials.svelte';
  import Stage from './lib/bench/Stage.svelte';
  import Panels from './lib/bench/Panels.svelte';
  import { openSection } from './lib/sections/parts/shared.svelte';
  import JanuaryPanel from './lib/january/JanuaryPanel.svelte';
  import Assumptions from './lib/assumptions/Assumptions.svelte';
  import Notice from './lib/ui/Notice.svelte';
  import PrintSummary from './lib/print/PrintSummary.svelte';

  app.start();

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

  /**
   * A link to a section opens the panel it is in first. A link to an input opens the disclosures
   * around it, and the back button returns to the link, wherever it has moved to.
   */
  let cameFrom: Element | null = null;
  function followAnchor(e: MouseEvent): void {
    const a = (e.target as Element | null)?.closest?.('a[href^="#"]');
    const id = a?.getAttribute('href')?.slice(1);
    const to = id ? document.getElementById(id) : null;
    if (!a || !id || !to) return;
    if (to.closest('[role="tabpanel"]')) {
      e.preventDefault();
      void openSection(id);
      return;
    }
    const shut = to.closest('details');
    if (!shut) return;
    for (let d: HTMLDetailsElement | null = shut; d; d = d.parentElement?.closest('details') ?? null) d.open = true;
    cameFrom = a;
    // back() does the scrolling, so the browser must not also do it.
    history.scrollRestoration = 'manual';
  }
  function back(): void {
    if (!cameFrom || location.hash === cameFrom.getAttribute('href')) return;
    const a = cameFrom;
    cameFrom = null;
    history.scrollRestoration = 'auto';
    setTimeout(() => a.scrollIntoView({ block: 'center' }), 50);
  }
</script>

<svelte:document onclick={followAnchor} />
<svelte:window onpopstate={back} />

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

  <div class="bench">
    <div class="rail">
      <Dials />
      <Assumptions />
    </div>
    <div class="work">
      <Hero />
      {#if app.mode === 'january'}<div class="january-slot"><JanuaryPanel /></div>{/if}
      <Stage />
      <Panels />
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
  /* Phones: the answer, the main controls, then the picture. */
  .bench {
    display: flex;
    flex-direction: column;
    padding-top: 14px;
  }
  .rail,
  .work {
    display: contents;
  }
  .work > :global(.answer) {
    order: -1;
  }
  @media (min-width: 960px) {
    .bench {
      display: grid;
      grid-template-columns: 320px minmax(0, 1fr);
      gap: 48px;
      align-items: start;
      padding-top: 22px;
    }
    .rail {
      display: block;
      position: sticky;
      top: 16px;
      max-height: calc(100vh - 32px);
      overflow-y: auto;
      overscroll-behavior: contain;
      scrollbar-width: thin;
      padding: 0 8px 24px 2px;
    }
    .work {
      display: block;
      min-width: 0;
    }
  }
</style>
