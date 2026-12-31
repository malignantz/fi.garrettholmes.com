<!--
  "How do the standard rules compare?": the combined rule against fixed, Vanguard dynamic,
  Guyton-Klinger and VPW on the same inputs, with one shared starting rate.
-->
<script lang="ts">
  import { app } from '../state/app.svelte';
  import Section from '../ui/Section.svelte';
  import DataTable from '../ui/DataTable.svelte';
  import PercentField from '../ui/PercentField.svelte';
  import type { Column } from '../ui/table';
  import CompareDots from './parts/CompareDots.svelte';
  import type { DotRow } from './parts/CompareDots.svelte';
  import Legend from './parts/Legend.svelte';
  import Readout from './parts/Readout.svelte';
  import SlotNote from './parts/SlotNote.svelte';
  import { rateWord, results } from './parts/shared.svelte';
  import { ruleText } from './parts/rules';
  import { money, percent } from '../format';
  import { pastRecordWords } from '../caveat';
  import { plural, yearRuns } from '../charts/scale';
  import type { CompareBundleEntry } from '../worker/protocol';

  $effect(() => {
    app.ensureCompare({ rate: results.compareRate });
  });
  const slot = $derived(app.compare);
  const c = $derived(slot.data);
  const rate = $derived(c?.rate ?? results.compareRate);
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
  const lead = $derived.by(() => {
    if (entries.length === 0 || n === 0) return 'The same inputs through the 4% rule and three other well-known rules.';
    const most = best((e) => e.summary.lifetime.median);
    const steadiest = best((e) => e.summary.lowestYear.worst);
    const failing = entries.filter((e) => e.summary.failedCount > 0);
    const bits = [];
    if (most) bits.push(`${ruleText(most.rule, rate).short} spent the most over a whole plan in the median start year (${money(most.summary.lifetime.median, 100)} a year)`);
    if (steadiest) {
      const why = steadiest.rule === 'combined' && floor > 0 ? ', the only one of the five with a floor,' : '';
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
</script>

<Section id="compare" title="How do the standard rules compare?" {lead} busy={app.compare.status === 'running' && !!app.compare.data}>
  <div class="rate">
    <PercentField
      label="Starting rate for the fixed, Vanguard and Guyton-Klinger rules"
      bind:value={results.compareRate}
      bind:message={rateMsg}
      min={0.03}
      max={0.06}
      digits={2}
      hint="One shared rate, so the differences come from the rules and not from where each one starts. From 3% to 6%."
    />
  </div>

  <SlotNote status={slot.status} error={slot.error} hasData={!!c} what="five rules over the past start years" />
  {#if c && entries.length > 0}
    <div class={['body', { stale: slot.status === 'running' }]}>
      <h3 class="sub">Every year’s spending, pooled over all start years</h3>
      <Legend
        items={[
          { kind: 'median', label: 'Base and bonus' },
          { kind: 'compare', label: 'Comparison rules' },
          ...(floor > 0 ? [{ kind: 'floor' as const, label: `Floor ${money(floor)}` }] : []),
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

      <ul class="rules">
        {#each entries as e (e.rule)}
          {@render ruleLine(e)}
        {/each}
      </ul>
      <p class="small muted">
        “Fell short” means the rule could not pay what it set out to: the floor for base and bonus, and for the others the withdrawal the rule itself
        scheduled for that year. Vanguard dynamic, Guyton-Klinger and VPW have no minimum, so a low year is not a shortfall for them: their worst single
        year shows how low spending went. Base and bonus has a floor by design, so its worst year cannot be below the floor unless the money runs out. The fixed, Vanguard and Guyton-Klinger rules all start at the shared
        {rateWord(rate)} here, not at each one’s customary rate, so the comparison shows how the rules react to markets rather than where they start.
        All five run on the same returns, fees, haircut and outside income: {pastRecordWords(app.sim.data)}, only a handful of independent eras. Each rule
        is defined, with its source, on the <a href="methodology/#comparison-rules">methodology page</a>.
      </p>
      <DataTable caption={`Rules compared at a ${rateWord(rate)} starting rate, today’s dollars`} columns={cols} {rows} summary="The measures as a table" open={false} />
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
    margin: 1.25rem 0 0.75rem;
    border-top: 1px solid var(--ink);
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
