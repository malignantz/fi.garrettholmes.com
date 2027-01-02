<!--
  The detail under the picture, one question at a time. Every panel stays in the page: a closed one is
  hidden "until found", so the browser's own find-in-page can still reach it and opens its tab.
-->
<script lang="ts">
  import { tick } from 'svelte';
  import { openPanel, shownPanels, view } from '../sections/parts/shared.svelte';
  import type { PanelId } from '../sections/parts/shared.svelte';
  import Working from '../sections/Working.svelte';
  import Projection from '../sections/Projection.svelte';
  import Balance from '../sections/Balance.svelte';
  import Risk from '../sections/Risk.svelte';
  import Replay from '../sections/Replay.svelte';
  import Compare from '../sections/Compare.svelte';
  import FloorSolver from '../sections/FloorSolver.svelte';
  import Sensitivity from '../sections/Sensitivity.svelte';
  import TakeAway from '../sections/TakeAway.svelte';
  import Limits from '../sections/Limits.svelte';

  const panels = $derived(shownPanels());
  const open = $derived(openPanel());
  let list: HTMLElement | undefined = $state();

  function key(e: KeyboardEvent): void {
    const i = panels.findIndex((p) => p.id === open);
    const n = panels.length;
    const to = { ArrowRight: (i + 1) % n, ArrowLeft: (i + n - 1) % n, Home: 0, End: n - 1 }[e.key];
    if (to === undefined) return;
    e.preventDefault();
    view.panel = panels[to].id;
    void tick().then(() => list?.querySelector<HTMLElement>('[aria-selected="true"]')?.focus());
  }

  // Keep the open tab in sight in the scrolling row on phones, without moving the page.
  $effect(() => {
    void open;
    const tab = list?.querySelector<HTMLElement>('[aria-selected="true"]');
    if (list && tab) list.scrollLeft = tab.offsetLeft - (list.clientWidth - tab.offsetWidth) / 2;
  });
</script>

{#snippet content(id: PanelId)}
  {#if id === 'ranges'}<Projection />
  {:else if id === 'portfolio'}<Balance />
  {:else if id === 'bad-years'}<Risk /><Replay />
  {:else if id === 'rules'}<Compare />
  {:else if id === 'the-working'}<Working /><FloorSolver /><Sensitivity />
  {:else if id === 'blind-spots'}<Limits />
  {:else}<TakeAway />{/if}
{/snippet}

<div class="panels">
  <div class="tabs" role="tablist" tabindex="-1" aria-label="More about this plan" bind:this={list} onkeydown={key}>
    {#each panels as p (p.id)}
      <button
        type="button"
        role="tab"
        id={`tab-${p.id}`}
        aria-controls={`panel-${p.id}`}
        aria-selected={open === p.id}
        tabindex={open === p.id ? 0 : -1}
        onclick={() => (view.panel = p.id)}>{p.label}</button
      >
    {/each}
  </div>
  {#each panels as p (p.id)}
    <div
      class="panel"
      role="tabpanel"
      id={`panel-${p.id}`}
      aria-labelledby={`tab-${p.id}`}
      hidden={open === p.id ? false : 'until-found'}
      onbeforematch={() => (view.panel = p.id)}
    >
      {@render content(p.id)}
    </div>
  {/each}
</div>

<style>
  .tabs {
    position: relative;
    display: flex;
    gap: 4px;
    overflow-x: auto;
    scrollbar-width: none;
    border-bottom: 2px solid var(--ink);
  }
  .tabs button {
    flex: none;
    min-height: 46px;
    padding: 0 14px;
    border: 1px solid var(--line);
    border-bottom: 0;
    border-radius: var(--radius) var(--radius) 0 0;
    background: var(--surface);
    font-size: 0.95rem;
    cursor: pointer;
    white-space: nowrap;
  }
  .tabs button:hover {
    background: var(--wash);
  }
  .tabs button[aria-selected='true'] {
    background: var(--ink);
    border-color: var(--ink);
    color: var(--paper);
    font-weight: 600;
  }
  .tabs button:focus-visible {
    outline: 3px solid var(--focus);
    outline-offset: -4px;
  }
  /* A short panel still fills the screen, so changing tabs never pulls the page up. */
  .panel:not([hidden]) {
    min-height: 100vh;
  }
  .panel :global(.section:first-child) {
    border-top: 0;
    padding-top: 1.5rem;
  }
</style>
