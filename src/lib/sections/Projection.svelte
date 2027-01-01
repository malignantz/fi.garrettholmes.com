<!--
  "What might spending look like over the years?": spending by age across the past start years
  (10th–90th band, median), the floor, the "returns equal the assumed rate" path and the fixed-rate
  rule's median, with decade averages.
-->
<script lang="ts">
  import { app } from '../state/app.svelte';
  import Section from '../ui/Section.svelte';
  import DataTable from '../ui/DataTable.svelte';
  import Fold from '../ui/Fold.svelte';
  import Notice from '../ui/Notice.svelte';
  import Switch from '../ui/Switch.svelte';
  import type { Column } from '../ui/table';
  import AgeChart from '../charts/AgeChart.svelte';
  import type { ChartLine } from '../charts/AgeChart.svelte';
  import IncomeNote from './parts/IncomeNote.svelte';
  import Legend from './parts/Legend.svelte';
  import type { LegendItem } from './parts/Legend.svelte';
  import Readout from './parts/Readout.svelte';
  import SlotNote from './parts/SlotNote.svelte';
  import { fixedLineNote, incomeMarks, incomeStarts } from './parts/spendingSteps';
  import { rateWord } from './parts/shared.svelte';
  import { money, percent } from '../format';
  import { pastRecordWords } from '../caveat';
  import { fin, plural } from '../charts/scale';
  import { percentile } from '../../engine/aggregates';
  import { planStreams } from '../../engine/plan';

  const slot = $derived(app.sim);
  const d = $derived(slot.data);
  const pc = $derived(d?.percentiles ?? null);
  const ages = $derived(pc?.ages ?? []);
  const floor = $derived(d?.floor ?? 0);
  const year0 = $derived(app.plan.currentYear);
  const r = $derived(app.thisYear.result);

  let compareOn = $state(false);
  /** The fixed rule is not drawn against itself. */
  const isFixed = $derived(app.strategy === 'fixed');
  const showCompare = $derived(compareOn && !isFixed);
  $effect(() => {
    if (!isFixed) app.ensureCompare({ rate: app.rate });
  });
  const cmp = $derived(app.compare.data);
  const fixedRuleMedian = $derived(cmp?.fixedPercentiles?.spend.p50 ?? null);
  const ruleRate = $derived(cmp?.rate ?? app.rate);

  const streams = $derived(planStreams(app.plan));
  const starts = $derived(incomeStarts(streams.recurring, ages.length));
  const ruleNote = $derived(
    showCompare && fixedRuleMedian
      ? fixedLineNote({ name: `fixed ${rateWord(ruleRate)}`, spend: fixedRuleMedian, income: streams.income, starts, ages, median: true })
      : null,
  );

  const fixedPath = $derived(d ? d.fixed.rows.map((row) => row.spendActual) : []);

  const lines = $derived.by((): ChartLine[] => {
    if (!pc) return [];
    const out: ChartLine[] = [
      { values: fixedPath, kind: 'fixed', label: 'If returns equal the assumed rate' },
    ];
    if (showCompare && fixedRuleMedian && fixedRuleMedian.length === ages.length) {
      out.push({ values: fixedRuleMedian, kind: 'compare', label: `Fixed ${rateWord(ruleRate)} rule, median` });
    }
    out.push({ values: pc.spend.p50, kind: 'median', label: 'Median' });
    return out;
  });

  const legend = $derived.by((): LegendItem[] => {
    const items: LegendItem[] = [
      { kind: 'band', label: '10th to 90th percentile of start years' },
      { kind: 'median', label: 'Median start year' },
      { kind: 'fixed', label: `If returns equal the assumed rate, ${percent(r.r, 1)}` },
    ];
    if (showCompare && fixedRuleMedian) items.push({ kind: 'compare', label: `Fixed ${rateWord(ruleRate)} rule, median` });
    if (floor > 0) items.push({ kind: 'floor', label: 'Floor' });
    return items;
  });

  const mean = (xs: readonly number[]) => (xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : 0);
  const avgMedian = $derived(pc ? mean(pc.spend.p50) : 0);
  // Each start year's average yearly spending over the whole plan: the same measure as "Whole plan,
  // median" in the comparison, so the two sections quote the same figure.
  const lifetimes = $derived((d?.starts ?? []).map((s) => s.lifetimeAverage));
  const lifeMedian = $derived(lifetimes.length ? percentile(lifetimes, 50) : 0);
  const lifeP10 = $derived(lifetimes.length ? percentile(lifetimes, 10) : 0);
  const lowP10 = $derived.by(() => {
    if (!pc || pc.spend.p10.length === 0) return null;
    let i = 0;
    pc.spend.p10.forEach((v, j) => {
      if (v < pc.spend.p10[i]) i = j;
    });
    return { value: pc.spend.p10[i], age: ages[i] };
  });

  const lead = $derived.by(() => {
    if (!d || !pc || d.windows === 0) return 'Spending by age in today’s dollars across the past start years, with the floor.';
    const parts = [
      `Across ${plural(d.windows, 'past start year')}, the median one would have spent ${money(lifeMedian, 100)} a year on average over the whole plan; 9 in 10 start years averaged more than ${money(lifeP10, 100)}.`,
    ];
    if (lowP10) {
      if (floor > 0 && lowP10.value <= floor + 1) parts.push(`In the worst tenth of start years, spending fell to the floor of ${money(floor)}, lowest around age ${lowP10.age}.`);
      else parts.push(`The 10th-percentile line was lowest at age ${lowP10.age}, ${money(lowP10.value, 100)} a year.`);
    }
    return parts.join(' ');
  });

  let index = $state<number | null>(null);
  const sel = $derived(index !== null && pc && index < ages.length ? index : null);

  const label = $derived.by(() => {
    if (!pc || !d) return 'Chart of spending by age. No result yet.';
    return `Spending by age, in today’s dollars, from age ${ages[0]} to ${ages[ages.length - 1]}. The median start year averaged ${money(lifeMedian, 100)} a year over the plan; 9 in 10 averaged more than ${money(lifeP10, 100)}.${floor > 0 ? ` Floor ${money(floor)}.` : ''}`;
  });

  interface DecadeRow extends Record<string, unknown> {
    band: string;
    p50: number;
    p10: number;
    p90: number;
    fixed: number;
  }
  const decadeRows = $derived.by((): DecadeRow[] => {
    if (!d) return [];
    return d.decades.map((dec) => {
      const i0 = ages.indexOf(dec.fromAge);
      const i1 = ages.indexOf(dec.toAge);
      const fx = i0 >= 0 && i1 >= i0 ? mean(fixedPath.slice(i0, i1 + 1)) : NaN;
      return {
        band: dec.fromAge === dec.toAge ? `${dec.fromAge}` : `${dec.fromAge}–${dec.toAge}`,
        p50: dec.p50,
        p10: dec.p10,
        p90: dec.p90,
        fixed: fx,
      };
    });
  });
  const m100 = (v: unknown) => money(fin(v as number, NaN), 100);
  const decadeCols: Column<DecadeRow>[] = [
    { key: 'band', label: 'Ages', align: 'left' },
    { key: 'p10', label: '10th percentile', format: m100 },
    { key: 'p50', label: 'Median', format: m100 },
    { key: 'p90', label: '90th percentile', format: m100 },
    { key: 'fixed', label: 'Returns at the assumed rate', format: m100 },
  ];

  interface YearRowT extends Record<string, unknown> {
    age: number;
    year: number;
    p10: number;
    p50: number;
    p90: number;
    fixed: number;
    rule: number | null;
  }
  const yearRows = $derived.by((): YearRowT[] =>
    !pc
      ? []
      : ages.map((a, i) => ({
          age: a,
          year: year0 + i,
          p10: pc.spend.p10[i],
          p50: pc.spend.p50[i],
          p90: pc.spend.p90[i],
          fixed: fixedPath[i],
          rule: fixedRuleMedian?.[i] ?? null,
        })),
  );
  const m1 = (v: unknown) => money(typeof v === 'number' ? v : NaN);
  const yearCols = $derived<Column<YearRowT>[]>([
    { key: 'age', label: 'Age', align: 'left' },
    { key: 'year', label: 'Year' },
    { key: 'p10', label: '10th percentile', format: m1 },
    { key: 'p50', label: 'Median', format: m1 },
    { key: 'p90', label: '90th percentile', format: m1 },
    { key: 'fixed', label: 'Returns at the assumed rate', format: m1 },
    { key: 'rule', label: `Fixed ${rateWord(ruleRate)} rule, median`, format: m1 },
  ]);
