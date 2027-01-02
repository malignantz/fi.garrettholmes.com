<script lang="ts">
  import { CHANGELOG_URL, ENGINE_VERSION, REPO_URL, RULE_VERSION, SITE_NAME } from './site';

  interface Props {
    /** Path from this page to the site root, for the methodology link. */
    root?: string;
  }
  let { root = './' }: Props = $props();
</script>

<footer class="site-footer">
  <div class="page footer-inner">
    <p class="footer-lead"><strong>Nothing you type leaves this device.</strong> There are no accounts and no analytics; saved plans stay in this browser.</p>
    <p>
      Educational tool, not advice. Results come from past data and stated assumptions and are not a forecast. No warranty.
    </p>
    <p class="small muted">
      Data: US returns, inflation and CAPE from Robert J. Shiller’s published data; stock returns outside the US from the
      Jordà-Schularick-Taylor Macrohistory Database (<a href="https://creativecommons.org/licenses/by-nc-sa/4.0/" rel="noopener noreferrer">CC BY-NC-SA 4.0</a>), used and shared under the same licence;
      ex-US CAPE from Siblis Research; Social Security tables from the Social Security Administration.
      <a href={`${root}methodology/`}>Sources and limits</a>.
    </p>
    <p class="small muted">
      {SITE_NAME} · rule {RULE_VERSION}, engine {ENGINE_VERSION} · <a href={CHANGELOG_URL} rel="noopener noreferrer">Change log</a> ·
      <a href={REPO_URL} rel="noopener noreferrer">Source code</a> (MIT)
    </p>
  </div>
</footer>

<style>
  .site-footer {
    /* The ground at the reader's feet: nearest, so darkest. */
    --ink: #eef5f7;
    --muted: #bdd0da;
    --line: #8fa9b6;
    --focus: #a8d2ff;
    background: var(--foot);
    color: var(--ink);
    margin-top: 3rem;
    padding: 2rem 0 3rem;
    font-size: 0.95rem;
  }
  .footer-inner p {
    max-width: 72ch;
  }
  .footer-lead {
    font-size: 1rem;
  }
</style>
