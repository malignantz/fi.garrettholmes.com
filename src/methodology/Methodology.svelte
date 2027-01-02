<!-- The methodology page frame: shared header and footer around Content.svelte. -->
<script lang="ts">
  import Header from '../lib/header/Header.svelte';
  import Footer from '../lib/Footer.svelte';
  import Content from './Content.svelte';
</script>

<a class="skip-link" href="#main">Skip to the content</a>
<Header page="methodology" />
<main class="page methodology" id="main">
  <Content />
</main>
<Footer root="../" />

<style>
  .methodology {
    padding-top: 12px;
    max-width: 52rem;
  }
</style>
