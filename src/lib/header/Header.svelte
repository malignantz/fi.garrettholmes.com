<!--
  The header strip. On the calculator it carries the Explore / January switch and the plans menu;
  on other pages (page="methodology") only the name, the links and the colour switch.
-->
<script lang="ts">
  import { SITE_NAME } from '../site';
  import ThemeSwitch from './ThemeSwitch.svelte';
  import type { Snippet } from 'svelte';
  import type { Mode } from '../persist/storage';

  interface Props {
    page?: 'calculator' | 'methodology';
    mode?: Mode;
    onmode?: (m: Mode) => void;
    /** The saved-plans menu (calculator only). */
    plans?: Snippet;
  }
  let { page = 'calculator', mode = 'explore', onmode, plans }: Props = $props();

  const home = $derived(page === 'calculator' ? './' : '../');
  const methodology = $derived(page === 'calculator' ? 'methodology/' : './');
  const explain: Record<Mode, string> = {
    explore: 'Explore: try the rule with any numbers, as if starting this year.',
    january: 'January check-in: enter this year’s balance and last year’s figures to get this year’s numbers.',
  };
</script>

<header class="site-header">
  <div class="page header-inner">
    <a class="brand" href={home}>{SITE_NAME}</a>
    {#if page === 'calculator' && onmode}
      <fieldset class="mode no-print" aria-describedby="mode-explain">
        <legend class="sr-only">Mode</legend>
        {#each ['explore', 'january'] as const as m (m)}
          <label class={['mode-option', { checked: mode === m }]}>
            <input type="radio" name="mode" value={m} checked={mode === m} onchange={() => onmode?.(m)} />
            <span>{m === 'explore' ? 'Explore' : 'January check-in'}</span>
          </label>
        {/each}
      </fieldset>
    {/if}
    <nav class="header-links no-print" aria-label="Site">
      {#if plans}<div class="plans-slot">{@render plans()}</div>{/if}
      {#if page === 'calculator'}
        <a class="header-button" href={methodology}>Methodology</a>
      {:else}
        <a class="header-button" href={home}>Calculator</a>
      {/if}
      <ThemeSwitch />
    </nav>
  </div>
  {#if page === 'calculator' && onmode}
    <p class="page mode-explain no-print" id="mode-explain">{explain[mode]}</p>
  {/if}
</header>

<style>
  .site-header {
    border-bottom: 1px solid var(--rule);
  }
  .header-inner {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 8px 20px;
    padding-top: 10px;
    padding-bottom: 10px;
  }
  .brand {
    font-family: var(--serif);
    font-weight: 650;
    font-size: 1.3rem;
    font-variation-settings: 'opsz' 36;
    text-decoration: none;
    letter-spacing: -0.01em;
    min-height: 44px;
    display: inline-flex;
    align-items: center;
    margin-right: auto;
  }
  .mode {
    display: inline-flex;
    margin: 0;
    padding: 0;
    min-width: 0;
    border: 1px solid var(--line);
    border-radius: var(--radius);
    background: var(--surface);
    order: 3;
    flex: 1 1 100%;
  }
  .mode-option {
    flex: 1;
    position: relative;
    display: inline-flex;
    align-items: center;
    justify-content: center;
    min-height: 44px;
    padding: 0 14px;
    cursor: pointer;
    font-size: 0.92rem;
    white-space: nowrap;
  }
  .mode-option input {
    position: absolute;
    inset: 0;
    margin: 0;
    opacity: 0;
    cursor: pointer;
  }
  .mode-option:has(input:focus-visible) {
    outline: 3px solid var(--focus);
    outline-offset: -3px;
  }
  .mode-option + .mode-option {
    border-left: 1px solid var(--line);
  }
  .mode-option.checked {
    background: var(--ink);
    color: var(--paper);
    font-weight: 600;
  }
  .header-links {
    display: flex;
    align-items: center;
    gap: 4px 14px;
    flex-wrap: wrap;
  }
  .header-links :global(.header-button) {
    display: inline-flex;
    align-items: center;
    gap: 0.35em;
    min-height: 44px;
    padding: 0 2px;
    border: 0;
    background: none;
    cursor: pointer;
    font-size: 0.92rem;
    text-decoration: underline;
    text-decoration-color: var(--line);
    text-underline-offset: 0.2em;
  }
  .plans-slot {
    display: inline-flex;
    align-items: center;
    min-height: 44px;
  }
  .mode-explain {
    font-size: 0.85rem;
    color: var(--muted);
    margin: 0 auto;
    padding-bottom: 10px;
  }
  @media (min-width: 720px) {
    .mode {
      order: 0;
      flex: 0 0 auto;
    }
    .brand {
      margin-right: 8px;
    }
    .header-links {
      margin-left: auto;
    }
  }
</style>
