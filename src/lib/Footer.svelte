<script lang="ts">
  import Fold from './ui/Fold.svelte';
  import { CHANGELOG_URL, ENGINE_VERSION, REPO_URL, RULE_VERSION, SITE_NAME } from './site';

  interface Props {
    /** Path from this page to the site root, for the methodology link. */
    root?: string;
  }
  let { root = './' }: Props = $props();
</script>

<footer class="site-footer">
  <div class="page footer-inner">
    <p class="footer-lead"><strong>Nothing you type leaves this device.</strong> Educational tool, not advice. <a href={`${root}methodology/`}>Sources and limits</a></p>
    <Fold summary="Data, licences and versions">
      <p>There are no accounts and no analytics; saved plans stay in this browser. Results come from past data and stated assumptions and are not a forecast. No warranty.</p>
      <p>
        US returns, inflation and CAPE from Robert J. Shiller’s published data; stock returns outside the US from the
        Jordà-Schularick-Taylor Macrohistory Database (<a href="https://creativecommons.org/licenses/by-nc-sa/4.0/" rel="noopener noreferrer">CC BY-NC-SA 4.0</a>), used and shared under the same licence;
        ex-US CAPE from Siblis Research; Social Security tables from the Social Security Administration.
      </p>
      <p>
        {SITE_NAME} · rule {RULE_VERSION}, engine {ENGINE_VERSION} · <a href={CHANGELOG_URL} rel="noopener noreferrer">Change log</a> ·
        <a href={REPO_URL} rel="noopener noreferrer">Source code</a> (MIT)
      </p>
    </Fold>
  </div>
</footer>

<style>
  .site-footer {
    margin-top: 0.5rem;
    padding: 1rem 0 2rem;
    font-size: 0.95rem;
  }
  .footer-inner p {
    max-width: 72ch;
  }
  .footer-lead {
    font-size: 1rem;
  }
</style>
