<!--
  Two plans side by side: the open plan (as it is on screen) and a saved plan. The inputs that
  differ, this year's figures, and the past-record figures from a simulation of each. The saved
  plan's simulation runs in its own engine slot, so it never disturbs the page's own results.
-->
<script lang="ts">
  import { app } from '../state/app.svelte';
  import { carriedFloor, floorSource, planThisYear, withFloor } from '../../engine/plan';
  import type { PlanThisYear } from '../../engine/plan';
  import type { SimBundle } from '../worker/protocol';
  import { money, moneyHero } from '../format';
  import { pastRecordWords } from '../caveat';
  import { planDifferences } from './diff';

  interface Props {
    otherId: string;
    titleId: string;
    onclose: () => void;
    onstop: () => void;
  }
  let { otherId, titleId, onclose, onstop }: Props = $props();

  const january = $derived(app.mode === 'january');
  const other = $derived.by(() => {
    void app.savedPlans;
    return app.store.get(otherId);
  });
  let simB = $state<SimBundle | null>(null);
  const workedOutB = $derived(!!other && floorSource(other.plan, { january }) === 'worked-out');
  // The saved plan's fixed costs come from its simulation; the total needs no waiting.
  const tB = $derived<PlanThisYear | null>(
    other ? planThisYear(workedOutB ? withFloor(other.plan, simB?.floor ?? 0) : floorSource(other.plan, { january }) === 'carried' ? withFloor(other.plan, carriedFloor(other.plan)) : other.plan, { january }) : null,
  );
  const diffs = $derived(other ? planDifferences(app.plan, other.plan, { january }) : []);

  let simBStatus = $state<'running' | 'ready' | 'error'>('running');
  $effect(() => {
    const plan = other ? $state.snapshot(other.plan) : null;
    const j = january;
    if (!plan) return;
    simB = null;
    simBStatus = 'running';
    app.engine
      .request('simulate', { plan, january: j }, 'plans-compare')
      .then((b) => {
        if (b) {
          simB = b;
          simBStatus = 'ready';
        }
      })
      .catch(() => (simBStatus = 'error'));
  });

  let swapAsk = $state(false);
  let note = $state('');

  function median(xs: number[]): number | null {
    if (xs.length === 0) return null;
    const s = [...xs].sort((a, b) => a - b);
    const m = (s.length - 1) / 2;
    return (s[Math.floor(m)] + s[Math.ceil(m)]) / 2;
  }

  interface Row {
    label: string;
    a: string;
    b: string;
    note?: string;
  }

  function simRows(sim: SimBundle | null): (string | null)[] {
    if (!sim) return [null, null, null, null, null];
    const lifetime = median(sim.starts.map((s) => s.lifetimeAverage));
    const low = sim.risk.lowestSpend;
    return [
      lifetime === null ? '—' : moneyHero(lifetime),
      low ? `${moneyHero(low.value)}${low.startYear !== null ? ` (${low.startYear} start)` : ''}` : '—',
      sim.floor > 0 ? `${sim.risk.floorTouches.length} of ${sim.windows}` : 'no base',
      sim.floor > 0 ? `${sim.risk.failed.length} of ${sim.windows}` : 'no base',
      `${money(sim.endBalances.p50, 1000)} (10th percentile ${money(sim.endBalances.p10, 1000)})`,
    ];
  }

  const rows = $derived.by<Row[]>(() => {
    if (!tB) return [];
    const a = app.thisYear.result;
    const b = tB.result;
    const paid = (r: typeof a) => Math.max(r.spend - r.base, 0);
    const sa = simRows(app.sim.data);
    const sb = simRows(simB);
    const wait = 'working…';
    const knownB = !workedOutB || simB !== null;
    return [
      { label: 'This year’s spending', a: moneyHero(a.spend), b: moneyHero(b.spend) },
      { label: 'Base', a: app.floorKnown ? moneyHero(a.base) : wait, b: knownB ? moneyHero(b.base) : wait },
      { label: 'Bonus paid', a: app.floorKnown ? moneyHero(paid(a)) : wait, b: knownB ? moneyHero(paid(b)) : wait },
      { label: 'A month', a: money(a.spend / 12, 10), b: money(b.spend / 12, 10) },
      { label: 'Median lifetime spending', a: sa[0] ?? wait, b: sb[0] ?? wait, note: 'Average yearly spending over the whole plan, for the middle start year.' },
      { label: 'Lowest year in the past', a: sa[1] ?? wait, b: sb[1] ?? wait },
      { label: 'Start years that touched the base', a: sa[2] ?? wait, b: sb[2] ?? wait },
      { label: 'Start years where the base could not be paid', a: sa[3] ?? wait, b: sb[3] ?? wait },
      { label: 'Balance at the plan-to age (median)', a: sa[4] ?? wait, b: sb[4] ?? wait },
    ];
  });

  function swap(): void {
    if (!other) return;
    if (!app.active.id || app.unsaved) {
      swapAsk = true;
      return;
    }
    doSwap();
  }

  function doSwap(): void {
    if (!other) return;
    if (!app.active.id || app.unsaved) app.saveCurrent();
    const prev = app.active.id;
    app.loadPlan(other);
    app.compareWithId = prev;
    swapAsk = false;
    note = `Opened “${other.name}”. The plan you had open is now the one it is compared with.`;
  }
</script>

