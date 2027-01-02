<!--
  "How do the strategies compare?": the combined rule against fixed, Vanguard dynamic,
  Guyton-Klinger and VPW on the same inputs, with one shared starting rate. Three views, one at a
  time: one start year through every strategy, one strategy through every start year, and all start
  years pooled.
-->
<script lang="ts">
  import { app } from '../state/app.svelte';
  import Section from '../ui/Section.svelte';
  import DataTable from '../ui/DataTable.svelte';
  import PercentField from '../ui/PercentField.svelte';
  import type { Column } from '../ui/table';
  import CompareDots from './parts/CompareDots.svelte';
  import type { DotRow } from './parts/CompareDots.svelte';
  import IncomeNote from './parts/IncomeNote.svelte';
  import Legend from './parts/Legend.svelte';
  import Readout from './parts/Readout.svelte';
  import SlotNote from './parts/SlotNote.svelte';
  import YearOutcomes from './parts/YearOutcomes.svelte';
  import YearRanker from './parts/YearRanker.svelte';
  import YearsChart from './parts/YearsChart.svelte';
  import AgeChart from '../charts/AgeChart.svelte';
  import type { ChartLine } from '../charts/AgeChart.svelte';
  import Fold from '../ui/Fold.svelte';
  import Segmented from '../ui/Segmented.svelte';
  import { comparison as view, rateWord, results, showReplay } from './parts/shared.svelte';
  import { leaders, outcome, outcomesFor, pickRank, rankOrder, rankWords } from './parts/compareYears';
  import type { Outcome } from './parts/compareYears';
  import { ruleText } from './parts/rules';
  import { fixedLineNote, incomeMarks, incomeStarts, incomeTotal } from './parts/spendingSteps';
  import { planStreams } from '../../engine/plan';
  import { money, percent } from '../format';
  import { RATE_LIMITS } from '../persist/strategy';
  import { pastRecordWords } from '../caveat';
  import { listWords, plural, yearRuns } from '../charts/scale';
  import type { RuleName } from '../../engine/types';
  import type { CompareBundleEntry } from '../worker/protocol';

  $effect(() => {
    app.ensureCompare({ rate: app.rate });
  });
  const slot = $derived(app.compare);
  const c = $derived(slot.data);
  const rate = $derived(c?.rate ?? app.rate);
  const entries = $derived(c?.entries ?? []);
  const n = $derived(entries[0]?.summary.windows ?? 0);
  const floor = $derived(app.floor);
  let rateMsg = $state<string | null>(null);

  const yrs = (xs: (number | null)[]) => yearRuns(xs.filter((y): y is number => y !== null));

  const dotRows = $derived(
    entries
      .filter((e) => e.spread)
      .map((e): DotRow => ({ key: e.rule, name: ruleText(e.rule, rate).short, spread: e.spread!, first: e.firstYear ?? 0, combined: e.rule === 'combined' })),
  );

  const best = (pick: (e: CompareBundleEntry) => number) => {
    let b: CompareBundleEntry | null = null;
    for (const e of entries) if (!b || pick(e) > pick(b)) b = e;
    return b;
  };
  const allLead = $derived.by(() => {
    if (entries.length === 0 || n === 0) return 'The same inputs through the 4% rule and three other well-known rules.';
    const most = best((e) => e.summary.lifetime.median);
    const steadiest = best((e) => e.summary.lowestYear.worst);
    const failing = entries.filter((e) => e.summary.failedCount > 0);
    const bits = [];
    if (most) bits.push(`${ruleText(most.rule, rate).short} spent the most over a whole plan in the median start year (${money(most.summary.lifetime.median, 100)} a year)`);
    if (steadiest) {
      const why = steadiest.rule === 'combined' && floor > 0 ? ', the only one of the five with a base,' : '';
      bits.push(`${ruleText(steadiest.rule, rate).short}${why} had the highest worst year (${money(steadiest.summary.lowestYear.worst, 100)})`);
    }
    let s = `Across the same ${n} start years, ${bits.join(', and ')}.`;
    if (failing.length) s += ` ${failing.map((e) => `${ruleText(e.rule, rate).short} fell short in ${plural(e.summary.failedCount, 'start year')}`).join('; ')}.`;
    else s += ' None fell short of what it set out to pay.';
    return s;
  });

  let index = $state<number | null>(null);
  const sel = $derived(index !== null && index < dotRows.length ? entries.find((e) => e.rule === dotRows[index!].key) ?? null : null);
  const label = $derived(
    dotRows.length
      ? `Yearly spending by rule, today’s dollars: ${dotRows.map((r) => `${r.name} lowest ${money(r.spread.lowest, 100)}, median ${money(r.spread.median, 100)}`).join('; ')}.`
      : 'Comparison chart. No result yet.',
  );

  interface Row extends Record<string, unknown> {
    name: string;
    first: number | null;
    decade: number;
    lifetime: number;
    worst: string;
    cut: string;
    failed: string;
    ranOut: string;
    end: number;
  }
  const rows = $derived(
    entries.map((e): Row => {
      const s = e.summary;
      return {
        name: ruleText(e.rule, rate).short,
        first: e.firstYear ?? null,
        decade: s.firstDecade.median,
        lifetime: s.lifetime.median,
        worst: `${money(s.lowestYear.worst, 100)}${s.lowestYear.worstStartYear !== null ? ` (${s.lowestYear.worstStartYear} start, age ${s.lowestYear.worstAge})` : ''}`,
        cut: s.largestCut
          ? `${percent(s.largestCut.share, 0)}${s.largestCut.startYear !== null ? ` in ${s.largestCut.startYear + s.largestCut.k}` : ''}`
          : 'none',
        failed: s.failedCount > 0 ? `${s.failedCount}: ${yrs(s.failedStartYears)}` : '0',
        ranOut: String(e.ranOutStartYears?.length ?? 0),
        end: s.endBalance.median,
      };
    }),
  );
  const m100 = (v: unknown) => money(typeof v === 'number' ? v : NaN, 100);
  const cols: Column<Row>[] = [
    { key: 'name', label: 'Rule', align: 'left' },
    { key: 'first', label: 'This year', format: m100 },
    { key: 'decade', label: 'First 10 years, median', format: m100 },
    { key: 'lifetime', label: 'Whole plan, median', format: m100 },
    { key: 'worst', label: 'Worst single year' },
    { key: 'cut', label: 'Largest one-year cut' },
    { key: 'failed', label: 'Start years short', align: 'left' },
    { key: 'ranOut', label: 'Ran out of money' },
    { key: 'end', label: 'Median left at the end', format: (v) => money(v as number, 1000) },
  ];

  // One start year, every strategy ------------------------------------------------------------
  const short = (r: RuleName) => ruleText(r, rate).short;
  const order = $derived(c ? rankOrder(c.levelRates) : []);
  const rank = $derived(c ? pickRank(view.pick, c.startYears, order) : 0);
  const at = $derived(order[rank] ?? 0);
  const year = $derived(c?.startYears[at] ?? 0);
  const ages = $derived(c?.ages ?? []);
  const outcomes = $derived(c && n > 0 ? outcomesFor(c, at) : []);
  function pickYear(y: number): void {
    view.pick = { by: 'year', year: y };
  }

  const yearLead = $derived.by(() => {
    if (!c || outcomes.length === 0) return 'The same inputs through the 4% rule and three other well-known rules.';
    const most = leaders(outcomes, (o) => o.average);
    const steadiest = leaders(outcomes, (o) => o.lowest);
    const names = (os: Outcome[]) => listWords(os.map((o) => short(o.rule)));
    const same = most.length === 1 && steadiest.length === 1 && most[0].rule === steadiest[0].rule;
    const failing = outcomes.filter((o) => o.shortAge !== null);
    return [
      `A plan started in ${year}, ${rankWords(rank, n)} start years:`,
      same
        ? `${names(most)} would have spent the most in an average year (${money(most[0].average, 100)}) and held up best in its worst year (${money(steadiest[0].lowest, 100)}).`
        : `${names(most)} would have spent the most in an average year (${money(most[0].average, 100)}), while ${names(steadiest)} held up best in ${steadiest.length === 1 ? 'its' : 'their'} worst year (${money(steadiest[0].lowest, 100)}).`,
      failing.length ? `${listWords(failing.map((o) => `${short(o.rule)} (from age ${o.shortAge})`))} would have fallen short.` : 'None fell short of what it set out to pay.',
    ].join(' ');
  });

  const series = (e: CompareBundleEntry) => (view.measure === 'spend' ? e.spend : e.balance)?.[at] ?? [];
  const lines = $derived.by((): ChartLine[] => {
    const line = (e: CompareBundleEntry, kind: ChartLine['kind']) => ({ values: series(e), kind, label: short(e.rule) });
    const pickLines = (test: (e: CompareBundleEntry) => boolean, kind: ChartLine['kind']) => entries.filter(test).map((e) => line(e, kind));
    return [
      ...pickLines((e) => e.rule !== 'combined' && e.rule !== view.rival, 'context'),
      ...pickLines((e) => e.rule === view.rival, 'compare'),
      ...pickLines((e) => e.rule === 'combined', 'median'),
    ];
  });
  // The steps in the lines: income starting, and the drawn strategy running out.
  const streams = $derived(planStreams(app.plan));
  const starts = $derived(incomeStarts(streams.recurring, ages.length));
  const rivalShort = $derived(entries.find((e) => e.rule === view.rival)?.shortAt?.[at] ?? -1);
  const marks = $derived([
    ...(view.measure === 'spend' ? incomeMarks(starts) : []),
    ...(rivalShort >= 0 ? [{ at: rivalShort, label: `${short(view.rival)} runs out` }] : []),
  ]);
  const fixedNote = $derived.by(() => {
    const spend = view.rival === 'fixed' && view.measure === 'spend' ? entries.find((e) => e.rule === 'fixed')?.spend?.[at] : undefined;
    return spend ? fixedLineNote({ name: short('fixed').toLowerCase(), spend, income: incomeTotal(streams.recurring), shrinking: !!streams.incomeNominal, starts, ages }) : null;
  });
  const readOrder = $derived([...lines].reverse());
  let ageIndex = $state<number | null>(null);
  const ageSel = $derived(ageIndex !== null && ageIndex < ages.length ? ageIndex : null);
  const showFloor = $derived(view.measure === 'spend' ? floor : 0);
  const word = $derived(view.measure === 'spend' ? 'Yearly spending' : 'Balance at the start of each year');
  const yearLabel = $derived(
    `${word} by age for a plan started in ${year}, today’s dollars. ${outcomes.map((o) => `${short(o.rule)}: average year ${money(o.average, 100)}, lowest ${money(o.lowest, 100)}`).join('; ')}.`,
  );
  const ageRows = $derived(
    ages.map((age, k) => ({ age, year: year + k, ...Object.fromEntries(entries.map((e) => [e.rule, series(e)[k] ?? null])) }) as Record<string, unknown>),
  );
  const ageCols = $derived<Column<Record<string, unknown>>[]>([
    { key: 'age', label: 'Age', align: 'left' },
    { key: 'year', label: 'Year' },
    ...entries.map((e) => ({ key: e.rule, label: short(e.rule), format: (v: unknown) => money(v as number, view.measure === 'spend' ? 1 : 1000) })),
  ]);

  // One strategy, every start year ------------------------------------------------------------
  const focused = $derived(entries.find((e) => e.rule === view.focus) ?? null);
  const points = $derived.by(() => {
    if (!c || !focused) return [];
    const idx = view.order === 'rank' ? order : c.startYears.map((_, i) => i);
    return idx.flatMap((i) => {
      const o = outcome(focused, i, c.ages);
      return o ? [{ year: c.startYears[i], o }] : [];
    });
  });
  const extreme = (pick: (o: Outcome) => number, sign: 1 | -1) => points.reduce((a, b) => (sign * pick(b.o) > sign * pick(a.o) ? b : a));
  const strategyLead = $derived.by(() => {
    if (!focused || points.length === 0) return 'One strategy through every past start year.';
    const lo = extreme((o) => o.average, -1);
    const hi = extreme((o) => o.average, 1);
    // Several start years can tie, most often under a fixed withdrawal: then say how many.
    const which = (p: (typeof points)[number]) => {
      const ties = points.filter((q) => Math.abs(q.o.average - p.o.average) < 50).length;
      return ties > 1 ? `the same in ${ties} of ${points.length}` : String(p.year);
    };
    const low = extreme((o) => o.lowest, -1);
    const fail = points.filter((p) => p.o.shortAge !== null).length;
    return (
      `${short(view.focus)} would have paid an average year of ${money(lo.o.average, 100)} from its leanest start year (${which(lo)}) and ${money(hi.o.average, 100)} from its richest (${which(hi)}). ` +
      `Its lowest single year was ${money(low.o.lowest, 100)}${view.focus === 'combined' && low.o.lowest <= floor + 1 && floor > 0 ? ', the base' : `, from a ${low.year} start at age ${low.o.lowestAge}`}. ` +
      (fail ? `It fell short in ${plural(fail, 'start year')} of ${points.length}.` : `It never fell short in these ${points.length} start years.`)
    );
  });
  let yearIndex = $state<number | null>(null);
  const shownPoint = $derived(yearIndex !== null && yearIndex < points.length ? points[yearIndex] : (points.find((p) => p.year === year) ?? null));
  const yearCols: Column<Record<string, unknown>>[] = [
    { key: 'year', label: 'Start year', align: 'left' },
    { key: 'average', label: 'Average year', format: m100 },
    { key: 'lowest', label: 'Lowest year', format: m100 },
    { key: 'lowestAge', label: 'At age' },
    { key: 'highest', label: 'Highest year', format: m100 },
    { key: 'cut', label: 'Largest cut', format: (v) => percent(v as number, 0) },
    { key: 'end', label: 'Left at the end', format: (v) => money(v as number, 1000) },
    { key: 'shortAge', label: 'Fell short from age' },
  ];

  function toYearView(): void {
    view.view = 'year';
    document.getElementById('compare')?.scrollIntoView({ block: 'start' });
    document.getElementById('compare-views')?.querySelector<HTMLInputElement>('input:checked')?.focus({ preventScroll: true });
  }

  const lead = $derived(view.view === 'year' ? yearLead : view.view === 'strategy' ? strategyLead : allLead);
