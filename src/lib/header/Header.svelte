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
  .site-header {
    background: linear-gradient(var(--case-top), var(--case));
    border-bottom: 1px solid var(--line);
    box-shadow: 0 1px 0 var(--lit);
  }
  .header-inner {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 8px 20px;
    padding-top: 8px;
    padding-bottom: 8px;
  }
  .brand {
    font-weight: 600;
    font-size: 1.35rem;
    text-decoration: none;
    min-height: 44px;
    display: inline-flex;
    align-items: center;
    margin-right: auto;
  }
  .header-links {
    display: flex;
    align-items: center;
    gap: 4px 16px;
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
    font-size: 0.97rem;
    font-weight: 500;
    text-decoration: none;
  }
  .header-links :global(a.header-button) {
    position: relative;
  }
  /* The page you are on has its marker filled in, like the band chosen on a receiver. */
  .header-links :global(a.header-button::after) {
    content: '';
    position: absolute;
    left: 2px;
    right: 2px;
    bottom: 5px;
    height: 4px;
    border-radius: 2px;
  }
  .header-links :global(a.header-button:hover::after) {
    box-shadow: inset 0 0 0 1px var(--line);
  }
  .header-links :global(a.header-button[aria-current]::after) {
    background: var(--on);
  }
  .plans-slot {
    display: inline-flex;
    align-items: center;
    min-height: 44px;
  }
  /* On a phone the plans key sits in the corner beside the name, so the header is two rows. */
  @media (max-width: 719px) {
    .header-inner {
      position: relative;
      gap: 0 20px;
      padding-top: 4px;
    }
    .brand {
      font-size: 1.2rem;
    }
    .header-links {
      width: 100%;
      justify-content: space-between;
      gap: 0 8px;
    }
    .header-links :global(a.header-button) {
      font-size: 0.92rem;
    }
    .plans-slot {
      position: absolute;
      top: 4px;
      right: var(--gutter);
    }
  }
  @media (max-width: 399px) {
    .header-links :global(.theme-switch .muted) {
      display: none;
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
