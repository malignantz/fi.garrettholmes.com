<script lang="ts">
  import { dataFacts } from '../numbers';
  import Table from './Table.svelte';
  import { repoFile } from '../toc';

  const d = dataFacts();
</script>

<section class="m-section" id="data" aria-labelledby="data-h">
  <details class="m-fold">
  <summary><h2 id="data-h">The data</h2></summary>
  <p>
    The backtest replays past years of returns, one calendar year at a time, from {d.firstYear} to {d.lastYear}.
    All returns are after US inflation, in US dollars. The file is small (one row a year) and ships with the
    page. How every column was built is in <a href={repoFile('docs/research/data-construction.md')}
      rel="noopener">data-construction.md</a>, and <code>research/build_series.py</code> rebuilds it from the
    sources.
  </p>

  <h3 id="data-sources">Sources</h3>
  <Table caption="Where each series comes from">
    <thead><tr><th scope="col">Series</th><th scope="col">Source</th></tr></thead>
    <tbody>
      <tr>
        <th scope="row">US stocks, US inflation, US CAPE, US 10-year bonds</th>
        <td>Robert J. Shiller’s monthly data, <a href="https://shillerdata.com" rel="noopener">shillerdata.com</a> (file saved 4 December 2026). The old Yale copy stops in September 2023; every value to 2020 is the same in both.</td>
      </tr>
      <tr>
        <th scope="row">Stocks outside the US, US bills</th>
        <td>Jordà-Schularick-Taylor Macrohistory Database, release 6, <a href="https://www.macrohistory.net/database/" rel="noopener">macrohistory.net</a>, downloaded 31 December 2026</td>
      </tr>
      <tr>
        <th scope="row">Germany 1913–1924 exchange rates</th>
        <td>Federal Reserve Board, <em>Banking and Monetary Statistics 1914–1941</em> (1943), Table 171</td>
      </tr>
      <tr>
        <th scope="row">Japan 1946–1947 stocks</th>
        <td>Unofficial back-calculated Nikkei 225 year-end levels (the Tokyo exchange was shut)</td>
      </tr>
    </tbody>
  </Table>
  <p>
    US years run January to January, as cFIREsim and FI Calc do: the decision is made in January, when that
    January’s CAPE is known. The US CAPE starts in January {d.firstCapeYear}, so that is the first start year.
  </p>

  <h3 id="data-exus">How the ex-US series is built</h3>
  <p>
    The JST database covers 18 advanced economies. Fifteen countries outside the US have usable stock returns
    (Canada and Ireland have none): Australia, Belgium, Denmark, Finland, France, Germany, Italy, Japan, the
    Netherlands, Norway, Portugal, Spain, Sweden, Switzerland and the United Kingdom. Eight are in the series in
    1871, ten from 1881 and all fifteen from 1900.
  </p>
  <p>
    Each country’s local total return is converted to dollars at JST’s exchange rates and deflated by US
    inflation. The countries are combined with weights equal to each one’s GDP in the previous year, in dollars,
    which amounts to rebalancing once a year. The judgement calls:
  </p>
  <ul>
    <li><strong>GDP units</strong> differ by country in the source (millions, billions, trillions); all are converted to billions before weighting.</li>
    <li><strong>GDP gaps</strong> (wartime years in the Netherlands, Norway, Germany and Japan) are filled by geometric interpolation. This affects weights only.</li>
    <li>
      <strong>Germany 1913–1924:</strong> JST’s annual-average exchange rates give German stocks +814% in 1923
      and −87% in 1924 in dollars. December rates from the Federal Reserve replace them for 1913–1916 and
      1919–1924.
    </li>
    <li>
      <strong>Germany 1945–1949:</strong> the exchange rate is drawn as a straight line on a log scale between
      1944 and 1950, across the 1948 currency reform. The size of the loss is unchanged; only its timing moves.
    </li>
    <li><strong>Closed exchanges</strong> (Spain 1937–1940, Portugal 1975–1977): the currency loss is spread over the closure as JST spreads the price change. The losses stay in.</li>
    <li><strong>Japan 1946–1947</strong> is filled from the unofficial Nikkei, so that the yen’s collapse is not missed: −98% in dollars in 1946.</li>
    <li><strong>Around 1946</strong> JST switches from wartime official to black-market exchange rates, so several countries show their whole wartime currency loss in that year. This is kept as recorded.</li>
  </ul>

  <h3 id="data-stats">Headline statistics</h3>
  <Table caption="Yearly returns after inflation, 1881–2020 (from data-construction.md)">
    <thead>
      <tr><th scope="col">Series</th><th scope="col" class="num">Average year</th><th scope="col" class="num">Annualised</th><th scope="col" class="num">Volatility</th><th scope="col" class="num">Worst year</th><th scope="col" class="num">Best year</th></tr>
    </thead>
    <tbody>
      <tr><th scope="row">US stocks</th><td class="num">8.16%</td><td class="num">6.59%</td><td class="num">18.1%</td><td class="num">−38.0%</td><td class="num">+53.1%</td></tr>
      <tr><th scope="row">Ex-US stocks (GDP-weighted, used)</th><td class="num">6.52%</td><td class="num">5.12%</td><td class="num">17.3%</td><td class="num">−39.6%</td><td class="num">+65.6%</td></tr>
      <tr><th scope="row">Ex-US stocks (equal-weighted)</th><td class="num">7.39%</td><td class="num">6.06%</td><td class="num">16.7%</td><td class="num">−46.9%</td><td class="num">+65.4%</td></tr>
      <tr><th scope="row">60/40 US/ex-US mix (GDP)</th><td class="num">7.50%</td><td class="num">6.33%</td><td class="num">15.6%</td><td class="num">−37.2%</td><td class="num">+53.1%</td></tr>
      <tr><th scope="row">US 10-year bonds</th><td class="num">2.62%</td><td class="num">2.27%</td><td class="num">8.6%</td><td class="num">−15.0%</td><td class="num">+38.1%</td></tr>
      <tr><th scope="row">US bills</th><td class="num">1.64%</td><td class="num">1.51%</td><td class="num">5.2%</td><td class="num">−14.6%</td><td class="num">+16.6%</td></tr>
      <tr><th scope="row">US inflation</th><td class="num">2.54%</td><td class="num">2.40%</td><td class="num">5.4%</td><td class="num">−13.3%</td><td class="num">+19.7%</td></tr>
    </tbody>
  </Table>
  <p>
    The worst years for the 60/40 mix were 2008 (−37.2%), 1946 (−30.2%), 1931 (−30.1%), 1974 (−27.5%) and 1937
    (−23.6%). Its worst ten years returned −6.0% a year from 1911, and its worst twenty −0.3% a year from 1901.
    Against published figures: US stocks returned 6.73% a year for 1900–2020 in this data, beside the UBS
    Yearbook’s 6.6% for 1900–2025. Ex-US stocks returned 4.85% a year for 1900–2020 here (GDP-weighted), above
    the Yearbook’s 4.3% for the world outside the US, which keeps markets that failed.
  </p>

  <h3 id="data-problems">Known problems</h3>
  <ul>
    <li>
      <strong>Survivorship.</strong> The data covers countries whose markets survived. Russia in 1917 and China
      in 1949, where investors lost everything, are absent, as are Austria-Hungary and other markets that
      stopped. The ex-US series therefore flatters history, by an amount nobody can measure from this data.
    </li>
    <li>
      <strong>GDP weighting against equal weighting.</strong> Neither is market value, which is missing for most
      of this history. GDP is the usual stand-in and is closer to published world figures; equal weighting gives
      small, high-return markets the same weight as Germany and Japan. The choice moves results more than any
      setting of the rule: the 60/40 mix returned 6.47% a year for 1880–2020 GDP-weighted against 6.83% equal-weighted;
      the fixed 4% rule failed in 13 of the 81 sixty-year start years against 4; and the highest floor that never
      failed on $1,000,000 moved from $31,900 to $36,300 (no fee; <a href={repoFile('docs/research/claims-check.md')}
        rel="noopener">claims-check.md</a>).
    </li>
    <li>
      <strong>Overlapping start years.</strong> There are {d.windows(60)} sixty-year start years ({d.firstCapeYear} to
      {d.lastStartYear(60)}), but each shares 59 of its 60 years with the next. They are not {d.windows(60)} separate
      tests: for a 60-year plan they hold only two or three independent histories, and a handful of eras
      (the First World War and the years after it, 1929–1932 and 1937, and 2008) decide nearly every bad result.
    </li>
    <li>
      <strong>Different timing.</strong> US returns run January to January; ex-US returns run year end to year end. A
      crash in late December lands in different years in the two halves of the mix.
    </li>
    <li><strong>Exchange rates</strong> before 1946 are mostly annual averages; only Germany is corrected.</li>
    <li><strong>The data ends in {d.lastYear}</strong>, the last year of JST release 6. It is not extended with another source.</li>
    <li><strong>Bonds are US only.</strong> German, Japanese, French and Italian government bonds lost most of their value in wars and inflations; none of that is in the backtest.</li>
  </ul>
  </details>
</section>