</script>

<Section id="compare" title="How do the strategies compare?" {lead} busy={app.compare.status === 'running' && !!app.compare.data}>
  <div id="compare-views">
    <Segmented
      label="What to compare"
      hideLegend
      options={[
        { value: 'year', label: 'One start year' },
        { value: 'strategy', label: 'One strategy' },
        { value: 'all', label: 'Summary' },
      ]}
      bind:value={view.view}
    />
  </div>

  <IncomeNote />
  <SlotNote status={slot.status} error={slot.error} hasData={!!c} what="five rules over the past start years" />
  {#if c && n === 0}
    <p>No past start year is long enough for this plan, so there is nothing to compare. A shorter plan fits more of the record.</p>
  {:else if c}
    <div class={['body', { stale: slot.status === 'running' }]}>
      {#if view.view === 'year'}
        <YearRanker
          years={order.map((i) => c.startYears[i])}
          rates={order.map((i) => c.levelRates[i])}
          {rate}
          {rank}
          stop={view.pick.by === 'stop' ? view.pick.q : null}
          onrank={(r) => pickYear(c.startYears[order[r]])}
          onstop={(q) => {
            view.pick = { by: 'stop', q };
          }}
        />
        <div class="chart-head">
          <h3 class="sub">{word}, started in {year}</h3>
          <div class="measure">
            <Segmented
              label="Show spending or balance"
              hideLegend
              size="small"
              options={[
                { value: 'spend', label: 'Spending' },
                { value: 'balance', label: 'Balance' },
              ]}
              bind:value={view.measure}
            />
          </div>
        </div>
        <Legend
          items={[
            { kind: 'median', label: 'VISTA' },
            { kind: 'compare', label: short(view.rival) },
            { kind: 'context', label: 'The other three' },
          ]}
        />
        <AgeChart xs={ages} {lines} {marks} floor={showFloor} label={yearLabel} bind:index={ageIndex} describedby="compare-year-readout" />
        <Readout id="compare-year-readout" active={ageSel !== null}>
          {#if ageSel !== null}
            <strong>Age {ages[ageSel]} ({year + ageSel})</strong>: {readOrder.map((l) => `${l.label} ${money(l.values[ageSel!], view.measure === 'spend' ? 100 : 1000)}`).join('; ')}.
          {/if}
        </Readout>
        {#if fixedNote}<p class="small">{fixedNote}</p>{/if}
        <YearOutcomes {outcomes} {rate} rival={view.rival} onrival={(r) => {
            view.rival = r;
          }} />
        <p class="small muted">Choose a strategy to draw it against VISTA. {short(view.rival)}: {ruleText(view.rival, rate).what}</p>
        <p class="links"><button type="button" class="link-button" onclick={() => showReplay(year)}>Replay {year} year by year</button></p>
        <DataTable caption={`${word} by strategy for a plan started in ${year}, today’s dollars`} columns={ageCols} rows={ageRows} />
      {:else if view.view === 'strategy' && focused}
        <div class="picks">
          <label class="pick">
            <span>Strategy</span>
            <select bind:value={view.focus}>
              {#each entries as e (e.rule)}<option value={e.rule}>{short(e.rule)}</option>{/each}
            </select>
          </label>
          <Segmented
            label="Order of start years"
            size="small"
            options={[
              { value: 'calendar', label: 'By year' },
              { value: 'rank', label: 'Hardest market first' },
            ]}
            bind:value={view.order}
          />
        </div>
        <p class="small">{ruleText(view.focus, rate).what} <strong>Strength:</strong> {ruleText(view.focus, rate).strength} <strong>Cost:</strong> {ruleText(view.focus, rate).weakness}</p>
        <h3 class="sub">{short(view.focus)} from every start year</h3>
        <p class="small muted key">
          Each bar runs from that start year’s lowest year up to its average year (the dot).{#if points.some((p) => p.o.shortAge !== null)}{' '}A cross marks a start year that fell short.{/if}{#if view.focus === 'combined' && floor > 0}{' '}The dashed line is the base, {money(floor)}.{/if}
        </p>
        <YearsChart
          {points}
          combined={view.focus === 'combined'}
          floor={view.focus === 'combined' ? floor : 0}
          calendar={view.order === 'calendar'}
          picked={year}
          bind:index={yearIndex}
          label={`${short(view.focus)}: average and lowest yearly spending for each of ${points.length} start years, today’s dollars. ${strategyLead}`}
          describedby="compare-strategy-readout"
          onpick={pickYear}
        />
        <Readout id="compare-strategy-readout" active={!!shownPoint}>
          {#if shownPoint}
            <strong>{shownPoint.year} start</strong>: average year {money(shownPoint.o.average, 100)}; lowest {money(shownPoint.o.lowest, 100)} at age {shownPoint.o.lowestAge};
            highest {money(shownPoint.o.highest, 100)}; {money(shownPoint.o.end, 1000)} left at the end{#if shownPoint.o.shortAge !== null}; <span class="bad">fell short from age {shownPoint.o.shortAge}</span>{/if}.
          {/if}
        </Readout>
        <p class="links">
          <button type="button" class="button" onclick={toYearView}>See every strategy from {year}</button>
          <span class="small muted">Select a bar to change the year.</span>
        </p>
        <DataTable
          caption={`${short(view.focus)} from every start year, today’s dollars`}
          columns={yearCols}
          rows={points.map((p) => ({ year: p.year, ...p.o }) as Record<string, unknown>)}
        />
      {:else}
        <h3 class="sub">Every year’s spending, pooled over all start years</h3>
        <Legend
          items={[
            { kind: 'median', label: 'VISTA' },
            { kind: 'compare', label: 'Comparison rules' },
            ...(floor > 0 ? [{ kind: 'floor' as const, label: `Base ${money(floor)}` }] : []),
          ]}
        />
        <p class="small muted key">Cross: the lowest single year. Bar: the middle 80% of years (10th to 90th percentile). Dot: the median year.</p>
        <CompareDots rows={dotRows} {floor} {label} bind:index describedby="compare-readout" />
        <Readout id="compare-readout" active={!!sel} hint="Point at a rule, or focus the chart and use the up and down arrow keys.">
          {#if sel}
            <strong>{ruleText(sel.rule, rate).short}</strong>: this year {money(sel.firstYear ?? NaN, 100)}; yearly spending from {money(sel.spread?.lowest, 100)}
            (lowest) to {money(sel.spread?.highest, 100)} (highest), median {money(sel.spread?.median, 100)}; {sel.summary.failedCount > 0
              ? `fell short in ${plural(sel.summary.failedCount, 'start year')}`
              : 'never fell short'}.
          {/if}
        </Readout>
        <DataTable caption={`Rules compared at a ${rateWord(rate)} starting rate, today’s dollars`} columns={cols} {rows} summary="The measures as a table" open={false} />
      {/if}

      <p class="small muted caveat">
        “Fell short” means a strategy could not pay what it set out to: the base for VISTA, and for the others the withdrawal the rule itself
        scheduled. Only VISTA has a base, so for the others a very low year is not counted as falling short. In the past only:
        {pastRecordWords(app.sim.data)}, only a handful of independent eras. Nobody retiring knew which kind of start year they had.
      </p>
      <div class="rate">
        <PercentField
          label="Starting rate for the fixed, Vanguard and Guyton-Klinger rules"
          bind:value={() => app.rate, (v) => app.setRate(v)}
          bind:message={rateMsg}
          min={RATE_LIMITS[0]}
          max={RATE_LIMITS[1]}
          digits={2}
          hint="One shared rate, so the differences come from the rules and not from where each one starts. From 2% to 10%. It is also the rate under Strategy above."
        />
      </div>
      <Fold summary="What each strategy does">
        <ul class="rules">
          {#each entries as e (e.rule)}
            {@render ruleLine(e)}
          {/each}
        </ul>
        <p class="small muted">
          All five run on the same returns, fees, haircut and outside income, and spending includes that income. VISTA cannot go below its base unless
          the money runs out. The fixed, Vanguard and Guyton-Klinger rules all start at the shared {rateWord(rate)}, not at each one’s customary rate. Each rule
          is defined, with its source, on the <a href="methodology/#comparison-rules">methodology page</a>.
        </p>
      </Fold>
    </div>
  {/if}
</Section>

{#snippet ruleLine(e: CompareBundleEntry)}
  <li>
    <span class="rule-name"><span class={['swatch', e.rule === 'combined' ? 'swatch-ink' : 'swatch-compare']} aria-hidden="true"></span>{ruleText(e.rule, rate).name}</span>
    <span class="rule-what">{ruleText(e.rule, rate).what} <em>Strength:</em> {ruleText(e.rule, rate).strength} <em>Cost:</em> {ruleText(e.rule, rate).weakness}</span>
  </li>
{/snippet}

<style>
  .rate {
    max-width: 30rem;
    margin-top: 1.25rem;
  }
  .chart-head,
  .picks,
  .links {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    justify-content: space-between;
    gap: 4px 20px;
    max-width: none;
  }
  .links {
    justify-content: flex-start;
    margin: 0.5rem 0;
  }
  .measure {
    width: 13rem;
  }
  .measure :global(.segmented-field) {
    margin: 0;
  }
  .picks {
    align-items: flex-end;
    justify-content: flex-start;
  }
  .picks :global(.segmented-field) {
    flex: 0 1 21rem;
    min-width: 17rem;
  }
  .pick {
    display: flex;
    flex-direction: column;
    gap: 4px;
    margin: 0 0 1rem;
    font-weight: 600;
    font-size: 0.95rem;
  }
  .pick select {
    min-height: 46px;
    min-width: 12rem;
    padding: 0 10px;
    font: inherit;
    font-weight: 400;
    color: var(--ink);
    background: linear-gradient(var(--stone-top), var(--stone));
    box-shadow: var(--lift-stone);
    cursor: pointer;
    border: 1px solid var(--line);
    border-radius: 12px;
  }
  .bad {
    color: var(--bad);
    font-weight: 600;
  }
  .caveat {
    margin-top: 1rem;
  }
  .body {
    transition: opacity 0.2s ease;
  }
  .body.stale {
    opacity: 0.6;
  }
  .sub {
    font-family: var(--sans);
    font-size: 1rem;
    font-weight: 700;
    margin: 0.5rem 0 0.25rem;
  }
  .key {
    margin: 0.25rem 0 0;
  }
  .rules {
    list-style: none;
    padding: 0;
    margin: 0.25rem 0 0.75rem;
    border-top: 1px solid var(--line);
  }
  .rules li {
    padding: 8px 0;
    border-bottom: 1px solid var(--rule);
    display: flex;
    flex-direction: column;
    gap: 2px;
  }
  .rule-name {
    font-weight: 700;
    display: flex;
    align-items: center;
    gap: 6px;
  }
  .rule-what {
    font-size: 0.875rem;
    max-width: 68ch;
  }
  .rule-what em {
    font-style: normal;
    font-weight: 600;
  }
  .swatch-ink {
    background: var(--ink);
  }
</style>
