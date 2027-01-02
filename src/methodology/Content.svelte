<!--
  The methodology page: the page a sceptical reader uses to decide whether to trust the tool.
  One h1, here. Each section is its own component under ./sections; every computed number comes
  from ./numbers.ts (the engine on the default plan), every quoted one from a docs/research file.
-->
<script lang="ts">
  import { onMount } from 'svelte';
  import About from './sections/About.svelte';
  import Rule from './sections/Rule.svelte';
  import Returns from './sections/Returns.svelte';
  import Data from './sections/Data.svelte';
  import Backtest from './sections/Backtest.svelte';
  import Checks from './sections/Checks.svelte';
  import Comparison from './sections/Comparison.svelte';
  import Research from './sections/Research.svelte';
  import SocialSecurity from './sections/SocialSecurity.svelte';
  import Testing from './sections/Testing.svelte';
  import Limits from './sections/Limits.svelte';
  import Licences from './sections/Licences.svelte';
  import Changes from './sections/Changes.svelte';
  import { workedExample } from './numbers';

  const ex = workedExample(new Date().getFullYear());

  let doc: HTMLElement;
  let allOpen = $state(false);
  const sections = () => [...doc.querySelectorAll<HTMLDetailsElement>('.m-fold')];
  function toggleAll(): void {
    allOpen = !allOpen;
    for (const d of sections()) d.open = allOpen;
  }

  /** Sections start closed, so a link to one, or to something inside one, has to open it. */
  function reveal(id: string): void {
    const to = id ? document.getElementById(id) : null;
    if (!to || !doc.contains(to)) return;
    const inner = to.matches('.m-section') ? to.querySelector<HTMLDetailsElement>('.m-fold') : to.closest('details');
    for (let d: HTMLDetailsElement | null = inner; d; d = d.parentElement?.closest('details') ?? null) d.open = true;
    to.scrollIntoView();
  }
  const fromHash = () => reveal(location.hash.slice(1));
  /** Choosing a link to the address already shown sends no hashchange. */
  function followAnchor(e: MouseEvent): void {
    const href = (e.target as Element | null)?.closest?.('a[href^="#"]')?.getAttribute('href');
    if (href && href === location.hash) reveal(href.slice(1));
  }

  /** Paper has no clicks: print every section, then put them back as they were. */
  let shut: HTMLDetailsElement[] = [];
  function beforePrint(): void {
    shut = [...doc.querySelectorAll('details')].filter((d) => !d.open);
    for (const d of shut) d.open = true;
  }
  function afterPrint(): void {
    for (const d of shut) d.open = false;
    shut = [];
  }
  onMount(fromHash);
</script>

<svelte:window onhashchange={fromHash} onbeforeprint={beforePrint} onafterprint={afterPrint} />
<svelte:document onclick={followAnchor} />

<article class="m-doc sheet" bind:this={doc}>
  <header class="m-head">
    <h1 class="m-title">How this calculator works</h1>
    <p class="m-lead">The rule, the data, what was tested and what did not hold up.</p>
    <button type="button" class="button button-quiet no-print" onclick={toggleAll}>{allOpen ? 'Close all' : 'Open all'}</button>
  </header>

  <About />
  <Rule {ex} />
  <Returns {ex} />
  <Data />
  <Backtest {ex} />
  <Checks />
  <Comparison />
  <Research {ex} />
  <SocialSecurity {ex} />
  <Testing />
  <Limits />
  <Licences />
  <Changes />
</article>

