<script lang="ts">
  import { money } from '../../lib/format';
  import { benefitAtClaimAge, quickEstimate } from '../../engine/ss';
  import { ssTables } from '../numbers';
  import type { WorkedExample } from '../numbers';
  import { trusteesWords } from '../../lib/ss/logic';

  interface Props {
    ex: WorkedExample;
  }
  let { ex }: Props = $props();
  const T = ssTables;
  const bp = T.bendPoints[String(T.latestEligibilityYear)] ?? [];
  const tw = trusteesWords(T);
  const ss = $derived(ex.plan.socialSecurity.person1);
  const by = $derived(ex.year - ex.plan.person1.age);
  const q = $derived.by(() => {
    try {
      return quickEstimate({ yearsWorked: 18, salary: 80000, birthYear: by, currentYear: ex.year });
    } catch {
      return null;
    }
  });
</script>

<section class="m-section" id="social-security" aria-labelledby="ss-h">
  <details class="m-fold">
  <summary><h2 id="ss-h">Social Security</h2></summary>
  <p>
    The calculator can work out a US Social Security retirement benefit four ways: from a figure on your SSA
    statement, from your earnings record pasted from my Social Security, from a quick estimate of years
    worked and typical pay, or from your portfolio. Only the resulting monthly amount and claiming age go into the plan.
  </p>

  <h3 id="ss-how">How the benefit is computed</h3>
  <ol>
    <li>Each year’s earnings are capped at that year’s taxable maximum.</li>
    <li>
      Earnings before the year you turn 60 are indexed to wage growth: multiplied by the national average wage
      index of that year over the index of the year you earned them. Later years count at face value.
    </li>
    <li>
      The highest 35 indexed years are added up, with missing years as zero, and divided by 420 months: the
      average indexed monthly earnings. <strong>This is why stopping work early lowers the benefit</strong>:
      every year short of 35 is a zero in that average. The SSA statement’s own projection assumes you keep
      earning until you claim, so for an early retiree it is too high.
    </li>
    <li>
      The benefit at full retirement age is 90% of that average up to the first bend point, 32% up to the
      second and 15% above it, rounded down to the dime. For {T.latestEligibilityYear} the bend points are
      {money(bp[0])} and {money(bp[1])}.
    </li>
    <li>
      For people already 62 or older, the cost-of-living increases since 62 are applied one at a time. For
      younger people the standard shortcut is used: treated as turning 62 in {T.latestEligibilityYear}, the
      latest year with published bend points, so the answer is in today’s wage-adjusted dollars.
    </li>
    <li>
      Claiming before full retirement age (67 for anyone born in 1960 or later) cuts the benefit by 5/9 of 1% a
      month for the first 36 months and 5/12 of 1% beyond; waiting past it adds 2/3 of 1% a month up to 70. So
      a full-retirement-age benefit of $1,000 is $700 at 62 and $1,240 at 70. The monthly amount is rounded down
      to the dollar. The page counts claiming ages in whole years. SSA pays for a month only if the person is 62
      for the whole of it, so for most people the first possible month is at 62 and 1 month (those born on the 1st
      or 2nd of a month are the exception); the page’s figure at 62 is for 62 exactly.
    </li>
    <li>
      Forty credits are needed for any retirement benefit (for anyone born after 1928). At most four are earned in
      a year, so that means at least ten years of work with earnings above a modest yearly threshold.
    </li>
  </ol>
  <p>
    The plan then counts {Math.round(ss.countedShare * 100)}% of the benefit by default: the
    {tw.report} Trustees report projects that {tw.combined}; {tw.retirement}. The share is yours to change.
  </p>
  {#if q}
    <p>
      The default of {money(ss.monthlyBenefitAtClaim)} a month at {ss.claimAge} is a round figure. For scale, the
      quick estimate for 18 years at $80,000 in today’s dollars gives {money(q.benefitAtFra)} a month at full
      retirement age and {money(benefitAtClaimAge(q.pia, by, 62))} at 62, worked out by the same engine with
      the current tables.
    </p>
  {/if}

  <h3 id="ss-estimate">Estimating it from the portfolio</h3>
  <p>
    “Estimate it” needs no record. It assumes pay that followed the national average wage from age 22 until now, with the
    same share saved every year (40% unless changed) and invested in US stocks at the returns those years had. Only
    one level of pay then gives today’s portfolio. That pay, capped each year at the taxable maximum, goes through
    the same steps as a real record. In a couple, each person is taken to have saved half.
  </p>
  <p>
    The high savings rate is there to keep the answer low: someone who saved less must have been paid more. In a test on
    1,008 made-up careers for each savings rate (different ages, pay, starting ages and investment returns), the middle estimate was 38% of the true
    benefit for people who had saved 10% of their pay, 61% at 20%, 79% at 30% and 93% at 40%. Among those who had
    saved 40%, it was more than 5% too high in about one case in five, nearly all of them people whose investments had beaten US stocks.
    Above 40% saved it was often too high, unless the reader raises the share.
  </p>
  <p>
    Where it goes wrong: it is zero before about ten years of work; from about 50 it is often far too low, because long growth in the
    market explains a large balance even with small pay; and a large inheritance can make it too high, though the taxable maximum
    limits by how much. Because it follows the portfolio, it also moves from one year to the next, which a real benefit does not.
    A record from ssa.gov is always better.
  </p>

  <h3 id="ss-sources">Sources and checks</h3>
  <p>
    The tables (wage index, taxable maximum, bend points, cost-of-living increases, credits, retirement ages)
    were read from ssa.gov on {T.asOf} and are refreshed each autumn when SSA announces the new year’s figures.
    The engine reproduces, to the cent or dollar, SSA’s two worked examples for workers retiring in 2027, all
    160 published cells of SSA’s maximum-earner table for birth years from 1930, and SSA’s Online Calculator on
    48 generated records. The yearly US stock returns behind the portfolio estimate are worked out from
    <a href="https://shillerdata.com" rel="noopener">Robert Shiller’s data</a>. The paste formats accepted were informed by the public test cases of
    <a href="https://ssa.tools/" rel="noopener">ssa.tools</a> (MIT licence), which is also a good tool for
    claiming-age and spousal questions; no code was copied from it.
  </p>

  <h3 id="ss-not">What is not modelled</h3>
  <ul>
    <li>Spousal, survivor, disability and family benefits: each person’s own retirement benefit only.</li>
    <li>The earnings test, which holds back payments for people who claim early and keep working.</li>
    <li>
      Pensions from work that did not pay Social Security tax. The two reductions that used to apply to them, the
      Windfall Elimination Provision and the Government Pension Offset, were repealed by the Social Security Fairness
      Act, signed in January 2025, for benefits payable for months after December 2023, so neither is applied.
    </li>
    <li>Income tax on benefits, beyond the single tax-rate field.</li>
    <li>Military wage credits, the special minimum benefit, and earnings before 1951.</li>
    <li>Pensions from other countries: add them as an income row.</li>
  </ul>
  </details>
</section>
