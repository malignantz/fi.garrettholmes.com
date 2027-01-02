<!-- The header strip: the site's name, its three pages, the plans menu (calculator only) and the colour switch. -->
<script lang="ts">
  import { SITE_NAME } from '../site';
  import ThemeSwitch from './ThemeSwitch.svelte';
  import type { Snippet } from 'svelte';

  type Page = 'calculator' | 'vista' | 'methodology';
  interface Props {
    page?: Page;
    /** The saved-plans menu (calculator only). */
    plans?: Snippet;
  }
  let { page = 'calculator', plans }: Props = $props();

  const home = $derived(page === 'calculator' ? './' : '../');
  const LINKS: { page: Page; path: string; label: string }[] = [
    { page: 'calculator', path: '', label: 'Calculator' },
    { page: 'vista', path: 'vista/', label: 'VISTA' },
    { page: 'methodology', path: 'methodology/', label: 'Methodology' },
  ];
</script>

<header class="site-header">
  <div class="page header-inner">
    <a class="brand" href={home}>{SITE_NAME}</a>
    <nav class="header-links no-print" aria-label="Site">
      {#each LINKS as l (l.page)}
        <a class="header-button" href={`${home}${l.path}`} aria-current={page === l.page ? 'page' : undefined}>{l.label}</a>
      {/each}
      {#if plans}<div class="plans-slot">{@render plans()}</div>{/if}
      <ThemeSwitch />
    </nav>
  </div>
</header>

<style>
  .header-inner {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 8px 20px;
    padding-top: 8px;
    padding-bottom: 8px;
  }
  .brand {
    font-weight: 740;
    font-size: 1.35rem;
    font-variation-settings: 'FLAR' 100;
    text-decoration: none;
    letter-spacing: -0.02em;
    min-height: 44px;
    display: inline-flex;
    align-items: center;
    margin-right: auto;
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
    text-decoration-thickness: 2px;
    text-underline-offset: 0.3em;
  }
  .header-links :global(a.header-button:hover) {
    text-decoration-color: currentColor;
  }
  .header-links :global([aria-current]) {
    font-weight: 700;
    text-decoration-color: var(--glaze);
    text-decoration-thickness: 4px;
  }
  .plans-slot {
    display: inline-flex;
    align-items: center;
    min-height: 44px;
  }
  /* Phones: the colours sit beside the name, so the links and the plan fit on one row. */
  @media (max-width: 719px) {
    .header-inner {
      position: relative;
      gap: 7px 10px;
    }
    .header-links {
      gap: 4px 13px;
    }
    .header-links :global(.plans-trigger) {
      padding-inline: 11px;
    }
    .header-links :global(.theme-switch) {
      position: absolute;
      top: 5px;
      right: var(--gutter);
    }
  }
  @media (max-width: 379px) {
    .header-links {
      gap: 4px 10px;
    }
    .header-links :global(a.header-button) {
      padding: 0;
      font-size: 0.86rem;
    }
    .header-links :global(.plans-trigger) {
      padding-inline: 9px;
    }
  }
  @media (min-width: 720px) {
    .brand {
      margin-right: 8px;
    }
    .header-links {
      margin-left: auto;
    }
  }
</style>
