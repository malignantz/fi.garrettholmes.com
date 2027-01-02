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
  /* The window below opens up into the tab that is chosen; the others are caps to press. */
  .tabs {
    position: relative;
    z-index: 1;
    display: flex;
    gap: 7px;
    overflow-x: auto;
    scrollbar-width: none;
    padding: 4px 14px 0;
    margin-bottom: -1px;
  }
  .tabs button {
    flex: none;
    min-height: 44px;
    margin-bottom: 7px;
    padding: 0 15px;
    border: 0;
    border-radius: var(--radius);
    background: linear-gradient(var(--cap-hi), var(--cap) 60%);
    box-shadow: var(--raised);
    font-size: 0.97rem;
    font-weight: 500;
    cursor: pointer;
    white-space: nowrap;
  }
  .tabs button:hover {
    background: var(--cap-hover);
    transform: translateY(1px);
    box-shadow: var(--raised-hover);
  }
  .tabs button:active {
    transform: translateY(var(--travel));
    box-shadow: var(--down);
  }
  .tabs button[aria-selected='true'],
  .tabs button[aria-selected='true']:hover,
  .tabs button[aria-selected='true']:active {
    margin-bottom: 0;
    padding-bottom: 5px;
    border-radius: 8px 8px 0 0;
    background: linear-gradient(var(--shade-soft), transparent 7px), var(--window);
    box-shadow: inset 1px 1px 0 var(--line), inset -1px 0 0 var(--line);
    transform: none;
  }
  .tabs button:focus-visible {
    outline: 3px solid var(--focus);
    outline-offset: -4px;
  }
  /* A short panel still fills the screen, so changing tabs never pulls the page up. */
  .panel:not([hidden]) {
    min-height: 100vh;
    padding: 0 14px;
    border-radius: 8px;
    background: var(--window);
    box-shadow: inset 0 0 0 1px var(--line), 0 1px 0 var(--lit);
  }
  @media (min-width: 720px) {
    .panel:not([hidden]) {
      padding: 0 28px;
    }
  }
  @media (max-width: 719px) {
    .tabs {
      margin-inline: calc(-1 * var(--gutter));
      padding-inline: calc(var(--gutter) + 10px);
    }
  }
  /* On the white of the window a slot is cut less deep. */
  .panel :global(.segmented) {
    background: color-mix(in srgb, var(--well) 45%, var(--window));
  }
  .panel :global(.section:first-child) {
    border-top: 0;
    padding-top: 1.25rem;
  }
</style>
