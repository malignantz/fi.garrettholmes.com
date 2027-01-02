<!--
  The five strategies over every complete past start year at once: what each would have paid and left
  behind in the middle start year, a poor one or the worst. Choosing a row chooses the strategy for
  the whole page. Every row is always drawn, so new figures move nothing.
-->
<script lang="ts">
  import type { RuleName } from '../../engine/types';
  import { planHorizon } from '../../engine/plan';
  import { app } from '../state/app.svelte';
  import { money, moneyCompact, percent } from '../format';
  import { pastCaveat } from '../caveat';
  import Fold from '../ui/Fold.svelte';
  import Segmented from '../ui/Segmented.svelte';
  import IncomeNote from '../sections/parts/IncomeNote.svelte';
  import SlotNote from '../sections/parts/SlotNote.svelte';
  import { ACTIVE_UNTIL, scores, type Score, type ScoreView } from '../sections/parts/compareYears';
  import { ruleText } from '../sections/parts/rules';

  /** One decimal always, so $4.0m lines up with $4.2m. */
  const amount = (x: number) => moneyCompact(x).replace(/^\$(\d+)m$/, '$$$1.0m');
  const RULES: RuleName[] = ['combined', 'fixed', 'vanguard', 'gk', 'vpw'];

  $effect(() => {
    app.ensureCompare({ rate: app.rate });
  });
  const slot = $derived(app.compare);
  const c = $derived(slot.data);
  let view = $state<ScoreView>('median');
  const rows = $derived(c ? scores(c, view) : []);
  const n = $derived(rows[0]?.windows ?? 0);
  const record = $derived({ windows: n, firstStartYear: c?.startYears[0] ?? null, lastStartYear: c?.startYears[n - 1] ?? null });
  const endAge = $derived(app.plan.person1.age + planHorizon(app.plan));

  interface Measure {
    label: string;
    text: (s: Score) => string;
    /** The figure to compare, higher being better. Left out where neither direction is better. */
    rank?: (s: Score) => number;
  }
  const m100 = (x: number) => money(x, 100);
  const showEarly = $derived(app.plan.person1.age < ACTIVE_UNTIL);
  const measures = $derived<Measure[]>([
    { label: 'Succeeded', text: (s) => percent((s.windows - s.failed) / s.windows, 0), rank: (s) => -s.failed },
    { label: 'Median year', text: (s) => m100(s.medianYear), rank: (s) => s.medianYear },
    { label: 'Average year', text: (s) => m100(s.averageYear), rank: (s) => s.averageYear },
    ...(showEarly ? [{ label: `Spent by ${ACTIVE_UNTIL}`, text: (s: Score) => amount(s.early), rank: (s: Score) => s.early }] : []),
    { label: 'Lifetime total', text: (s) => amount(s.total), rank: (s) => s.total },
    { label: 'Lowest year', text: (s) => m100(s.lowest), rank: (s) => s.lowest },
    { label: 'Largest cut', text: (s) => (s.cut >= 0.005 ? percent(s.cut, 0) : 'none'), rank: (s) => -s.cut },
    { label: 'Left at death', text: (s) => amount(s.end) },
  ]);
  const cells = $derived(
    measures.map((m) => {
      const ranked = m.rank ? rows.map(m.rank) : [];
      const best = Math.max(...ranked);
      // A column where every strategy ties has no best.
      const split = ranked.some((x) => x !== best);
      return { m, best, split };
    }),
  );
</script>

