<!-- The methodology page frame: shared header and footer around Content.svelte. -->
<script lang="ts">
  import Header from '../lib/header/Header.svelte';
  import Footer from '../lib/Footer.svelte';
  import Content from './Content.svelte';
</script>

<a class="skip-link" href="#main">Skip to the content</a>
<Header page="methodology" />
<main class="page methodology" id="main">
<div class="sheet window">
  <Content />
</div>
</main>
<Footer root="../" />

<style>
  .methodology {
    max-width: 54rem;
  }
  .sheet {
    margin: 14px 0 0;
    padding: 1.5rem 18px 2.5rem;
  }
  @media (min-width: 720px) {
    .sheet {
      padding: 2rem 40px 3rem;
    }
  }
</style>
