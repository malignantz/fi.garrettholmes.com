<script lang="ts">
  import { CHANGELOG_URL, ENGINE_VERSION, PLAN_VERSION, RULE_VERSION } from '../../lib/site';
  import { repoFile } from '../toc';
</script>

<section class="m-section" id="changes" aria-labelledby="changes-h">
  <details class="m-fold">
  <summary><h2 id="changes-h">Versions and changes</h2></summary>
  <p>
    This page describes rule version <strong>{RULE_VERSION}</strong>, run by engine version {ENGINE_VERSION}
    (saved plans use format {PLAN_VERSION}). Any change that can move a number gets a new rule version: the
    <a href={repoFile('docs/spec/rule-v1.md')} rel="noopener">specification</a> changes first, then both
    implementations, then the reference tests are regenerated. Saved plans and links carry the version they were
    made with. Every version is listed in the <a href={CHANGELOG_URL} rel="noopener">change log</a>, and the
    reasons for each design choice in <a href={repoFile('docs/01-decisions.md')} rel="noopener">the decisions file</a>.
  </p>
  </details>
</section>

<section class="m-section" id="other-tools" aria-labelledby="other-tools-h">
  <details class="m-fold">
  <summary><h2 id="other-tools-h">Other tools worth knowing</h2></summary>
  <p>Each does something this one does not. Facts checked on 31 December 2026.</p>
  <dl>
    <dt><a href="https://tpawplanner.com/" rel="noopener">TPAW Planner</a></dt>
    <dd>
      The closest in method: it spends from total wealth, counting future income, with a default expected return
      from a regression on 1 ÷ CAPE, and offers a spending floor and ceiling. Monte Carlo from five-year blocks of
      history by default, monthly steps, allocation advice as part of the method. Source-available under a
      non-commercial licence.
    </dd>
    <dt><a href="https://ficalc.app" rel="noopener">FI Calc</a></dt>
    <dd>
      Historical backtests on US data from 1871, with a dozen withdrawal strategies, including Guyton-Klinger,
      Vanguard dynamic spending and VPW. No taxes, US only. It now has accounts, and its privacy page says its
      Google Analytics can receive page addresses that contain calculator inputs. Its code is no longer public.
    </dd>
    <dt><a href="https://www.cfiresim.com/" rel="noopener">cFIREsim</a></dt>
    <dd>
      Historical backtests on Shiller’s US data, with many spending plans, an optional floor and ceiling, and
      Social Security for two people. No Monte Carlo and no taxes. The old version 2 is open source (Apache-2.0);
      the current site’s code is not published.
    </dd>
    <dt><a href="https://www.bogleheads.org/wiki/Variable_percentage_withdrawal" rel="noopener">Bogleheads VPW worksheet</a></dt>
    <dd>
      A spreadsheet that gives a yearly withdrawal percentage by age and stock share, planned to age 100 and
      capped at 10% a year. Simple and transparent; no floor and no valuation input.
    </dd>
    <dt><a href="https://earlyretirementnow.com/2016/12/07/the-ultimate-guide-to-safe-withdrawal-rates-part-1/" rel="noopener">Early Retirement Now, safe withdrawal rate series</a></dt>
    <dd>
      A long research series with a spreadsheet, covering long horizons, glide paths and CAPE-based withdrawal
      rules, including the constants this site’s return estimate borrows. Research, not a calculator with a floor.
    </dd>
  </dl>
  <p>
    For taxes, accounts and a full plan, a full planner suits better. This page links to these tools only; it
    embeds nothing from them and has no arrangement with any of them.
  </p>
  </details>
</section>
