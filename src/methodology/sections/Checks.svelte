<script lang="ts">
  import Table from './Table.svelte';
  import { repoFile } from '../toc';
</script>

<section class="m-section" id="checks" aria-labelledby="checks-h">
  <details class="m-fold">
  <summary><h2 id="checks-h">What we checked, and what did not hold</h2></summary>
  <p>
    The original plan for this site quoted backtest figures from scripts that were no longer available. So
    nothing was taken on trust: the data was rebuilt from the published sources and every figure was rerun
    with the reference implementation (<a href={repoFile('docs/research/claims-check.md')}
      rel="noopener">claims-check.md</a>). Set-up for the table: $1,000,000 at age 40, planning to 100 (81
    sixty-year start years, 1881 to 1961), 60% US and 40% ex-US stocks, a $30,000 floor, tilt 100%, the shock
    rule on in its all-or-nothing form, no fee, CAPE inputs 39.8 and 21.5, and Social Security of $1,800 a
    month from 67 counted at 80%, or none.
  </p>
  <Table caption="The plan’s claims against the rebuilt data (no fee)">
    <thead><tr><th scope="col">The plan said</th><th scope="col">Verdict</th><th scope="col">What we found</th></tr></thead>
    <tbody>
      <tr>
        <th scope="row">The 60/40 stock series returned 6.7% a year after inflation, 1880–2020</th>
        <td>Not reproduced by the series used; reproduced by equal weighting</td>
        <td>6.47% GDP-weighted (used). Equal-weighted: 6.83% (1880–2020), 6.70% (1881–2020)</td>
      </tr>
      <tr>
        <th scope="row">A 3% floor never fails in the 81 start years</th>
        <td>True with Social Security; not without it</td>
        <td>With Social Security: no failures. Without: the 1906 start year fails (spending reaches $0 at 89)</td>
      </tr>
      <tr>
        <th scope="row">3% is the highest floor that never fails</th>
        <td>Not reproduced</td>
        <td>With Social Security: $31,900 (3.19%). Without: $28,700 (2.87%)</td>
      </tr>
      <tr>
        <th scope="row">Fixed 4% fails in 6 start years</th>
        <td>Not reproduced</td>
        <td>Fails in 13: 1899, 1902, 1905, 1906, 1907, 1909, 1910, 1911, 1912, 1913, 1914, 1916, 1929</td>
      </tr>
      <tr>
        <th scope="row">Tilt 100%, 105% and 110% all pass at a 3% floor</th>
        <td>Not reproduced</td>
        <td>With Social Security: 100% and 105% pass; 110% fails in 3. Without: 100% fails in 1, 105% in 4, 110% in 16</td>
      </tr>
      <tr>
        <th scope="row">The shock rule produces one-year cuts of up to 65%</th>
        <td>Reproduced</td>
        <td>65.9%: the 1921 start, in 1931 at age 50, from $130,048 to $44,407</td>
      </tr>
      <tr>
        <th scope="row">The historical median return is 6.7%</th>
        <td>Not reproduced</td>
        <td>Median 60-year return of the mix across the 81 start years: 6.38% (range 4.34% to 8.33%)</td>
      </tr>
      <tr>
        <th scope="row">Default first-year spending $42,273 without and $47,109 with Social Security</th>
        <td>Arithmetic reproduced; inputs differ slightly</td>
        <td>With CAPE 39.8 and 21.5 exactly: $42,249.84 and $47,089.04. The plan’s figures need a return of 3.97004% instead of 3.96700%</td>
      </tr>
    </tbody>
  </Table>

  <h3 id="checks-floor">The 3% floor needs Social Security</h3>
  <p>
    With the default fee of 0.10% the picture is the same, a little tighter: with Social Security a $30,000
    floor never failed, and the highest floor that never failed is $31,500. Without Social Security it would
    have failed in the 1906 and 1907 start years, and the highest is $28,300. So the page never says “3% never
    failed” without the Social Security condition beside it, and the margin is thin: $1,500 a year.
  </p>

  <h3 id="checks-fixed">The fixed 4% count depends on how the data is built</h3>
  <Table caption="Fixed 4% failures in the 81 start years, by data construction (no fee)">
    <thead><tr><th scope="col">Data</th><th scope="col" class="num">Start years failing</th></tr></thead>
    <tbody>
      <tr><th scope="row">GDP-weighted ex-US (used)</th><td class="num">13</td></tr>
      <tr><th scope="row">GDP-weighted, JST exchange rates as recorded</th><td class="num">7</td></tr>
      <tr><th scope="row">Equal-weighted ex-US</th><td class="num">4</td></tr>
      <tr><th scope="row">US stocks only</th><td class="num">4</td></tr>
    </tbody>
  </Table>
  <p>
    No construction tried gives the plan’s 6. The failures sit in start years that met the First World War’s
    losses outside the US and 1929. The page gives the actual number from the data it uses, and the comparison
    is more favourable to the combined rule than the plan’s wording suggested.
  </p>
  </details>
</section>
