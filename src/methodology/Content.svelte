<!--
  The methodology page: the page a sceptical reader uses to decide whether to trust the tool.
  One h1, here. Each section is its own component under ./sections; every computed number comes
  from ./numbers.ts (the engine on the default plan), every quoted one from a docs/research file.
-->
<script lang="ts">
  import { TOC } from './toc';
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
</script>

<article class="m-doc">
  <header class="m-head">
    <h1 class="m-title">How this calculator works</h1>
    <p class="m-lead">
      The rule, the data, what was tested and what did not hold up. Everything you need to check the
      number on the calculator page, and to decide whether to trust it.
    </p>
  </header>

  <nav class="m-toc" aria-labelledby="m-toc-title">
    <h2 id="m-toc-title" class="m-toc-title">Contents</h2>
    <ol>
      {#each TOC as e (e.id)}<li><a href={`#${e.id}`}>{e.title}</a></li>{/each}
    </ol>
  </nav>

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
    padding-bottom: 2rem;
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
  .m-toc {
    max-width: var(--m-measure);
    border-top: 2px solid var(--ink);
    border-bottom: 1px solid var(--rule);
    padding: 0.75rem 0 1rem;
    margin: 1.5rem 0 2.5rem;
  }
  .m-toc-title {
    font-family: var(--sans);
    font-size: 0.8rem;
    font-weight: 700;
    letter-spacing: 0.06em;
    text-transform: uppercase;
    color: var(--muted);
    margin: 0 0 0.5rem;
  }
  .m-toc ol {
    margin: 0;
    padding-left: 1.6em;
    columns: 2 18rem;
    column-gap: 2rem;
  }
  .m-toc li {
    break-inside: avoid;
    padding: 0.15rem 0;
  }

  /* Shared by every section component. */
  .m-doc :global(.m-section) {
    margin: 0 0 3rem;
    scroll-margin-top: 1rem;
  }
  .m-doc :global(.m-section > h2) {
    font-size: clamp(1.5rem, 1.25rem + 1vw, 2rem);
    border-top: 1px solid var(--rule);
    padding-top: 1.25rem;
    margin: 0 0 0.75rem;
  }
  .m-doc :global(h3) {
    font-size: 1.2rem;
    margin: 1.75rem 0 0.5rem;
  }
  .m-doc :global(h4) {
    font-family: var(--sans);
    font-size: 1rem;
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
    border: 1px solid var(--rule);
    border-left: 3px solid var(--base);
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
    border-radius: 2px;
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
    padding: 0.25rem 0 0.25rem 1rem;
    border-left: 3px solid var(--line);
  }
  .m-doc :global(.m-callout) {
    max-width: var(--m-measure);
    border-left: 3px solid var(--bad);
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
    .m-toc ol {
      columns: 2;
    }
    .m-doc :global(.m-section) {
      break-inside: auto;
    }
    .m-doc :global(.m-section > h2),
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
