<!--
  The one-page printed summary, rendered only while printing (App.svelte mounts it on
  beforeprint). Black on white, sized to fit one US Letter or one A4 page. While it is printed,
  the rest of the page is hidden (the rule below).
-->
<script lang="ts">
  import { lowestIsAfterRunningOut } from '../lowest';
  import { app } from '../state/app.svelte';
  import { decimal, money, moneyCompact, moneyHero, percent, percentShort, years } from '../format';
  import { ruleText } from '../sections/parts/rules';
  import { RULE_VERSION, SITE_NAME, SITE_URL } from '../site';
  import { statusSentence } from '../hero/status';
  import { shockWords } from '../plans/diff';
  import { ssWords } from '../ss/words';
  import { zeroTicks } from '../charts/scale';
  import { pastRecordWords, ssCondition } from '../caveat';
  import { futureMoney } from '../hero/futureMoney';

  const p = $derived(app.plan);
  const t = $derived(app.thisYear);
  const r = $derived(t.result);
  const sim = $derived(app.sim.data);
  const m = app.market;
  const fm = $derived(futureMoney(r));
  const split = $derived(app.combined);
  const spend = $derived(app.firstYear.spend);
  const withdrawal = $derived(app.firstYear.withdrawal);
  const rule = $derived(ruleText(app.strategy, app.rate));
  /** Only base and bonus has a floor. */
  const floor = $derived(split ? t.floor : 0);
  const bonusPaid = $derived(Math.max(r.spend - r.base, 0));
  const status = $derived(statusSentence(r, p, app.mode, app.floor));
  const printed = new Date().toLocaleDateString('en-US', { year: 'numeric', month: 'long', day: 'numeric' });

  const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  const when = (asOf: string) => {
    const x = /^(\d{4})(?:-(\d{2}))?/.exec(asOf);
    return x ? (x[2] ? `${MONTHS[Number(x[2]) - 1]} ${x[1]}` : x[1]) : asOf;
  };

  const ss = $derived.by(() => {
    const out: string[] = [];
    (['person1', 'person2'] as const).forEach((who, i) => {
      if (p.socialSecurity[who].mode === 'none' || !p[who]) return;
      out.push(`${ssWords(p, who)}${p.person2 ? (i === 0 ? ' (you)' : ' (partner)') : ''}`);
    });
    return out.length ? out.join('; ') : 'none';
  });

  const ruleRows = (): [string, string][] => [
    ['Base', p.floorOn ? `${money(t.floor)} a year${app.floorSource === 'worked-out' ? ', the most that never failed' : ''}` : 'off'],
    ['Tilt', percentShort(p.tilt, 0)],
    ['Limit on cuts', p.cutLimit.on ? `at most ${percentShort(p.cutLimit.maxCut, 0)} a year below last year’s planned spending; no cap on rises` : 'off'],
    ['Shock rule', shockWords(p)],
  ];

  const inputs = $derived.by(() => {
    const rows: [string, string][] = [
      ['Strategy', rule.name],
      ['Portfolio', money(p.portfolio)],
      ['Age, plan to', p.person2 ? `${p.person1.age} to ${p.person1.planToAge}; partner ${p.person2.age} to ${p.person2.planToAge}` : `${p.person1.age} to ${p.person1.planToAge}`],
      ['Holding', `${percentShort(p.stockShare, 0)} stocks (${percentShort(p.usShare, 0)} US), ${percentShort(1 - p.stockShare, 0)} bonds`],
      ['US CAPE', `${decimal(p.capeUS, 1)}${Math.abs(p.capeUS - m.capeUS.value) < 1e-9 ? ` (Shiller, ${when(m.capeUS.asOf)})` : ' (your figure)'}${m.capeUS.stale ? ' — over a year old' : ''}`],
      ['Ex-US CAPE', `${decimal(p.capeEx, 1)}${Math.abs(p.capeEx - m.capeEx.value) < 1e-9 ? ` (Siblis, ${when(m.capeEx.asOf)})` : ' (your figure)'}${m.capeEx.stale ? ' — over a year old' : ''}`],
      ['Fees', `${percentShort(p.fee, 2)} a year`],
      ...(split ? ruleRows() : []),
      ['Social Security', ss],
    ];
    const level = p.otherIncome.filter((r) => !r.risesWithInflation).length;
    if (p.otherIncome.length) rows.push(['Other income', `${p.otherIncome.length} ${p.otherIncome.length === 1 ? 'row' : 'rows'}${level ? `, ${level} not rising with inflation` : ''}`]);
    if (p.oneOffs.length) rows.push(['One-offs', `${p.oneOffs.length} dated ${p.oneOffs.length === 1 ? 'row' : 'rows'}`]);
    if (p.taxRate > 0) rows.push(['Tax rate (rough)', percentShort(p.taxRate, 1)]);
    if (p.haircut > 0) rows.push(['Return haircut (tests)', `${percentShort(p.haircut, 2).replace('%', '')} points off every past year`]);
    if (split && app.mode === 'january') {
      const j = p.january;
      rows.push(['Last year’s base', j.lastYearBase === null ? 'not entered' : `${money(j.lastYearBase)} (${app.year - 1} dollars)`]);
      rows.push(['Last year’s planned spending', j.lastYearPlanned === null ? 'not entered: the limit on cuts does not apply this year' : `${money(j.lastYearPlanned)} (${app.year - 1} dollars)`]);
      rows.push(['Last year’s inflation; return', `${j.lastYearInflation === null ? '—' : percent(j.lastYearInflation, 1)}; ${j.lastYearReturn === null ? '—' : percent(j.lastYearReturn, 1)}`]);
    }
    return rows;
  });

  const working = $derived<[string, string][]>([
    ['Earnings yield', percent(r.ret.ey, 2)],
    ['Assumed return r (after fees)', percent(r.r, 2)],
    ['Years left', years(r.H)],
    ['Outside money, present value', money(r.pv)],
    ['Total wealth', money(r.wealth)],
    ['Payment factor', percent(r.factor, 3)],
    ...(r.arrival ? ([[`Until more money arrives (${years(r.arrival.years)})`, `${money(r.arrival.wealth)} at ${percent(r.arrival.factor, 3)} = ${money(r.arrival.wealth * r.arrival.factor)}`]] as [string, string][]) : []),
    ['Target', money(r.target)],
    ...(r.cutLimit.bound && r.cutLimit.spendPrev !== null && r.cutLimit.maxCut !== null
      ? ([['Limit on cuts', `target ${money(r.target)}, limited to ${percentShort(1 - r.cutLimit.maxCut, 0)} of last year’s ${money(r.cutLimit.spendPrev)} = ${money(r.total)}`]] as [string, string][])
      : []),
    ['Total for the year', money(r.total)],
    ['Base', money(r.base)],
    ['Bonus', `${money(r.bonus)}${r.bonusShare < 1 ? `, ${percentShort(r.bonusShare, 0)} paid` : ''}`],
    ...(r.cutLimit.held >= 0.005 ? ([['Held up by the limit on cuts', money(r.cutLimit.held)]] as [string, string][]) : []),
    ['Withdrawal', `${money(r.withdrawal)} (${percent(r.withdrawalShare, 1)})`],
  ]);

  // Spending bands by age: 10th-90th percentile, median line, floor dashed.
  const CW = 640;
  const CH = 150;
  const PAD = { l: 44, r: 8, t: 8, b: 20 };
  const chart = $derived.by(() => {
    if (!sim || sim.percentiles.ages.length < 2) return null;
    const pc = sim.percentiles;
    const ages = pc.ages;
    const yt = zeroTicks(Math.max(...pc.spend.p90, floor, 1) * 1.02, 3);
    const top = yt[yt.length - 1] || 1;
    const x = (i: number) => PAD.l + (i / (ages.length - 1)) * (CW - PAD.l - PAD.r);
    const y = (v: number) => CH - PAD.b - (Math.max(v, 0) / top) * (CH - PAD.t - PAD.b);
    const upper = pc.spend.p90.map((v, i) => `${x(i).toFixed(1)},${y(v).toFixed(1)}`);
    const lower = pc.spend.p10.map((v, i) => `${x(i).toFixed(1)},${y(v).toFixed(1)}`).reverse();
    const band = `M${upper.join(' L')} L${lower.join(' L')} Z`;
    const median = pc.spend.p50.map((v, i) => `${i ? 'L' : 'M'}${x(i).toFixed(1)},${y(v).toFixed(1)}`).join(' ');
    const ticks: { x: number; label: string }[] = [];
    ages.forEach((a, i) => {
      if (a % 10 === 0) ticks.push({ x: x(i), label: String(a) });
    });
    const yTicks = yt.map((v) => ({ y: y(v), label: moneyCompact(v) }));
    return { band, median, floorY: floor > 0 ? y(floor) : null, ticks, yTicks };
  });

  const risk = $derived(sim?.risk ?? null);
