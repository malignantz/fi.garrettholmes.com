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
    <a class="brand" href={home}><span class="mark" aria-hidden="true"></span>{SITE_NAME}</a>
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
    gap: 4px 20px;
    padding-top: 10px;
    padding-bottom: 10px;
  }
  .brand {
    font-family: var(--display);
    font-weight: 700;
    font-size: 1.35rem;
    text-decoration: none;
    letter-spacing: -0.02em;
    min-height: 44px;
    display: inline-flex;
    align-items: center;
    gap: 11px;
    margin-right: auto;
  }
  /* Bonus on base, as on the page's own tab icon. */
  .mark {
    width: 26px;
    height: 26px;
    border-radius: 7px;
    background:
      linear-gradient(var(--on-field), var(--on-field)) 50% 19px / 16px 8px no-repeat,
      linear-gradient(#f0a63c, #f0a63c) 50% 6px / 16px 5px no-repeat,
      var(--field);
    background-size:
      16px 7px,
      16px 5px,
      auto;
    background-position:
      5px 13px,
      5px 6px,
      0 0;
    box-shadow: var(--lift-solid);
  }
  .header-links {
    display: flex;
    align-items: center;
    gap: 4px 18px;
    flex-wrap: wrap;
  }
  .header-links > a {
    position: relative;
    display: inline-flex;
    align-items: center;
    min-height: 44px;
    font-size: 0.95rem;
    font-weight: 600;
    text-decoration: none;
  }
  .header-links > a::after {
    content: '';
    position: absolute;
    inset: auto 0 7px;
    height: 3px;
    border-radius: 2px;
    background: var(--accent);
    transform: scaleX(0);
    transform-origin: left;
    transition: transform 0.16s ease-out;
  }
  .header-links > a:hover::after {
    transform: scaleX(0.4);
  }
  .header-links > [aria-current] {
    color: var(--accent);
  }
  .header-links > [aria-current]::after {
    transform: none;
  }
  .plans-slot {
    display: inline-flex;
    align-items: center;
    min-height: 44px;
  }
  @media (max-width: 719px) {
    .header-inner {
      position: relative;
      padding-bottom: 6px;
    }
    /* The colour switch sits beside the name. */
    .header-links > :global(.theme-switch) {
      position: absolute;
      top: 10px;
      right: var(--gutter);
    }
    .brand {
      font-size: clamp(1.1rem, 5.4vw, 1.35rem);
      gap: 9px;
    }
    .header-links {
      justify-content: space-between;
      width: 100%;
      column-gap: 6px;
      flex-wrap: nowrap;
    }
    .header-links > a {
      font-size: clamp(0.84rem, 4vw, 0.95rem);
    }
  }
</style>