<section class="scoreboard sheet" id="every-start" aria-labelledby="every-start-title">
  <div class="head">
    <h2 id="every-start-title">Every past retirement, compared</h2>
    <Segmented
      label="Which start year to show"
      hideLegend
      size="small"
      options={[
        { value: 'median', label: 'Median' },
        { value: 'poor', label: 'Poor (1 in 10)' },
        { value: 'worst', label: 'Worst' },
      ]}
      bind:value={view}
    />
  </div>

  {#if slot.status === 'error'}<SlotNote status={slot.status} error={slot.error} hasData={!!c} />{/if}

  <fieldset class={{ stale: slot.status === 'running' && !!c }} style:--columns={measures.length} aria-describedby="every-start-caveat">
    <legend class="sr-only">Strategy shown on this page</legend>
    <div class="row header" aria-hidden="true">
      <span>Strategy</span>{#each measures as m (m.label)}<span>{m.label}</span>{/each}
    </div>
    {#each RULES as rule (rule)}
      {const s = $derived(rows.find((r) => r.rule === rule))}
      <label class={['row', { on: app.strategy === rule }]}>
        <span class="name">
          <input type="radio" name="scoreboard-strategy" value={rule} checked={app.strategy === rule} onchange={() => app.setStrategy(rule)} />
          {ruleText(rule, app.rate).short}
        </span>
        {#each cells as { m, best, split } (m.label)}
          <span class={['cell', { best: s && split && m.rank?.(s) === best }]}><span class="cap">{m.label} </span>{s ? m.text(s) : c ? '–' : '…'}</span>
        {/each}
      </label>
    {/each}
  </fieldset>

  <p class="small muted caveat" id="every-start-caveat">
    {#if c && n === 0}No past start year is long enough for this plan. A shorter plan fits more of the record.
    {:else if c}In the past only: {n} overlapping start years, a handful of independent eras.{:else}Working through the past…{/if}
  </p>
  <Fold summary="How to read this">
    <p>
      Each strategy is run through every start year to age {endAge}. <strong>Median</strong> shows the middle result, <strong>Poor</strong> the one that
      1 start year in 10 did worse than, and <strong>Worst</strong> the lowest of all. Bold marks the best in a column. All figures are in today’s dollars.
    </p>
    <ul>
      <li>Each figure is ranked on its own, so a row is not one real retirement.</li>
      <li>“Succeeded” counts start years in which the strategy paid what it set out to: the base for VISTA, the scheduled amount for the others. VPW spends a share of what is left, so it cannot fail. Judge it by its lowest year.</li>
      <li>“Median year” and “Average year” describe a typical year within a retirement. “Lifetime total” adds up every year.</li>
      <li>“Left at death” has no best. A strategy that spends less early leaves more money invested, so it can both spend more in total and leave more. The price is lower spending in the early years, which a lifetime total does not show.</li>
      {#if showEarly}
        <li>
          “Spent by {ACTIVE_UNTIL}” is everything spent before age {ACTIVE_UNTIL}. In a 17-year
          <a href="https://pmc.ncbi.nlm.nih.gov/articles/PMC6890525">Swedish study</a>, leisure activity of every kind fell faster from about that age. People differ, and many stay active much longer.
        </li>
      {/if}
      <li>“Largest cut” is the biggest fall from one year to the next.</li>
    </ul>
    {#if n > 0}<p>{pastCaveat(record, app.plan)}</p>{/if}
    <IncomeNote />
  </Fold>
</section>

<style>
  /* Rises over the edge of the answer above it. */
  .scoreboard {
    position: relative;
    z-index: 1;
    margin-top: -30px;
    margin-bottom: 18px;
  }
  .head {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    justify-content: space-between;
    gap: 6px 20px;
  }
  .head h2 {
    margin: 0;
  }
  .head :global(.segmented-field) {
    margin: 0;
    flex: 0 1 22rem;
    min-width: 17rem;
  }
  .head :global(.field-head) {
    display: contents;
  }
  fieldset {
    border: 0;
    border-top: 1px solid var(--rule);
    margin: 12px 0 8px;
    padding: 0;
    min-width: 0;
    container-type: inline-size;
    font-variant-numeric: tabular-nums lining-nums;
    font-size: 0.95rem;
    transition: opacity 0.2s ease;
  }
  .stale {
    opacity: 0.6;
  }
  .row {
    display: grid;
    grid-template-columns: minmax(0, 1.7fr) repeat(var(--columns), minmax(0, 1fr));
    gap: 4px 10px;
    align-items: center;
    min-height: 46px;
    padding: 6px 8px;
    border-bottom: 1px solid var(--rule);
    cursor: pointer;
  }
  .header {
    min-height: 0;
    font-size: 0.8rem;
    color: var(--muted);
    cursor: default;
  }
  .header span:not(:first-child),
  .cell {
    text-align: right;
  }
  label:hover,
  .on {
    background: var(--wash);
  }
  label:has(input:focus-visible) {
    outline: 3px solid var(--focus);
    outline-offset: -3px;
  }
  .name {
    display: flex;
    align-items: center;
    gap: 8px;
  }
  .on .name,
  .best {
    font-weight: 700;
  }
  input {
    margin: 0;
    width: 18px;
    height: 18px;
    flex: none;
    accent-color: var(--accent);
  }
  .cap {
    position: absolute;
    width: 1px;
    height: 1px;
    overflow: hidden;
    clip-path: inset(50%);
  }
  .caveat {
    margin: 0;
    max-width: none;
    /* The same room before and after the figures arrive. */
    min-height: 3lh;
  }
  @media (min-width: 720px) {
    .caveat {
      min-height: 1lh;
    }
  }
  @container (max-width: 700px) {
    .header {
      display: none;
    }
    .row {
      grid-template-columns: repeat(4, minmax(0, 1fr));
      gap: 6px 8px;
      padding: 10px 4px;
    }
    .name {
      grid-column: 1 / -1;
      font-weight: 600;
    }
    .cell {
      text-align: left;
    }
    .cap {
      position: static;
      display: block;
      width: auto;
      height: auto;
      clip-path: none;
      font-size: 0.72rem;
      font-weight: 400;
      color: var(--muted);
    }
  }
</style>
