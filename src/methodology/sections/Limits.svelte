<script lang="ts">
  import { futureMoneyExample } from '../numbers';
  import { money } from '../../lib/format';
  const fx = futureMoneyExample(new Date().getFullYear());
</script>

<section class="m-section" id="limits" aria-labelledby="limits-h">
  <details class="m-fold">
  <summary><h2 id="limits-h">Limits</h2></summary>
  <p>Everything the method cannot see, in one place.</p>
  <h3 id="limits-evidence">The evidence</h3>
  <ul>
    <li>
      The backtest is a few overlapping histories, not many separate ones. “Never failed” means never in those,
      and a different century, with crashes and no quick rebounds, could do worse.
    </li>
    <li>The data covers only markets that survived. Russia in 1917 and China in 1949 are not in it.</li>
    <li>History is not a forecast. Future returns could be worse than any period in the data.</li>
    <li>The return assumption is a planning number, not a forecast, and its constants were fitted partly on the same US history.</li>
    <li>The rule you run today uses two CAPE readings; the backtest could use only the US one.</li>
    <li>The data ends in 2020. The ex-US weights are GDP, not market value, and the choice moves results.</li>
    <li>The backtest holds the plan’s stock and bond mix fixed, with US bonds only.</li>
  </ul>
  <h3 id="limits-money">Money the rule does not see</h3>
  <ul>
    <li>Taxes, beyond one effective rate. The rule’s figures are before tax.</li>
    <li>
      Money that has not arrived yet. Total wealth counts the present value of Social Security, pensions and
      one-off amounts from the first year, so the rule spends more before that money is paid, as far as the portfolio
      can carry it. Social Security does this mildly in the default plan ({Math.round(fx.defaultShare * 100)}% of total wealth). A large one-off far
      ahead does it a lot: the default plan with a {money(fx.inheritance)} inheritance in {fx.inheritanceYear} would
      spend {money(fx.spend, 100)} in its first year and use up the portfolio by the time the money was due. In the past
      it would have failed in {fx.failed || 'none'} of the {fx.windows} start years, but every one of those assumes the inheritance came,
      in full and on time. The calculator warns when a plan would use up the portfolio before money it counts on, and
      when money still to come is more than a third of total wealth.
    </li>
    <li>Health insurance before 65: subsidies depend on taxable income, so the withdrawal mix changes the real cost.</li>
    <li>Access to retirement accounts before 59½: the rule treats the portfolio as one pot.</li>
    <li>Fund costs beyond the fee you enter, trading costs, and the taxes of rebalancing.</li>
    <li>Long-term care late in life. The rule keeps about ten years of spending in hand at the end, but that is not a reserve set aside.</li>
    <li>Lower spending, and a smaller Social Security cheque, after the first death in a couple.</li>
    <li>Currency and inflation outside the US: everything is in US dollars and US inflation.</li>
  </ul>
  <h3 id="limits-rule">The rule itself</h3>
  <ul>
    <li>Spending can fall a lot in one year after a crash. The limit on cuts (on by default) keeps a year’s fall to 25% while the money lasts; without it the default plan’s worst start year fell 39% in one year. With the shock rule off, spending is the largest of the year’s target, the base and 75% of last year’s spending, as far as the money goes; nothing else holds it up. With the shock rule on, a shock year can still cut deeper than 25% (83% in the default plan with the graduated form), because the shock rule acts after the limit.</li>
    <li>The limit on cuts creates no money. What it holds up in a bad year is spent from later years. At 25% this cost nothing measurable in the past record because cuts that deep were rare; tighter limits made plans fail (12 of 81 start years at 5% in the default plan), and a long slide without a rebound, which the record does not hold, would make any limit cost more.</li>
    <li>The base is only as good as the evidence behind it, and it has no margin: a 1-point haircut on returns took even a $30,000 floor from no failing start years to 11 or 12, depending on the shock setting, in the research (age 40, with Social Security).</li>
  </ul>
  </details>
</section>

<section class="m-section" id="disclaimer" aria-labelledby="disclaimer-h">
  <details class="m-fold">
  <summary><h2 id="disclaimer-h">Disclaimer</h2></summary>
  <p>
    This is a free educational tool. It is not financial, tax or legal advice, and it does not know your
    circumstances. It applies one published formula to the numbers you enter, and the same formula to everyone.
    The results show what would have happened in past markets and what follows from the assumptions shown.
    History is not a forecast: future returns may be worse than any period in the data, and the data covers
    only countries whose markets survived. The site is provided as is, with no warranty that it is accurate,
    complete or suitable for you. You are responsible for any decision you make. For advice on your own
    situation, see a qualified adviser.
  </p>
  </details>
</section>