</script>

<Section id="projection" title="What might spending look like over the years?" {lead} busy={app.sim.status === 'running' && !!app.sim.data}>
  <SlotNote status={slot.status} error={slot.error} hasData={!!d} />
  {#if d && pc}
    {#if d.windows === 0}
      <Notice level="caution">The plan runs longer than the data can test: no past start year has {d.horizon} years of history after it. Shorten the plan-to age to see the bands.</Notice>
    {:else}
      {#if d.fewWindows}
        <Notice level="caution" title="Few start years">
          A {d.horizon}-year plan fits only {plural(d.windows, 'start year')} of history ({d.firstStartYear} to {d.lastStartYear}). The bands below are drawn from very few, heavily overlapping periods and say little about the range of outcomes.
        </Notice>
      {/if}
      <div class={['chart-wrap', { stale: slot.status === 'running' }]}>
        <IncomeNote />
        <Legend items={legend} />
        <AgeChart xs={ages} band={{ lo: pc.spend.p10, hi: pc.spend.p90 }} {lines} marks={incomeMarks(starts)} {floor} {label} bind:index describedby="projection-readout" />
        <Readout id="projection-readout" active={sel !== null}>
          {#if sel !== null}
            <strong>Age {ages[sel]}</strong> ({year0 + sel}): median {money(pc.spend.p50[sel], 100)}; 10th percentile {money(pc.spend.p10[sel], 100)}; 90th percentile
            {money(pc.spend.p90[sel], 100)}; at the assumed rate {money(fixedPath[sel], 100)}{#if showCompare && fixedRuleMedian}; fixed {rateWord(ruleRate)} rule median {money(fixedRuleMedian[sel], 100)}{/if}.
          {/if}
        </Readout>
      </div>

      {#if !isFixed}
      <div class="switch-narrow">
        <Switch
          label={`Show the fixed ${rateWord(ruleRate)} rule’s median`}
          bind:checked={compareOn}
          hint={`The “4% rule”: take ${rateWord(ruleRate)} of the starting portfolio in the first year, then the same amount after inflation every year, whatever markets do. `}
        />
      </div>
      {/if}

      {#if ruleNote}<p class="small">{ruleNote}</p>{/if}

      <p class="small muted">From {pastRecordWords(d)}: only a handful of independent eras.</p>
      <Fold summary="How to read this chart">
        <p>
          Shaded: the 10th to 90th percentile. At the lower edge, 9 in 10 start years did better; at the upper edge, 1 in 10 did. A start year is one
          past year in which this plan could have begun; each is run for {d.horizon} years on what markets actually did next.
        </p>
        <p>
          The thin pine line is this plan if every year returned exactly the assumed {percent(r.r, 1)} after inflation and fees. It starts at this year’s
          figure, {money(r.spend, 100)}.
          {#if avgMedian > mean(fixedPath) * 1.02}In most past periods returns ran above the assumed rate, which is why the median sits above the pine
            line; that is the past, not a forecast.{:else if avgMedian < mean(fixedPath) * 0.98}With these inputs the median start year spent less than the
            pine line: past returns, after any haircut and fees, ran below the assumed rate.{/if}
        </p>
        {#if Math.abs(pc.spend.p50[0] - r.spend) >= 100}
          <p>
            At age {ages[0]} the median start year spends {money(pc.spend.p50[0], 100)}, not this year’s {money(r.spend, 100)}: each past start year
            worked out its first year from the stock valuation (CAPE) of its own January, not today’s.
          </p>
        {/if}
      </Fold>
      <Fold summary="Average spending by decade of age">
      <div class="decades" role="list">
        {#each decadeRows as row (row.band)}
          <div class="decade" role="listitem">
            <span class="dec-age">Ages {row.band}</span>
            <span class="dec-mid">{m100(row.p50)}</span>
            <span class="dec-range muted">{m100(row.p10)} – {m100(row.p90)}</span>
          </div>
        {/each}
      </div>
      <p class="small muted">Median, with the 10th to 90th percentile under it, averaged over each band of ages.</p>
      <DataTable caption="Average yearly spending by decade of age, today’s dollars" columns={decadeCols} rows={decadeRows} summary="Decade averages as a table" />
      </Fold>
      <DataTable caption="Spending by age, today’s dollars" columns={yearCols} rows={yearRows} summary="Every year as a table" />
    {/if}
  {/if}
</Section>

<style>
  .chart-wrap {
    transition: opacity 0.2s ease;
  }
  .chart-wrap.stale {
    opacity: 0.6;
  }
  .switch-narrow {
    max-width: 34rem;
    margin-top: 0.75rem;
  }
  .decades {
    display: grid;
    grid-template-columns: repeat(auto-fill, minmax(9.5rem, 1fr));
    border-top: 1px solid var(--ink);
  }
  .decade {
    display: flex;
    flex-direction: column;
    padding: 8px 10px 8px 0;
    border-bottom: 1px solid var(--rule);
    font-variant-numeric: tabular-nums lining-nums;
  }
  .dec-age {
    font-size: 0.8rem;
    color: var(--muted);
  }
  .dec-mid {
    font-family: var(--serif);
    font-size: 1.25rem;
  }
  .dec-range {
    font-size: 0.8rem;
  }
</style>
