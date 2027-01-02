<script lang="ts">
  import { REPO_URL } from '../../lib/site';
  import { market, monthName } from '../numbers';
  import { repoFile } from '../toc';
  import { defaultTables } from '../../engine/ss';
</script>

<section class="m-section" id="licences" aria-labelledby="licences-h">
  <details class="m-fold">
  <summary><h2 id="licences-h">Licences and credits</h2></summary>

  <h3 id="licences-code">The code</h3>
  <p>
    The site’s code is open source under the <a href={repoFile('LICENSE')} rel="noopener">MIT License</a>,
    copyright 2026 Garrett Holmes: <a href={REPO_URL} rel="noopener">{REPO_URL.replace('https://', '')}</a>. The
    MIT License does not cover the data files, which carry their own terms (<a
      href={repoFile('src/data/README.md')} rel="noopener">src/data/README.md</a>).
  </p>

  <h3 id="licences-returns">The returns file: CC BY-NC-SA 4.0</h3>
  <p>
    Stock returns outside the US and US bill rates for 1870–2020 come from the Jordà-Schularick-Taylor
    Macrohistory Database, release 6 (<a href="https://www.macrohistory.net/database/" rel="noopener">macrohistory.net/database</a>),
    consulted 31 December 2026. Cite as:
  </p>
  <ul>
    <li>
      Òscar Jordà, Katharina Knoll, Dmitry Kuvshinov, Moritz Schularick and Alan M. Taylor (2019), “The Rate of
      Return on Everything, 1870–2015”, <em>Quarterly Journal of Economics</em> 134(3), 1225-1298.
    </li>
    <li>
      Òscar Jordà, Moritz Schularick and Alan M. Taylor (2017), “Macrofinancial History and the New Business
      Cycle Facts”, <em>NBER Macroeconomics Annual 2016</em>, volume 31, University of Chicago Press.
    </li>
  </ul>
  <p>
    The database is licensed under <a href="https://creativecommons.org/licenses/by-nc-sa/4.0/" rel="noopener">CC
    BY-NC-SA 4.0</a>. This site’s annual returns file is adapted from it (annual real returns computed from the
    JST series; the countries other than the US combined into one GDP-weighted ex-US stock series; US stock and
    bond returns, inflation and CAPE taken from Shiller’s data, kept as separate series) and is shared under the
    same licence: anyone reusing it must credit the sources, may not use it commercially, and must share
    adaptations under the same licence. No warranty.
  </p>

  <h3 id="licences-other">Other data</h3>
  <ul>
    <li>
      US stock prices, dividends, earnings, CPI, CAPE and bond returns: Robert J. Shiller, <em>Irrational
      Exuberance</em> data, <a href="https://shillerdata.com" rel="noopener">shillerdata.com</a>. No licence is
      stated; it is used with credit, and this site does not claim to license it.
    </li>
    <li>
      Ex-US CAPE: {market.capeEx.value.toFixed(2)} at the end of {monthName(market.capeEx.asOf)}, Siblis Research,
      <a href={market.capeEx.url} rel="noopener">Global Stock Market Excluding the U.S.</a>, quoted with credit
      and a link as its terms allow. The figure stays under Siblis’s terms.
    </li>
    <li>
      Bond yield: Board of Governors of the Federal Reserve System, via FRED (series DFII10). Inflation: US Bureau
      of Labor Statistics, CPI-U.
    </li>
    <li>
      Social Security tables (read {defaultTables.asOf}): the US Social Security Administration. Works of the US
      federal government are not subject to copyright in the United States (17 U.S.C. § 105).
    </li>
  </ul>

  <h3 id="licences-fonts">Fonts</h3>
  <ul>
    <li>Familjen Grotesk, by the Familjen Grotesk Project Authors, under the SIL Open Font License 1.1.</li>
    <li>Atkinson Hyperlegible Next, by the Atkinson Hyperlegible Next Project Authors, under the SIL Open Font License 1.1.</li>
  </ul>
  <p>Both are served from this site, bundled through the Fontsource packages; no font service is contacted.</p>

  <h3 id="licences-thanks">Credits</h3>
  <p>
    The rule’s valuation term comes from Early Retirement Now. The paste formats for the earnings record were
    informed by the public test cases of ssa.tools (MIT licence, Greg Grothaus). The comparison rules follow
    the published work of William Bengen, Vanguard Research, Jonathan Guyton and William Klinger, and the
    Bogleheads VPW worksheet.
  </p>
  </details>
</section>
