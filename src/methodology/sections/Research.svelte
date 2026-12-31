<!--
  "What the research found": one entry per Part B file. To add a finding, add an object to
  FINDINGS (id, title, file, decision, points); the section renders it with its own anchor.
-->
<script lang="ts">
  import Table from './Table.svelte';
  import { repoFile } from '../toc';
  import type { WorkedExample } from '../numbers';

  interface Props {
    ex: WorkedExample;
  }
  let { ex }: Props = $props();
  const shockOn = $derived(ex.plan.shock.on);

  interface Finding {
    id: string;
    title: string;
    file: string;
    question: string;
    decision: string;
    points: string[];
  }

  const FINDINGS: Finding[] = [
    {
      id: 'research-shock',
      title: 'The shock rule: off by default',
      file: 'docs/research/b1-shock-rule.md',
      question: 'Should spending drop to the base, or part of the bonus, after a bad market year?',
      decision:
        'Off by default. When switched on, the graduated form on the nominal basis; the original all-or-nothing form stays selectable.',
      points: [
        'On the data used, a portfolio year of −20% or worse (before inflation) happened in five calendar years: 1920, 1930, 1931, 1937 and 2008. Those five carry the whole effect.',
        'At default assumptions it changed no failures. Across 36 situations (ages 40, 55 and 65, with and without Social Security, haircuts of 0 to 2 points, two ex-US constructions) it never added a failing start year and never removed one without a haircut. It raised the highest floor that never failed by $100 to $600, about what asking for a floor a few hundred dollars lower buys.',
        'What it costs is the thing a reader feels: the largest one-year cut rose from 39% with the rule off to 65% (all or nothing) or 49% (graduated) in the default plan, and more for shorter plans (74% all or nothing at 65).',
        'The small gains came from the rebounds after 1931 and 2008, when money held back was invested at the bottom. That is a bet that paid off on a handful of events, not protection, and most of it disappears once later spending is discounted.',
        'Even with the rule off, the default plan’s largest cut was 39% (the 1951 start, in 2009): amortising from a balance that has just fallen hard does that on its own. The page shows it whatever the setting.',
      ],
    },
    {
      id: 'research-bonds',
      title: 'Bonds: a constant stock share, no glide',
      file: 'docs/research/b2-bonds.md',
      question: 'Does holding 10–40% bonds, or moving into bonds late in life, make the plan more secure?',
      decision: 'The stock share stays a plain input, default 100%. No glide path in version 1.',
      points: [
        'Bonds made spending smoother: with 20% bonds the largest one-year cut fell from 65% to 53% (age 40, Social Security on), and it fell with the shock rule off too (39% to 29%).',
        'They did not make the floor more secure. Spending a little less while staying in stocks did more: in all 24 equal-cost comparisons with 80/20 and 60/40, 100% stocks at the same early spending had a higher floor, no more failures and higher 10th-percentile lifetime spending.',
        'They cost typical spending: median lifetime spending fell by 10% at 80/20 and 24% at 60/40 (age 40, Social Security on).',
        'The two late-life glides tested did worse than staying in stocks for 40- and 55-year-olds: a lower highest floor in all 24 cases.',
        'The bond history is US only, and a survivor: US 10-year bonds lost 55% of their value after inflation from the end of 1940 to the end of 1981.',
      ],
    },
    {
      id: 'research-valuation',
      title: 'The valuation signal: unchanged',
      file: 'docs/research/b3-valuation-signal.md',
      question: 'Does the CAPE term earn its place, and would an ex-US valuation measure do better?',
      decision: 'The formula stays as it is; the backtest uses the US CAPE only. A cautious planning number, not a forecast.',
      points: [
        'The level of the assumed return, not the signal, decided the bad cases: a constant at the same average level did about as well on failures and floors, while the valuation term made spending smoother.',
        'An ex-US measure built from dividend yields moved the highest floor by $300 at most and predicted returns worse than the US CAPE alone, so it was not adopted.',
        'Within plausible ranges of the constants the highest floor moved between $30,700 and $32,400; dropping the 4.5% anchor or doubling the slope did clear harm.',
        'Details, including the look-ahead in the constants, are in “How far it can be trusted” above.',
      ],
    },
    {
      id: 'research-buffer',
      title: 'A cash buffer: not shown as advice',
      file: 'docs/research/b4-cash-buffer.md',
      question: 'Should the reader spend a cash buffer when stocks are more than 10% below their peak?',
      decision: 'The buffer check is not on the page.',
      points: [
        'Some retirees keep a year or two of spending in cash and spend it when stocks are down. We tested two years of the floor held in Treasury bills beside the portfolio, spent whenever the portfolio was more than 10% below its peak and topped up at a new high. In the past it made almost no difference: on $1,000,000 the highest floor that never failed moved by $300 or less, and the largest one-year cut by under 2 points. Cash held for long periods without being spent lowered what the plan could pay, because it earned much less than stocks. The rule already lowers spending after a fall, which is what a buffer is meant to soften. If cash in the bank lets you hold your stocks through a crash, it may still be worth having; the backtest cannot measure that.',
      ],
    },
  ];
</script>

<section class="m-section" id="research" aria-labelledby="research-h">
  <h2 id="research-h">What the research found</h2>
  <p>
    Four questions were tested before the rule was frozen. Unless a finding says otherwise, the set-up was the
    default plan of the time: $1,000,000 at age 40 planning to 100, 100% stocks (60% US), a $30,000 floor,
    Social Security of $1,800 a month from 67 counted at 80%, a 0.10% fee, the shock rule in its all-or-nothing
    form, and the CAPE inputs of the day. Each file has the full tables and the commands to rerun it.
  </p>
  <p>
    In the default plan on this page the shock rule is currently <strong>{shockOn ? 'on' : 'off'}</strong>.
  </p>

  {#each FINDINGS as f (f.id)}
    <h3 id={f.id}>{f.title}</h3>
    <p><em>{f.question}</em> <strong>Decision:</strong> {f.decision}</p>
    {#if f.points.length === 1}
      <p>{f.points[0]}</p>
    {:else}
      <ul>
        {#each f.points as pt, i (i)}<li>{pt}</li>{/each}
      </ul>
    {/if}
    {#if f.id === 'research-shock'}
      <Table caption="Default plan: age 40, Social Security on, no haircut, 0.10% fee">
        <thead><tr><th scope="col"></th><th scope="col" class="num">Off</th><th scope="col" class="num">All or nothing</th><th scope="col" class="num">Graduated</th></tr></thead>
        <tbody>
          <tr><th scope="row">Highest floor that never failed</th><td class="num">$31,500</td><td class="num">$31,500</td><td class="num">$31,600</td></tr>
          <tr><th scope="row">Lifetime spending, 10th percentile, discounted at 4%</th><td class="num">$44,169</td><td class="num">$44,229</td><td class="num">$44,229</td></tr>
          <tr><th scope="row">Largest one-year cut</th><td class="num">39.0%</td><td class="num">65.3%</td><td class="num">48.9%</td></tr>
          <tr><th scope="row">90th percentile of each start year’s worst cut</th><td class="num">36.2%</td><td class="num">53.3%</td><td class="num">41.2%</td></tr>
        </tbody>
      </Table>
    {/if}
    <p class="m-source">Source: <a href={repoFile(f.file)} rel="noopener">{f.file.split('/').pop()}</a></p>
  {/each}
</section>
