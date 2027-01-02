<script lang="ts">
  import { money } from '../../lib/format';
  import { constants, market, monthName, pct } from '../numbers';
  import type { WorkedExample } from '../numbers';
  import Table from './Table.svelte';
  import { repoFile } from '../toc';

  interface Props {
    ex: WorkedExample;
  }
  let { ex }: Props = $props();
  const p = $derived(ex.plan);

  const clamp = (x: number): number => Math.min(Math.max(x, constants.valMin), constants.valMax);
  const rVal = (ey: number): number => clamp(constants.valIntercept + constants.valSlope * ey);
  const blend = (ey: number): number => (constants.anchor + rVal(ey)) / 2;
  // AQR's earnings-based anchor, as reference-figures.md section 5 writes it: 0.5 x CAEP x (1 + 5g) + g, g = 1.8%.
  const aqr = (ey: number): number => 0.5 * ey * (1 + 5 * 0.018) + 0.018;
  const eyUS = $derived(1 / p.capeUS);
  const eyEx = $derived(1 / p.capeEx);
  const eyMix = $derived(ex.t.ret.ey);
  const gap = $derived(ex.t.spend - ex.usOnly.spend);
</script>

<section class="m-section" id="return-assumption" aria-labelledby="return-h">
  <details class="m-fold">
  <summary><h2 id="return-h">Where the return assumption comes from</h2></summary>
  <p>
    The assumed return is the most important input after the portfolio itself, so this section says where
    every part of it comes from, and how far it can be trusted.
  </p>

  <h3 id="return-origin">The shape of the formula</h3>
  <p>
    The valuation term, {pct(constants.valIntercept)} plus {constants.valSlope} × the earnings yield, is borrowed
    from Early Retirement Now’s CAPE-based <em>withdrawal</em> rule (<a
      href="https://earlyretirementnow.com/2017/08/30/the-ultimate-guide-to-safe-withdrawal-rates-part-18-flexibility-cape-based-rules/"
      rel="noopener">Part 18, 2017</a>; the same constants are recommended again in <a
      href="https://earlyretirementnow.com/2022/10/12/dynamic-withdrawal-rates-based-on-the-shiller-cape-swr-series-part-54/"
      rel="noopener">Part 54, 2022</a>). It was calibrated there as a sustainable spending rate, not as a
    return forecast. Using it as a return inside an annuity formula is a repurposing. Averaging it with a
    fixed {pct(constants.anchor, 1)} halves its swings, and the {pct(constants.valMin, 0)}–{pct(constants.valMax, 0)}
    limits stop absurd values when someone types an extreme CAPE.
  </p>
  <p>
    The closest published return model is the earnings-based half of AQR’s capital market assumptions: half the
    cyclically adjusted earnings yield, scaled up by growth, plus a constant real growth of 1.8%, then averaged
    with a payout-based estimate (<a
      href="https://www.aqr.com/Insights/Research/Alternative-Thinking/2026-Capital-Market-Assumptions-for-Major-Asset-Classes"
      rel="noopener">AQR, 2026 capital market assumptions</a>). The fixed {pct(constants.anchor, 1)} plays the role of
    AQR’s payout-based half.
  </p>

  <h3 id="return-inputs">The dated inputs</h3>
  <Table caption="Pre-filled values, with their dates and sources">
    <thead><tr><th scope="col">Input</th><th scope="col" class="num">Value</th><th scope="col">As of</th><th scope="col">Source</th></tr></thead>
    <tbody>
      <tr>
        <th scope="row">US CAPE</th><td class="num">{market.capeUS.value.toFixed(2)}</td><td class="nowrap">{monthName(market.capeUS.asOf)}</td>
        <td><a href={market.capeUS.url} rel="noopener">Robert J. Shiller’s data</a> (S&amp;P Composite, reported earnings, his CPI)</td>
      </tr>
      <tr>
        <th scope="row">Ex-US CAPE</th><td class="num">{market.capeEx.value.toFixed(2)}</td><td class="nowrap">{monthName(market.capeEx.asOf)}</td>
        <td><a href={market.capeEx.url} rel="noopener">Siblis Research, Global Stock Market Excluding the U.S.</a>, quoted with credit as its terms allow, entered by hand</td>
      </tr>
      <tr>
        <th scope="row">Bond return after inflation</th><td class="num">{pct(market.bondRealReturn.value, 1)}</td><td class="nowrap">{market.bondRealReturn.asOf}</td>
        <td><a href={market.bondRealReturn.url} rel="noopener">10-year TIPS yield</a> (Federal Reserve, FRED DFII10), rounded down</td>
      </tr>
    </tbody>
  </Table>
  <p>
    The calculator shows each date beside the value and warns when one is more than a year old. The two CAPE
    figures are not on one basis. Shiller’s US figure and Siblis’s ex-US figure use different indexes and
    earnings definitions: on the same date Siblis puts the US at 34.85 against Shiller’s 38.33 (November and
    December 2026; <a href={repoFile('docs/research/current-values.md')} rel="noopener">current-values.md</a>).
    The formula was built on Shiller’s US CAPE, so that stays; the ex-US value is the best available figure,
    not a like-for-like one.
  </p>

  <h3 id="return-compared">How it compares with published forecasts</h3>
  <p>
    The site’s figures below are worked out from today’s pre-filled CAPEs; AQR’s are as published for December
    2025, after inflation, over 5 to 10 years.
  </p>
  <Table caption="The site’s stock return estimate beside AQR’s (after inflation)">
    <thead>
      <tr><th scope="col"></th><th scope="col" class="num">US</th><th scope="col" class="num">Ex-US</th><th scope="col" class="num">{pct(p.usShare, 0)}/{pct(1 - p.usShare, 0)} mix</th></tr>
    </thead>
    <tbody>
      <tr><th scope="row">CAPE</th><td class="num">{p.capeUS.toFixed(2)}</td><td class="num">{p.capeEx.toFixed(2)}</td><td class="num">—</td></tr>
      <tr><th scope="row">Earnings yield, 1 ÷ CAPE</th><td class="num">{pct(eyUS)}</td><td class="num">{pct(eyEx)}</td><td class="num">{pct(eyMix)}</td></tr>
      <tr><th scope="row">Site’s valuation term</th><td class="num">{pct(rVal(eyUS))}</td><td class="num">{pct(rVal(eyEx))}</td><td class="num">{pct(rVal(eyMix))}</td></tr>
      <tr><th scope="row">Site’s stock estimate (averaged with {pct(constants.anchor, 1)})</th><td class="num">{pct(blend(eyUS))}</td><td class="num">{pct(blend(eyEx))}</td><td class="num">{pct(blend(eyMix))}</td></tr>
      <tr><th scope="row">AQR-shaped earnings anchor (our arithmetic)</th><td class="num">{pct(aqr(eyUS))}</td><td class="num">{pct(aqr(eyEx))}</td><td class="num">{pct(aqr(eyMix))}</td></tr>
      <tr><th scope="row">AQR published, Dec 2025</th><td class="num">3.9%</td><td class="num">4.9% (developed)</td><td class="num">4.2% (global developed)</td></tr>
    </tbody>
  </Table>
  <p>
    Other published figures, for scale. AQR’s global 60/40 stocks and bonds: 3.4% after inflation, against
    “the long-term U.S. average of nearly 5% since 1900”. Vanguard’s 10-year forecasts for US stocks are
    5.0–7.0% a year <em>before</em> inflation (<a
      href="https://corporate.vanguard.com/content/corporatesite/us/en/corp/vemo/vemo-return-forecasts.html"
      rel="noopener">model run October 2026</a>). Research Affiliates, whose model expects valuations to drift
    back toward their average, was reported in May 2026 as expecting 0.6% a year after inflation from US large
    caps over ten years. US stocks returned 6.6% a year after inflation from 1900 to 2025 (UBS Global
    Investment Returns Yearbook 2026), the century’s standout market. Sources: <a
      href={repoFile('docs/research/reference-figures.md')} rel="noopener">reference-figures.md</a>.
  </p>

  <h3 id="return-honest">How far it can be trusted</h3>
  <p>The research behind the page (<a href={repoFile('docs/research/b3-valuation-signal.md')} rel="noopener">B3</a>) found:</p>
  <ul>
    <li>
      <strong>CAPE is a weak predictor.</strong> In past US data the CAPE reading explained about a quarter of
      the differences between one 10-year return and the next, and about half for 20-year returns, judged with
      hindsight. Used year by year with only the data available at the time, it did little better than the
      long-run average over 10 years. Over the next 10 years, actual returns differed from the estimate by about
      5 points a year on average.
    </li>
    <li>
      <strong>It was cautious in the past.</strong> The estimate was lower than what the mix went on to return,
      by about 1.5 points a year, which in the past meant spending rose later. The data is a survivors’ sample,
      so that gap is not money left on the table.
    </li>
    <li>
      <strong>There is look-ahead in the constants.</strong> The {pct(constants.valIntercept)} and {constants.valSlope}
      were fitted by Early Retirement Now on US data from 1871, which is the same history as the US 60% of this
      backtest. The {pct(constants.anchor, 1)} anchor sits close to the long-run average of the estimate itself.
      The limits have no recorded source. The constants were not tuned to this backtest, though: lower values
      would have scored better on its bad cases.
    </li>
    <li>
      <strong>What the valuation term buys is smoothness, not safety.</strong> Against a constant return at the
      same average level, it did about as well on the bad cases and made spending steadier: after a crash the
      CAPE is low, so the assumed return rises and partly offsets the lower balance. It did not reduce failures.
    </li>
  </ul>
  <div class="m-callout">
    <p>
      <strong>The rule you run is slightly different from the rule we tested.</strong> This year’s estimate uses
      two valuation readings, US and ex-US, weighted by your stock mix. The historical data has no company
      earnings outside the US, so in the backtest the US CAPE of each January stands in for the whole stock
      holding. With today’s values the two-CAPE estimate is {pct(ex.t.ret.rStock)} before fees. With the US CAPE
      standing in for both it would be {pct(ex.usOnly.ret.rStock)}, which would make this year’s default figure
      {money(gap, 100)} ({pct(gap / ex.t.spend, 0)}) lower. An ex-US measure built from dividend yields was tested
      in its place; it changed the backtest results very little and explained past returns less well than the US
      CAPE alone, so the backtest keeps the US CAPE.
    </p>
  </div>
  <p><strong>Treat the estimate as a cautious planning number, not a forecast.</strong></p>
  </details>
</section>