<style>
  .m-doc {
    --m-measure: 70ch;
    padding-top: 28px;
  }
  @media (min-width: 720px) {
    .m-doc {
      padding: 40px 56px 44px;
    }
  }
  .m-head {
    max-width: var(--m-measure);
  }
  .m-title {
    font-size: clamp(2rem, 1.4rem + 2.5vw, 3rem);
    margin-bottom: 0.5rem;
  }
  .m-lead {
    font-size: 1.1rem;
    color: var(--muted);
    margin-top: 0;
  }
  /* Shared by every section component. */
  .m-head {
    margin-bottom: 1.5rem;
  }
  .m-doc :global(.m-section) {
    border-top: 1px solid var(--rule);
    scroll-margin-top: 1rem;
  }
  .m-doc :global(.m-fold > summary) {
    cursor: pointer;
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 1rem;
    min-height: 56px;
    padding: 0.6rem 0;
  }
  .m-doc :global(.m-fold > summary::-webkit-details-marker) {
    display: none;
  }
  .m-doc :global(.m-fold > summary::after) {
    content: '+';
    flex: none;
    font-family: var(--sans);
    font-size: 1.5rem;
    line-height: 1;
    color: var(--accent);
  }
  .m-doc :global(.m-fold[open] > summary::after) {
    content: '−';
  }
  .m-doc :global(.m-fold > summary:hover h2) {
    color: var(--accent);
  }
  .m-doc :global(.m-fold[open]) {
    padding-bottom: 2rem;
  }
  .m-doc :global(.m-fold > summary h2) {
    font-size: clamp(1.15rem, 1.05rem + 0.5vw, 1.4rem);
    margin: 0;
  }
  .m-doc :global(h3) {
    font-size: 1.2rem;
    margin: 1.75rem 0 0.5rem;
  }
  .m-doc :global(h4) {
    font-size: 1.05rem;
    font-weight: 700;
    margin: 1.25rem 0 0.4rem;
  }
  .m-doc :global(p),
  .m-doc :global(ul),
  .m-doc :global(ol),
  .m-doc :global(dl),
  .m-doc :global(blockquote) {
    max-width: var(--m-measure);
  }
  .m-doc :global(li) {
    margin-bottom: 0.35rem;
  }
  .m-doc :global(.formula) {
    max-width: var(--m-measure);
    overflow-x: auto;
    background: var(--surface);
    box-shadow: var(--sink);
    border-radius: var(--radius);
    padding: 12px 14px;
    margin: 0.75rem 0 1rem;
    font-family: ui-monospace, 'SF Mono', Menlo, Consolas, 'Liberation Mono', monospace;
    font-size: 0.85rem;
    line-height: 1.6;
    white-space: pre;
    font-variant-numeric: tabular-nums lining-nums;
  }
  .m-doc :global(code) {
    font-family: ui-monospace, 'SF Mono', Menlo, Consolas, 'Liberation Mono', monospace;
    font-size: 0.88em;
    background: var(--wash);
    padding: 0 0.2em;
    border-radius: 4px;
  }
  .m-doc :global(.formula code) {
    background: none;
    padding: 0;
  }
  .m-doc :global(.m-table) {
    margin: 0.75rem 0 1.25rem;
  }
  .m-doc :global(.m-table table) {
    min-width: 100%;
  }
  .m-doc :global(.m-table td),
  .m-doc :global(.m-table th) {
    white-space: normal;
    vertical-align: top;
  }
  .m-doc :global(.m-table td.num),
  .m-doc :global(.m-table th.num),
  .m-doc :global(.m-table .nowrap) {
    white-space: nowrap;
    font-variant-numeric: tabular-nums lining-nums;
  }
  .m-doc :global(.m-table caption) {
    font-weight: 600;
  }
  .m-doc :global(.m-source) {
    font-size: 0.875rem;
    color: var(--muted);
  }
  .m-doc :global(blockquote) {
    margin: 1rem 0;
    padding: 0.75rem 1.1rem;
    border-radius: 3px 16px 16px 16px;
    background: var(--wash);
  }
  .m-doc :global(.m-callout) {
    max-width: var(--m-measure);
    border-radius: 10px;
    background: var(--bad-wash);
    padding: 10px 14px;
    margin: 1rem 0;
  }
  .m-doc :global(.m-callout p) {
    margin: 0.25rem 0;
  }
  .m-doc :global(dl) {
    margin: 0.75rem 0;
  }
  .m-doc :global(dt) {
    font-weight: 700;
    margin-top: 0.6rem;
  }
  .m-doc :global(dd) {
    margin: 0.1rem 0 0 0;
  }
  .m-doc :global(.m-back) {
    font-size: 0.85rem;
  }

  @media print {
    .m-doc :global(.m-section) {
      break-inside: auto;
    }
    .m-doc :global(.m-fold > summary),
    .m-doc :global(h3) {
      break-after: avoid;
    }
    .m-doc :global(.table-scroll) {
      overflow: visible;
      border: 0;
    }
    /* Formulas keep their columns: a smaller size fits the longest line on a Letter or A4 page. */
    .m-doc :global(.formula) {
      white-space: pre;
      overflow: visible;
      max-width: none;
      font-size: 7.5pt;
      break-inside: avoid;
    }
    .m-doc :global(a[href^='http'])::after {
      content: ' (' attr(href) ')';
      font-size: 0.8em;
      color: #444;
      word-break: break-all;
    }
  }
</style>
