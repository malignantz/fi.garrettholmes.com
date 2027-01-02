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
      class="panel sheet"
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
  /* Folder tabs: the open one is part of the sheet below, the others stand behind it. */
  .tabs {
    position: relative;
    z-index: 1;
    display: flex;
    gap: 3px;
    margin-inline: calc(var(--gutter) * -1);
    padding: 8px var(--gutter) 0;
    overflow-x: auto;
    scrollbar-width: none;
  }
  .tabs button {
    flex: none;
    min-height: 44px;
    margin-top: 4px;
    padding: 0 17px;
    border: 0;
    border-radius: 11px 11px 0 0;
    background: var(--drawer);
    box-shadow:
      inset 0 1px 0 color-mix(in srgb, var(--cap) 60%, transparent),
      inset 0 -7px 8px -6px var(--edge);
    font-size: 0.95rem;
    font-weight: 600;
    cursor: pointer;
    white-space: nowrap;
    transition:
      margin 0.16s ease,
      background-color 0.16s ease;
  }
  .tabs button:hover {
    margin-top: 1px;
    min-height: 47px;
    color: var(--accent);
  }
  .tabs button:active {
    margin-top: 3px;
    min-height: 45px;
  }
  .tabs button[aria-selected='true'] {
    margin-top: 0;
    min-height: 48px;
    background: var(--paper);
    box-shadow:
      inset 0 3px 0 var(--accent),
      0 -5px 10px -5px var(--edge);
    color: var(--accent);
    font-weight: 700;
  }
  .tabs button:focus-visible {
    outline: 3px solid var(--focus);
    outline-offset: -5px;
  }
  .panel {
    border-radius: 0 var(--r-sheet) var(--r-sheet) var(--r-sheet);
  }
  @media (min-width: 720px) {
    .tabs {
      margin-inline: 0;
      padding-inline: 0;
    }
  }
  /* Closed ones stay in the page for find-in-page, and take no room. */
  .panel[hidden] {
    padding-block: 0;
    box-shadow: none;
  }
  /* A short panel still fills the screen, so changing tabs never pulls the page up. */
  .panel:not([hidden]) {
    min-height: calc(100vh - 32px);
  }
  .panel :global(.section:first-child) {
    border-top: 0;
    padding-top: 0.25rem;
  }
</style>