<div class="compare">
  <div class="head">
    <h2 id={titleId}>Compare two plans</h2>
    <button type="button" class="link-button" onclick={onclose}>Close</button>
  </div>

  {#if !other}
    <p>The saved plan to compare with is no longer in this browser.</p>
    <button type="button" class="button" onclick={onstop}>Stop comparing</button>
  {:else}
    <p class="small muted">
      <strong class="ink">Open</strong> is the plan on screen, as it is now{app.unsaved ? ', including changes not yet saved' : ''}.
      <strong class="ink">Saved</strong> is “{other.name}” as last saved. Both use {january ? 'the January check-in figures each plan holds' : 'Explore mode (no January figures)'}, and today’s dollars.
    </p>

    <div class="table-scroll">
      <table class="cmp">
        <caption>This year and the past record</caption>
        <thead>
          <tr>
            <th scope="col"><span class="sr-only">Measure</span></th>
            <th scope="col" class="num">Open: {app.active.name}</th>
            <th scope="col" class="num">Saved: {other.name}</th>
          </tr>
        </thead>
        <tbody>
          {#each rows as r (r.label)}
            <tr>
              <th scope="row">{r.label}{#if r.note}<span class="row-note">{r.note}</span>{/if}</th>
              <td class="num" data-label={`Open: ${app.active.name}`}>{r.a}</td>
              <td class="num" data-label={`Saved: ${other.name}`}>{r.b}</td>
            </tr>
          {/each}
        </tbody>
      </table>
    </div>
    {#if simBStatus === 'error'}<p class="small warn">The past record for “{other.name}” could not be worked out.</p>{/if}
    <p class="small muted">
      The past record is {pastRecordWords(app.sim.data)}, from markets that stayed open: only a handful of independent eras. A plan that never failed
      there could still fail in a future that is worse.
    </p>

    <h3>Inputs that differ</h3>
    {#if diffs.length === 0}
      <p class="small">None: the two plans have the same inputs.</p>
    {:else}
      <div class="table-scroll">
        <table class="cmp">
          <caption class="sr-only">Inputs that differ</caption>
          <thead>
            <tr>
              <th scope="col">Input</th>
              <th scope="col">Open</th>
              <th scope="col">Saved</th>
            </tr>
          </thead>
          <tbody>
            {#each diffs as d (d.key)}
              <tr>
                <th scope="row">{d.label}</th>
                <td class="wrap" data-label="Open">{d.a}</td>
                <td class="wrap" data-label="Saved">{d.b}</td>
              </tr>
            {/each}
          </tbody>
        </table>
      </div>
    {/if}

    {#if note}<p class="small" role="status">{note}</p>{/if}
    {#if swapAsk}
      <div class="ask small" role="group" aria-label="Save before swapping">
        <p>To swap, the open plan is saved first{app.active.id ? '' : ` as “${app.active.name}”`}, so it can be the one compared with.</p>
        <div class="row">
          <button type="button" class="button" onclick={doSwap}>Save and swap</button>
          <button type="button" class="button" onclick={() => (swapAsk = false)}>Cancel</button>
        </div>
      </div>
    {/if}
    <div class="row">
      <button type="button" class="button" onclick={swap}>Swap: open “{other.name}”</button>
      <button type="button" class="button" onclick={onstop}>Stop comparing</button>
    </div>
  {/if}
</div>

<style>
  .compare {
    padding: 16px var(--gutter) 24px;
  }
  .head {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 12px;
    margin-bottom: 8px;
  }
  h2 {
    font-size: 1.4rem;
  }
  h3 {
    margin: 1.25rem 0 0.5rem;
    font-size: 1.1rem;
  }
  .ink {
    color: var(--ink);
  }
  .warn {
    color: var(--bad);
  }
  /* Keeps the screen-reader-only labels inside the scroll box (they are absolutely positioned). */
  .table-scroll {
    position: relative;
  }
  td.wrap,
  th[scope='row'] {
    white-space: normal;
    min-width: 7rem;
  }
  /* Phones: each measure on its own line, the two plans side by side under it. */
  @media (max-width: 599px) {
    .cmp thead {
      position: absolute;
      width: 1px;
      height: 1px;
      overflow: hidden;
      clip-path: inset(50%);
    }
    .cmp tbody tr {
      display: grid;
      grid-template-columns: minmax(0, 1fr) minmax(0, 1fr);
      border-bottom: 1px solid var(--rule);
    }
    .cmp tbody th {
      grid-column: 1 / -1;
      border-bottom: 0;
      padding-bottom: 0;
      font-weight: 600;
    }
    .cmp tbody td {
      border-bottom: 0;
      text-align: left;
      white-space: normal;
      min-width: 0;
      overflow-wrap: anywhere;
    }
    .cmp tbody td::before {
      content: attr(data-label);
      display: block;
      font-size: 0.75rem;
      color: var(--muted);
    }
    .cmp tbody tr:last-child {
      border-bottom: 0;
    }
  }
  .row-note {
    display: block;
    font-size: 0.78rem;
    color: var(--muted);
  }
  .row {
    display: flex;
    flex-wrap: wrap;
    gap: 8px;
    margin-top: 12px;
  }
  .ask {
    margin-top: 12px;
    padding: 8px 12px;
    border-radius: var(--radius);
    box-shadow: inset 0 0 0 1px var(--bonus);
    background: var(--bonus-wash);
  }
</style>
