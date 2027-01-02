<script lang="ts">
  import { REPO_URL } from '../../lib/site';
  import { repoDir, repoFile } from '../toc';
</script>

<section class="m-section" id="testing" aria-labelledby="testing-h">
  <details class="m-fold">
  <summary><h2 id="testing-h">How it is tested</h2></summary>
  <p>
    For a money tool from an author you do not know, the tests are the credibility, so they are public.
  </p>
  <ul>
    <li>
      <strong>Two independent implementations.</strong> The rule was written down first, then implemented twice
      from that page by separate authors: in Python (<a href={repoDir('research')} rel="noopener"><code>research/</code></a>)
      and in TypeScript (<a href={repoDir('src/engine')} rel="noopener"><code>src/engine/</code></a>), the code
      this page runs. The Python code exports reference paths (whole start years, year by year) to
      <a href={repoDir('tests/reference')} rel="noopener"><code>tests/reference/</code></a>, and the TypeScript
      tests must match all 126 reference cases (68 paths, 57 single-year decisions and the default-plan summary) to the cent and every rate to 1e-9. A mistake in reading the rule
      would have to be made twice, in the same way, to go unnoticed. Choices where the specification was
      ambiguous are listed in <a href={repoFile('docs/research/spec-questions.md')} rel="noopener">spec-questions.md</a>.
    </li>
    <li>
      <strong>SSA’s own worked examples</strong> for the Social Security code, as described above, plus unit tests
      of the paste reader on real-world copy formats.
    </li>
    <li>
      <strong>The plan’s own claims</strong> were rerun and published, including the ones that did not hold
      (<a href="#checks">above</a>).
    </li>
  </ul>

  <h3 id="testing-reproduce">How to reproduce</h3>
  <pre class="formula"><code>git clone {REPO_URL}
cd fi.garrettholmes.com
npm install
npm test                       # engine, reference paths, Social Security

bash research/rebuild.sh       # Python: fetch the sources, rebuild the data,
                               # rerun the claims check, export tests/reference/</code></pre>
  <p>
    The data build downloads Shiller’s file and the JST database and records their hashes, so you can check
    that the returns file this page uses is the one the sources produce. The research backtests each give their
    commands at the end of their file in <a href={repoDir('docs/research')} rel="noopener"><code>docs/research/</code></a>.
  </p>
  </details>
</section>
