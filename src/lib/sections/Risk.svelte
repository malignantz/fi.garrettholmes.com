<!--
  "How bad did it get in the past?": floor years, failures, running out, the largest one-year cut
  and shock years, then the start-year strip (each cell replays that start year).
-->
<script lang="ts">
  import { app } from '../state/app.svelte';
  import Section from '../ui/Section.svelte';
  import DataTable from '../ui/DataTable.svelte';
  import Fold from '../ui/Fold.svelte';
  import type { Column } from '../ui/table';
  import SlotNote from './parts/SlotNote.svelte';
  import StartYearStrip from './parts/StartYearStrip.svelte';
  import { results } from './parts/shared.svelte';
  import { stripClass, STRIP_BINS } from './parts/strip';
  import { money, percent, percentShort } from '../format';
  import { pastCaveat, ssCondition } from '../caveat';
  import { lowestIsAfterRunningOut } from '../lowest';
  import { median, plural, yearRuns } from '../charts/scale';
  import type { StartYearSummary } from '../worker/protocol';

  const slot = $derived(app.sim);
  const d = $derived(slot.data);
  const risk = $derived(d?.risk ?? null);
  const floor = $derived(d?.floor ?? 0);
  const n = $derived(d?.windows ?? 0);
  const shockOn = $derived(app.combined && app.plan.shock.on && app.plan.floorOn && app.floor > 0);
  const reference = $derived(app.firstYear.spend);

  const touched = $derived(risk ? risk.floorTouches.filter((t) => t.years > 0) : []);
  const failed = $derived(risk?.failed ?? []);
  const ranOut = $derived(risk?.ranOut ?? []);
  const cut = $derived(risk?.largestCut ?? null);
  const cutYear = $derived(cut && cut.startYear !== null ? cut.startYear + cut.k : null);
  const limitAtCut = $derived(!!cut && app.combined && app.plan.cutLimit.on && Math.abs(cut.share - app.plan.cutLimit.maxCut) < 1e-6);
  const shockCounts = $derived(risk ? risk.shocks.map((s) => s.shock) : []);
  const shockTypical = $derived(median(shockCounts));
  const shockMost = $derived.by(() => {
    if (!risk || risk.shocks.length === 0) return null;
    let best = risk.shocks[0];
    for (const s of risk.shocks) if (s.shock > best.shock) best = s;
    return best;
  });
  const lowAfter = $derived(lowestIsAfterRunningOut(risk));
  const years = (xs: { startYear: number | null }[]) => yearRuns(xs.map((x) => x.startYear).filter((y): y is number => y !== null));

  const lead = $derived.by(() => {
    if (!risk || n === 0) return 'Start years that fell to the base, years the base could not be paid, and the largest one-year cut.';
    const bits: string[] = [];
    if (floor > 0) {
      bits.push(
        failed.length > 0
          ? `In ${plural(failed.length, 'of the ' + n + ' start years', 'of the ' + n + ' start years')} the base of ${money(floor)} could not be paid at some point.`
          : touched.length > 0
            ? `In ${touched.length} of the ${n} start years spending fell to the base of ${money(floor)}, but the base was always paid.`
            : `In none of the ${n} start years did spending fall to the base of ${money(floor)}.`,
      );
    }
    else if (risk.lowestSpend) {
      if (!app.combined) bits.push(ranOut.length > 0 ? `In ${ranOut.length} of the ${n} start years the money would have run out.` : `In none of the ${n} start years would the money have run out.`);
      bits.push(`${app.combined ? 'With the base off, no start year can fail; the' : 'The'} ${lowAfter ? 'least paid in a year after that' : 'lowest single year'} was ${money(risk.lowestSpend.value, 100)}${risk.lowestSpend.startYear !== null ? `, in the ${risk.lowestSpend.startYear} start year` : ''}.`);
    }
    if (cut) bits.push(`The sharpest one-year cut was ${percent(cut.share, 0)}${cutYear ? `, in ${cutYear}` : ''}.`);
    return bits.join(' ') || `${n} start years tested.`;
  });

  interface Row extends Record<string, unknown> {
    year: number;
    lowest: number;
    average: number;
    first10: number;
    floorYears: number;
    failedYears: number;
    shock: number;
    end: number;
    cls: string;
  }
  const rows = $derived.by((): Row[] =>
    (d?.starts ?? []).map((s: StartYearSummary) => ({
      year: s.startYear,
      lowest: s.lowestSpend,
      average: s.lifetimeAverage,
      first10: s.firstDecadeAverage,
      floorYears: s.floorYears,
      failedYears: s.failedYears,
      shock: s.shockYears,
      end: s.endBalance,
      cls: STRIP_BINS[stripClass(s, floor, reference)].label,
    })),
  );
  const m = (v: unknown) => money(typeof v === 'number' ? v : NaN);
  const cols = $derived<Column<Row>[]>([
    { key: 'year', label: 'Start year', align: 'left' },
    { key: 'lowest', label: 'Lowest year', format: m },
    { key: 'first10', label: 'First 10 years, average', format: m },
    { key: 'average', label: 'Whole plan, average', format: m },
    ...(floor > 0
      ? [
          { key: 'floorYears', label: 'Years at the base' },
          { key: 'failedYears', label: 'Years the base was not paid' },
        ]
      : []),
    ...(shockOn ? [{ key: 'shock', label: 'Shock years' }] : []),
    { key: 'end', label: 'Left at the end', format: m },
    { key: 'cls', label: 'Shading', align: 'left' as const },
  ]);
