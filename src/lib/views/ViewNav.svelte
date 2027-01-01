<!-- The row of links that chooses which group of results is on screen. Real links: each has an address. -->
<script lang="ts">
  import { VIEWS, view } from './views.svelte';
</script>

<nav class="views no-print" id="views" aria-label="Results">
  <ul>
    {#each VIEWS as v (v.id)}
      <li><a href={`#${v.first}`} data-view-tab={v.id} aria-current={view.current === v.id ? 'true' : undefined}>{v.label}</a></li>
    {/each}
  </ul>
</nav>

<style>
  .views {
    border-bottom: 2px solid var(--ink);
    margin-bottom: 1.5rem;
    background: var(--paper);
  }
  ul {
    list-style: none;
    margin: 0;
    padding: 0;
    display: grid;
    grid-template-columns: 1fr 1fr;
  }
  li:last-child {
    grid-column: 1 / -1;
  }
  a {
    display: flex;
    align-items: center;
    min-height: 44px;
    padding: 0 10px;
    font-size: 0.95rem;
    color: var(--muted);
    text-decoration: none;
  }
  a:hover {
    color: var(--ink);
    text-decoration: underline;
    text-decoration-color: var(--line);
  }
  a[aria-current] {
    background: var(--ink);
    color: var(--paper);
    font-weight: 600;
    text-decoration: none;
  }
  @media (min-width: 720px) {
    ul {
      display: flex;
      flex-wrap: wrap;
      gap: 0 4px;
    }
    a {
      padding: 0 12px;
      white-space: nowrap;
    }
  }
  @media (min-width: 960px) {
    .views {
      position: sticky;
      top: 0;
      z-index: 20;
      padding-top: 8px;
    }
  }
</style>