</script>

<article class="ps" aria-label="Printed summary">
  <header class="ps-head">
    <div><strong>{SITE_NAME}</strong> · {app.active.name}</div>
    <div>{printed} · rule version {RULE_VERSION}</div>
  </header>

  <p class="ps-figure">
    You could spend <strong>{moneyHero(spend)}</strong> in {app.year}{split && app.mode === 'january' ? ' (January check-in)' : ''}.
  </p>
  <p class="ps-split">
    {#if split}<span class="sw sw-base"></span>{moneyHero(r.base)} base + <span class="sw sw-bonus"></span>{moneyHero(bonusPaid)} bonus ·{/if}
    {money(spend / 12, 10)} a month · withdraw {moneyHero(withdrawal)}{p.portfolio > 0 ? `, ${percent(withdrawal / p.portfolio, 1)} of the portfolio` : ''}
    {#if p.taxRate > 0} · about {moneyHero(spend * (1 - p.taxRate))} after a rough {percentShort(p.taxRate, 1)} tax{/if}
  </p>
  <p class="ps-status">{#if split}<strong>{status.title}</strong> {status.body}{:else}{rule.what}{/if} All amounts are in today’s dollars.
    {#if p.floorOn && floor > 0}The base is level from year to year and the bonus varies; both last only as long as the money does.{/if}</p>
  {#if split && fm.warn}
    <p class="ps-status">{#if fm.usedUpIn !== null}<strong>This plan counts on money that has not arrived yet.</strong> More is due in {years(fm.usedUpIn)}, and the plan
      would use up the portfolio by then.{:else}<strong>Spent before it arrives.</strong> Outside money still to come is worth {money(fm.future, 1000)} today,
      {percent(fm.share, 0)} of total wealth, and the rule spends it from this year.{/if}</p>
  {/if}

  <div class="ps-cols">
    <section>
      <h2>Inputs</h2>
      <dl>
        {#each inputs as [k, v] (k)}<dt>{k}</dt><dd>{v}</dd>{/each}
      </dl>
    </section>
    {#if split}<section>
      <h2>The working, in brief</h2>
      <dl>
        {#each working as [k, v] (k)}<dt>{k}</dt><dd>{v}</dd>{/each}
      </dl>
    </section>{/if}
  </div>

  <section class="ps-past">
    <h2>In the past</h2>
    {#if sim && risk}
      <p>
        Across {pastRecordWords(sim)}, {ssCondition(p)}:
        {#if floor > 0}
          spending fell to the base in {risk.floorTouches.length}; the base could not be paid in {risk.failed.length}.
        {:else}
          the money would have run out in {risk.ranOut.length}.
        {/if}
        {#if risk.lowestSpend}{lowestIsAfterRunningOut(risk) ? 'Least paid in a year, after the money ran out:' : 'Lowest year'} {moneyHero(risk.lowestSpend.value)}{risk.lowestSpend.startYear !== null ? ` (${risk.lowestSpend.startYear} start, age ${risk.lowestSpend.age})` : ''}.{/if}
        {#if risk.largestCut}Largest one-year cut {percent(risk.largestCut.share, 0)}{risk.largestCut.startYear !== null ? ` (${risk.largestCut.startYear} start, age ${risk.largestCut.age})` : ''}.{/if}
        Balance left at the plan-to age: median {money(sim.endBalances.p50, 1000)}, 10th percentile {money(sim.endBalances.p10, 1000)}.
      </p>
      {#if chart}
        <svg class="ps-chart" viewBox={`0 0 ${CW} ${CH}`} role="img" aria-label="Spending by age in past start years: 10th to 90th percentile band and median">
          {#each chart.yTicks as yt (yt.y)}
            <line x1={PAD.l} x2={CW - PAD.r} y1={yt.y} y2={yt.y} class="grid" />
            <text x={PAD.l - 4} y={yt.y + 3} class="tk end">{yt.label}</text>
          {/each}
          <path d={chart.band} class="band" />
          <path d={chart.median} class="median" />
          {#if chart.floorY !== null}
            <line x1={PAD.l} x2={CW - PAD.r} y1={chart.floorY} y2={chart.floorY} class="floor" />
            <text x={CW - PAD.r} y={chart.floorY - 3} class="tk end">base</text>
          {/if}
          {#each chart.ticks as tk (tk.x)}<text x={tk.x} y={CH - 6} class="tk mid">{tk.label}</text>{/each}
        </svg>
        <p class="ps-legend">Spending a year by age: shaded, 10th to 90th percentile of past start years (9 in 10 did better than the lower edge); line, the median{floor > 0 ? '; dashed, the base' : ''}.</p>
      {/if}
    {:else}
      <p>The past record was still being worked out when this was printed.</p>
    {/if}
  </section>

  <p class="ps-caveat">
    This comes from a rule and past data, not a forecast. The past record is a small number of overlapping start years from
    markets that stayed open, so a plan that never failed there could fail in a worse future. Taxes are one rough rate; health
    insurance, account access rules, long-term care and fees beyond the one entered are not modelled. It is an educational tool from
    one person, not personal advice. Work it out again each January.
  </p>

  <footer class="ps-foot">{SITE_URL.replace(/^https:\/\//, '')} · rule version {RULE_VERSION} · nothing typed into the page left the device</footer>
</article>

<style>
  .ps {
    color: #000;
    background: #fff;
    font-size: 9.5pt;
    line-height: 1.35;
  }
  .ps-head {
    display: flex;
    justify-content: space-between;
    gap: 12px;
    border-bottom: 1.5pt solid #000;
    padding-bottom: 4pt;
    margin-bottom: 8pt;
    font-size: 9pt;
  }
  .ps-figure {
    font-family: var(--serif);
    font-size: 20pt;
    line-height: 1.15;
    margin: 0 0 3pt;
    max-width: none;
  }
  .ps-split,
  .ps-status {
    margin: 0 0 4pt;
    max-width: none;
  }
  .sw {
    display: inline-block;
    width: 8pt;
    height: 8pt;
    margin-right: 3pt;
    vertical-align: -1pt;
  }
  .sw-base {
    background: #1f5d4c;
  }
  .sw-bonus {
    background: #bc8017;
  }
  h2 {
    font-family: var(--sans);
    font-size: 8.5pt;
    font-weight: 700;
    letter-spacing: 0.06em;
    text-transform: uppercase;
    margin: 8pt 0 3pt;
    border-bottom: 0.5pt solid #999;
    padding-bottom: 1pt;
  }
  .ps-cols {
    display: grid;
    grid-template-columns: 1fr 1fr;
    gap: 0 18pt;
  }
  dl {
    display: grid;
    grid-template-columns: auto 1fr;
    gap: 1pt 8pt;
    margin: 0;
    font-size: 8.8pt;
  }
  dt {
    color: #333;
  }
  dd {
    margin: 0;
    font-variant-numeric: tabular-nums lining-nums;
  }
  .ps-past p {
    margin: 0 0 3pt;
    max-width: none;
  }
  .ps-chart {
    display: block;
    width: 100%;
    height: auto;
    max-height: 2.1in;
  }
  .grid {
    stroke: #ddd;
    stroke-width: 0.6;
  }
  .band {
    fill: rgba(31, 93, 76, 0.22);
  }
  .median {
    fill: none;
    stroke: #1f5d4c;
    stroke-width: 1.6;
  }
  .floor {
    stroke: #000;
    stroke-width: 1;
    stroke-dasharray: 4 3;
  }
  .tk {
    font-size: 8px;
    fill: #333;
  }
  .tk.end {
    text-anchor: end;
  }
  .tk.mid {
    text-anchor: middle;
  }
  .ps-legend {
    font-size: 8pt;
    color: #333;
    margin: 1pt 0 0;
    max-width: none;
  }
  .ps-caveat {
    font-size: 8.5pt;
    margin: 8pt 0 4pt;
    max-width: none;
    border-top: 0.5pt solid #999;
    padding-top: 4pt;
  }
  .ps-foot {
    font-size: 8pt;
    color: #333;
  }
  @media print {
    @page {
      margin: 14mm 14mm 12mm;
    }
    /* Only the summary prints: the calculator page around it is hidden. */
    :global(#app > :not(.print-only)) {
      display: none !important;
    }
    :global(.print-only) {
      break-inside: avoid;
    }
  }
</style>