</script>

<Section id="risk" title="How bad did it get in the past?" {lead} busy={app.sim.status === 'running' && !!app.sim.data}>
  <SlotNote status={slot.status} error={slot.error} hasData={!!d} />
  {#if d && risk && n > 0}
    <div class={['body', { stale: slot.status === 'running' }]}>
      <dl class="facts">
        {#if floor > 0}
          <div class="fact">
            <dt>Could not pay the base</dt>
            {#if failed.length > 0}
              <dd class="v bad"><span aria-hidden="true">×&nbsp;</span>{failed.length} of {n} start years</dd>
              <dd class="note">
                {years(failed)}. {#each failed.slice(0, 4) as f, i (i)}{i > 0 ? '; ' : ''}{f.startYear}: first at age {f.firstAge}, {plural(f.years, 'year')}{/each}{failed.length > 4 ? '; …' : ''}.
              </dd>
            {:else}
              <dd class="v">None of {n}</dd>
              <dd class="note caveat">
                In the past only, {ssCondition(app.plan)}.
              </dd>
            {/if}
          </div>
          <div class="fact">
            <dt>Fell to the base</dt>
            <dd class="v">{touched.length} of {n} start years</dd>
            <dd class="note">{touched.length > 0 ? `${plural(risk.floorYears, 'year')} at the base in all, ${plural(Math.max(...touched.map((t) => t.years)), 'year')} at most in one start year.` : 'Spending stayed above the base in every start year.'}</dd>
          </div>
        {/if}
        <div class="fact">
          <dt>Ran out of money</dt>
          {#if ranOut.length > 0}
            <dd class="v bad"><span aria-hidden="true">×&nbsp;</span>{ranOut.length} of {n} start years</dd>
            <dd class="note">{years(ranOut)}: the portfolio could not pay the planned spending, first at age {Math.min(...ranOut.map((r) => r.firstAge))}.</dd>
          {:else}
            <dd class="v">None of {n}</dd>
            <dd class="note caveat">In the past start years only.</dd>
          {/if}
        </div>
        <div class="fact fact-key">
          <dt>Largest one-year cut in spending</dt>
          {#if cut}
            <dd class="v">{percent(cut.share, 0)}</dd>
            <dd class="note">
              {money(cut.from, 100)} to {money(cut.to, 100)}{cutYear ? ` in ${cutYear}` : ''}, at age {cut.age}, in the {cut.startYear} start year.{#if limitAtCut}{' '}Without the limit on cuts it would have been larger.{/if}
            </dd>
          {:else}
            <dd class="v">None</dd>
            <dd class="note">Spending never fell from one year to the next.</dd>
          {/if}
        </div>
        <div class="fact">
          <dt>{lowAfter ? 'Least paid in a year, after the money ran out' : 'Lowest year of spending'}</dt>
          {#if risk.lowestSpend}
            <dd class="v">{money(risk.lowestSpend.value, 100)}</dd>
            <dd class="note">
              At age {risk.lowestSpend.age}{risk.lowestSpend.startYear !== null ? ` in the ${risk.lowestSpend.startYear} start year (${risk.lowestSpend.startYear + risk.lowestSpend.k})` : ''}.
            </dd>
          {/if}
        </div>
        {#if shockOn || risk.shockYears > 0}
          <div class="fact">
            <dt>Shock years (part or all of the bonus held back)</dt>
            <dd class="v">{Math.round(shockTypical)} typical</dd>
            <dd class="note">
              {shockMost ? `Most: ${shockMost.shock} in the ${shockMost.startYear} start year.` : ''} Recovery years in all: {risk.recoveryYears}.
            </dd>
          </div>
        {/if}
      </dl>
      <p class="small">{pastCaveat(d, app.plan)} The future can be worse than any of them.</p>
      <Fold summary="More about these figures">
        {#if cut && app.combined}
          <p>
            {#if limitAtCut}The largest cut is the limit on cuts at work: spending was held at {percentShort(1 - app.plan.cutLimit.maxCut, 0)} of the year before. Where several years tie, the earliest start year is shown.{:else if app.combined && !shockOn}The shock rule is off: the largest cut comes from the balance falling and the spending being worked out again from it.{/if}
            {#if shockOn && app.plan.cutLimit.on}The limit on cuts does not stop the shock rule’s own cut.{/if}
          </p>
        {/if}
        <p>
          The returns outside the US are one construction of the record; others give different counts. To see what a worse future would do, set the
          return haircut under “What if the future is worse”.
        </p>
      </Fold>

      <h3 class="sub">Every start year</h3>
      <p class="small">
        Each cell is one start year, shaded by the lowest yearly spending it reached, compared with this year’s figure of {money(reference, 100)}.
        {#if floor > 0}A dot marks a start year that fell to the base; a cross, one that could not pay it.{/if} Select a year to show it in the replay below and in the picture at the top.
      </p>
      <StartYearStrip starts={d.starts} {floor} {reference} selected={results.replayYear} onpick={(y) => (results.replayYear = y)} {shockOn} />
      <DataTable caption="Each start year, today’s dollars" columns={cols} {rows} />
    </div>
  {/if}
</Section>

<style>
  .body {
    transition: opacity 0.2s ease;
  }
  .body.stale {
    opacity: 0.6;
  }
  .facts {
    display: grid;
    grid-template-columns: repeat(auto-fit, minmax(15rem, 1fr));
    gap: 0 28px;
    margin: 0 0 1rem;
    border-top: 1px solid var(--line);
  }
  .fact {
    padding: 10px 0 12px;
    border-bottom: 1px solid var(--rule);
  }
  dt {
    font-size: 0.85rem;
    color: var(--muted);
  }
  dd {
    margin: 0;
  }
  .v {
    font-family: var(--display);
    font-weight: 680;
    letter-spacing: -0.02em;
    font-size: 1.4rem;
    line-height: 1.25;
    font-variant-numeric: tabular-nums lining-nums;
  }
  .fact-key .v {
    font-size: 1.9rem;
  }
  .v.bad {
    color: var(--bad);
  }
  .note {
    font-size: 0.85rem;
    color: var(--ink);
    margin-top: 2px;
  }
  .caveat {
    color: var(--muted);
  }
  .sub {
    font-family: var(--sans);
    font-size: 1rem;
    font-weight: 700;
    margin: 1.5rem 0 0.25rem;
  }
</style>
