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
  /* Seven sheets, one behind the other; the open one comes to the front and joins its page. */
  /* A short panel still fills the screen, so changing tabs never pulls the page up. */
  .panels {
    min-height: 100vh;
  }
  .tabs {
    position: relative;
    z-index: 1;
    display: flex;
    align-items: flex-end;
    overflow-x: auto;
    scrollbar-width: none;
    padding: 10px 14px 0;
    margin-inline: calc(var(--gutter) * -1);
    padding-inline: calc(var(--gutter) + 14px);
  }
  .tabs button {
    position: relative;
    flex: none;
    min-height: 46px;
    padding: 0 16px;
    border: 1px solid var(--line);
    border-bottom: 0;
    border-radius: 14px 14px 0 0;
    background: linear-gradient(var(--hill-far), var(--hill-mid));
    box-shadow: inset 0 1px 0 var(--lit);
    font-size: 0.95rem;
    font-weight: 600;
    cursor: pointer;
    white-space: nowrap;
    transition: min-height 0.12s ease;
  }
  .tabs button + button {
    margin-left: -1px;
  }
  .tabs button:hover {
    background: var(--hill-far);
    min-height: 50px;
  }
  .tabs button:active {
    min-height: 44px;
  }
  .tabs button[aria-selected='true'] {
    z-index: 1;
    min-height: 54px;
    padding-inline: 20px;
    background: var(--surface);
    border-color: transparent;
    box-shadow:
      inset 0 1px 0 var(--lit),
      0 -4px 12px -3px rgba(14, 42, 58, 0.3);
    font-weight: 700;
  }
  .tabs button:focus-visible {
    outline: 3px solid var(--focus);
    outline-offset: -5px;
  }
  .panel:not([hidden]) {
    --paper: var(--surface);
    padding: 0 16px 20px;
    border-radius: 22px;
    background: var(--surface);
    box-shadow: var(--lift-sheet);
  }
  .panel :global(.section:first-child) {
    border-top: 0;
    padding-top: 1.5rem;
  }
  @media (min-width: 720px) {
    .panel:not([hidden]) {
      padding-inline: 28px;
    }
  }
</style>
