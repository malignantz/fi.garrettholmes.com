<script lang="ts">
  import { dataFacts } from '../numbers';
  import type { WorkedExample } from '../numbers';

  interface Props {
    ex: WorkedExample;
  }
  let { ex }: Props = $props();
  const d = dataFacts();
  const H = $derived(ex.t.H);
</script>

<section class="m-section" id="backtest" aria-labelledby="backtest-h">
  <h2 id="backtest-h">How the backtest works</h2>
  <p>
    For each start year, the engine runs your plan forward through history: year one uses that start year’s
    returns, inflation and January US CAPE, year two the next year’s, and so on, applying the rule each January
    exactly as it applies it today. The first start year is {d.firstCapeYear}, the first January with a CAPE; the
    last is the latest year whose whole plan fits in the data. For the default plan of {H} years that gives
    {d.windows(H)} start years, {d.firstCapeYear} to {d.lastStartYear(H)}.
  </p>
  <p>
    A start year whose plan runs past {d.lastYear} is never used in percentiles; only the replay of a single
    named year may run a partial window, and it is labelled as partial. If a long plan leaves fewer than 20
    complete start years, the page says how many were used. Your own outside income, one-offs, fee and haircut
    apply in every start year.
  </p>

  <h3 id="backtest-measures">What each measure means</h3>
  <dl>
    <dt>Start year</dt>
    <dd>One past year in which a plan like yours could have begun.</dd>
    <dt>Failed</dt>
    <dd>
      A start year in which, in at least one year, the floor could not be paid because the portfolio was
      empty. This is the only definition of failure. A plan with no floor cannot fail by it, so “ran out of
      money” is reported separately. After a failed year the path continues with a zero balance.
    </dd>
    <dt>Touched the floor</dt>
    <dd>A year in which spending fell to the floor: the plan held, but with nothing to spare. The page counts the start years that touched it and for how many years.</dd>
    <dt>Largest cut</dt>
    <dd>
      The largest fall in one year’s actual spending compared with the year before, as a share of the year
      before. It includes outside income, so Social Security starting never counts as a cut.
    </dd>
    <dt>Percentiles</dt>
    <dd>
      At each age, the start years’ spending (or balance) is sorted; the 10th percentile is the level that 9 in
      10 start years did better than, the median the middle one. Linear interpolation between neighbours, the
      method of numpy’s default <code>percentile</code>. Bands are the 10th to 90th percentile.
    </dd>
    <dt>Decade averages</dt>
    <dd>The average of the 10th-percentile and median spending over the ages in each decade of life (40s, 50s, …).</dd>
    <dt>Highest floor that never failed</dt>
    <dd>The largest floor, to the nearest $100, at which no start year fails, found by bisection with everything else held fixed.</dd>
    <dt>Portfolio needed for a floor</dt>
    <dd>The smallest portfolio, to the nearest $1,000, at which a given floor never fails.</dd>
    <dt>Returns equal the assumed rate</dt>
    <dd>
      A separate path with every year’s return equal to the plan’s own assumption, no volatility and no shocks.
      With a tilt of 100% spending stays level on it until the ten-year minimum horizon begins, then falls.
    </dd>
    <dt>Haircut</dt>
    <dd>Points taken off every simulated year’s return, to ask what a worse future would do. It does not change the plan’s own assumption.</dd>
  </dl>
  <p>
    “Never failed” always means: in these {d.windows(H)} overlapping start years of US and international stock
    history from 1881, from markets that survived, with these settings, including whatever Social Security the
    plan counts. It is thin evidence, and the page says so wherever it says it.
  </p>
</section>
