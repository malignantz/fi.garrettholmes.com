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
    padding-top: 10px;
    padding-bottom: 10px;
  }
  .brand {
    font-family: var(--display);
    font-weight: 740;
    font-stretch: 112%;
    font-size: 1.15rem;
    text-decoration: none;
    letter-spacing: -0.025em;
    min-height: 44px;
    display: inline-flex;
    align-items: center;
    margin-right: auto;
  }
  .header-links {
    display: flex;
    align-items: center;
    gap: 4px 6px;
    flex-wrap: wrap;
  }
  .header-links :global(.header-button) {
    display: inline-flex;
    align-items: center;
    gap: 0.35em;
    min-height: 44px;
    padding: 0 12px;
    border: 1px solid transparent;
    border-radius: 14px;
    background: none;
    cursor: pointer;
    font-size: 0.92rem;
    font-weight: 600;
    text-decoration: none;
  }
  .header-links :global(a.header-button:hover) {
    text-decoration: underline;
    text-decoration-thickness: 2px;
    text-underline-offset: 0.35em;
  }
  /* You are here: the place is pressed into the page. */
  .header-links :global([aria-current]) {
    background: color-mix(in srgb, var(--crest) 24%, transparent);
    box-shadow: var(--sink);
  }
  .plans-slot {
    display: inline-flex;
    align-items: center;
    min-height: 44px;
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
