<!-- The methodology page frame: shared header and footer around Content.svelte. -->
<script lang="ts">
  import Header from '../lib/header/Header.svelte';
  import Footer from '../lib/Footer.svelte';
  import Content from './Content.svelte';
</script>

<a class="skip-link" href="#main">Skip to the content</a>
<Header page="methodology" />
<main class="page methodology slab" id="main">
  <Content />
</main>
<Footer root="../" />

<style>
  .methodology {
    margin-block: 16px 24px;
    padding: 1.5rem var(--pad) 1rem;
    max-width: 54rem;
  }
</style>
