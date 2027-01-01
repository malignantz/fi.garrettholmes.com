<!--
  The January check-in: the returning reader's path. Last year's base is carried into today's
  dollars with last year's inflation, and last year's return is read by the shock rule (when it is
  on). "Record this year" writes the year's figures to the saved plan's yearly log.
-->
<script lang="ts">
  import { tick, untrack } from 'svelte';
  import { app } from '../state/app.svelte';
  import MoneyField from '../ui/MoneyField.svelte';
  import PercentField from '../ui/PercentField.svelte';
  import { money, moneyHero, percent, percentShort } from '../format';
  import { statusSentence } from '../hero/status';
  import { saveTextFile } from '../persist/file';
  import type { LogEntry } from '../persist/storage';
  import { logCsv } from '../takeaway/csv';
  import { baseFromLog, carriedBase, carriedPlanned, inflationForLastYear, makeLogEntry } from './carry';
  import defaultsJson from '../../data/defaults.json';

  const uid = $props.id();
  const lastYear = app.year - 1;
  const j = $derived(app.plan.january);

  // The published inflation figure for last year, if the page's data has one.
  const prevRaw = (defaultsJson as { lastYearInflation?: { previousYear?: { value: number; year: number; source?: string; url?: string } } })
    .lastYearInflation?.previousYear;
  const published = inflationForLastYear(app.year, app.market.lastYearInflation, prevRaw ?? null);

  const record = $derived.by(() => {
    void app.savedPlans;
    return app.active.id ? app.store.get(app.active.id) : null;
  });
  const log = $derived<LogEntry[]>(record?.log ?? []);
  const fromLog = $derived(baseFromLog(log, app.year));

  // Pre-fill once per plan: last year's base and planned spending from the log, last year's
  // inflation from the data.
  let filledBaseFor = $state<string | null>(null);
  let filledBaseYear = $state<number | null>(null);
  let filledInflFor = new Set<string>();
  $effect(() => {
    const key = app.active.id ?? `unsaved:${app.active.name}`;
    const fl = fromLog;
    // app.prefill fills the empty field in the plan and in what was last saved, so a value the page
    // supplies does not mark the plan "not saved".
    if (fl && filledBaseFor !== key) {
      const v = Math.round(fl.entry.base * 100) / 100;
      const sp = Math.round(fl.entry.spend * 100) / 100;
      untrack(() =>
        app.prefill((p) => {
          if (p.january.lastYearBase === null) p.january.lastYearBase = v;
          if (p.january.lastYearPlanned === null) p.january.lastYearPlanned = sp;
        }),
      );
      filledBaseFor = key;
      filledBaseYear = fl.entry.year;
    }
    if (published && !filledInflFor.has(key)) {
      const v = published.value;
      untrack(() =>
        app.prefill((p) => {
          if (p.january.lastYearInflation === null) p.january.lastYearInflation = v;
        }),
      );
      filledInflFor.add(key);
    }
  });
  const baseIsFromLog = $derived(filledBaseYear !== null && fromLog !== null && j.lastYearBase !== null && Math.abs(j.lastYearBase - fromLog.entry.base) < 0.01);
  const plannedIsFromLog = $derived(filledBaseYear !== null && fromLog !== null && j.lastYearPlanned !== null && Math.abs(j.lastYearPlanned - fromLog.entry.spend) < 0.01);
  const plannedCarried = $derived(carriedPlanned(j.lastYearPlanned, j.lastYearInflation));
  const limitOn = $derived(app.plan.cutLimit.on);

  const r = $derived(app.thisYear.result);
  const shockOn = $derived(app.plan.shock.on && app.plan.floorOn && app.floor > 0);
  const status = $derived(statusSentence(r, app.plan, 'january', app.floor));
  const carried = $derived(carriedBase(j.lastYearBase, j.lastYearInflation));
  const inflShown = $derived(published !== null && j.lastYearInflation !== null && Math.abs(j.lastYearInflation - published.value) < 1e-9);

  const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
  function when(asOf: string): string {
    const m = /^(\d{4})(?:-(\d{2}))?(?:-(\d{2}))?/.exec(asOf);
    if (!m) return asOf;
    const month = m[2] ? MONTHS[Number(m[2]) - 1] : null;
    if (m[3] && month) return `${Number(m[3])} ${month} ${m[1]}`;
    return month ? `${month} ${m[1]}` : m[1];
  }

  // --- Recording -----------------------------------------------------------------------------

  const thisYearEntry = $derived(log.find((e) => e.year === app.year) ?? null);
  let note = $state('');
  let askSave = $state(false);
  let saveName = $state('');
  let saveInput: HTMLInputElement | undefined = $state();
  let said = $state('');
  let announce = $state('');
  let undo = $state<LogEntry | null>(null);
  let editing = $state<number | null>(null);
  let editText = $state('');

  function tell(text: string): void {
    said = text;
    announce = '';
    queueMicrotask(() => (announce = text));
  }

  async function recordYear(): Promise<void> {
    if (!app.active.id) {
      askSave = true;
      saveName = app.active.name === 'Your plan' || app.active.name === 'Shared plan' ? '' : app.active.name;
      await tick();
      saveInput?.focus();
      return;
    }
    write();
  }

  function write(): void {
    if (!app.active.id) return;
    const wasUnsaved = app.unsaved;
    if (wasUnsaved) app.saveCurrent();
    const entry = makeLogEntry($state.snapshot(app.plan), app.thisYear.result, app.year, new Date(), note);
    const replaced = !!thisYearEntry;
    app.store.appendLog(app.active.id, entry);
    app.refreshSaved();
    note = '';
    undo = null;
    tell(`${replaced ? 'Replaced' : 'Recorded'} ${app.year} in the log of “${app.active.name}”${wasUnsaved ? ', and saved the plan' : ''}.`);
  }

  function saveAndRecord(e: SubmitEvent): void {
    e.preventDefault();
    const name = saveName.replace(/\s+/g, ' ').trim();
    if (!name) return saveInput?.focus();
    app.saveAsNew(name);
    askSave = false;
    write();
  }

  function removeEntry(e: LogEntry): void {
    if (!app.active.id) return;
    app.store.deleteLog(app.active.id, e.year);
    app.refreshSaved();
    undo = e;
    tell(`Deleted the ${e.year} entry.`);
  }

  function undoRemove(): void {
    if (!app.active.id || !undo) return;
    app.store.appendLog(app.active.id, undo);
    app.refreshSaved();
    tell(`Brought back the ${undo.year} entry.`);
    undo = null;
  }

  async function startEdit(e: LogEntry): Promise<void> {
    editing = e.year;
    editText = e.note ?? '';
    await tick();
    document.getElementById(`${uid}-note-${e.year}`)?.focus();
  }

  function saveEdit(e: LogEntry): void {
    if (!app.active.id) return;
    const next: LogEntry = { ...e };
    const t = editText.trim();
    if (t) next.note = t;
    else delete next.note;
    app.store.replaceLog(app.active.id, e.year, next);
    app.refreshSaved();
    editing = null;
    tell(`Saved the note for ${e.year}.`);
    void tick().then(() => document.getElementById(`${uid}-edit-${e.year}`)?.focus());
  }

  function exportLog(): void {
    const name = (app.active.name || 'plan').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'plan';
    saveTextFile(`base-and-bonus-log-${name}.csv`, logCsv(log), 'text/csv');
    tell('Downloaded the log as a spreadsheet file.');
  }

  // --- Spark chart: base and planned spending by year -----------------------------------------

  const W = 320;
  const H = 90;
  const PAD = { l: 6, r: 6, t: 8, b: 18 };
  const spark = $derived.by(() => {
    if (log.length < 2) return null;
    const ys = log.map((e) => e.year);
    const y0 = Math.min(...ys);
    const y1 = Math.max(...ys);
    const top = Math.max(...log.map((e) => e.spend), 1);
    const x = (y: number) => (y1 === y0 ? W / 2 : PAD.l + ((y - y0) / (y1 - y0)) * (W - PAD.l - PAD.r));
    const y = (v: number) => H - PAD.b - (v / top) * (H - PAD.t - PAD.b);
    const line = (k: 'base' | 'spend') => log.map((e, i) => `${i === 0 ? 'M' : 'L'}${x(e.year).toFixed(1)},${y(e[k]).toFixed(1)}`).join(' ');
    return { y0, y1, x, y, base: line('base'), spend: line('spend'), top };
  });

  const statusWord = (s: LogEntry['status']) => (s === 'shock' ? 'shock year' : s === 'recovery' ? 'recovery year' : 'normal');
</script>

<section class="january" aria-labelledby={`${uid}-title`}>
  <h2 id={`${uid}-title`}>January check-in</h2>
  <p class="lead">
    Explore starts the plan fresh, as if this were its first year. The January check-in carries last year’s base forward
    with last year’s inflation{shockOn ? ', so the base paid in a shock year keeps growing, and reads last year’s return for the shock rule' : ', so the split into base and bonus carries on (with the shock rule off it does not change the amount)'}{limitOn ? `. It also carries last year’s planned spending forward, so the limit on cuts can keep this year’s from falling more than ${percentShort(app.plan.cutLimit.maxCut, 0)} below it` : ''};
    enter this January’s balance as the portfolio above.
  </p>

  <div class="fields">
    <div class="field-col">
      <MoneyField
        label={`Last year’s base (${lastYear} dollars)`}
        bind:value={app.plan.january.lastYearBase}
        nullable
        min={0}
        max={1e9}
        hint="The base you planned to spend last year, in last year’s dollars. Leave it empty in a plan’s first year."
      />
      {#if baseIsFromLog && filledBaseYear !== null}
        <p class="field-note">Filled in from your {filledBaseYear} check-in in this plan’s log.{#if fromLog && fromLog.gap > 0} That was {fromLog.gap + 1} years ago, so last year’s inflation should cover every year since.{/if}</p>
      {/if}
      {#if carried !== null}
        <p class="field-note">
          In today’s dollars: {money(carried)}{#if j.lastYearInflation !== null}, after {percentShort(j.lastYearInflation, 2)} inflation{/if}.
          This year’s base is {money(r.base)}.
        </p>
      {/if}
    </div>

    <div class="field-col">
      <PercentField
        label={`Inflation in ${lastYear}`}
        bind:value={app.plan.january.lastYearInflation}
        nullable
        allowNegative
        min={-0.5}
        max={2}
        hint="US consumer prices, December to December. It turns last year’s dollars into today’s."
      />
      {#if published}
        <p class="field-note">
          {#if inflShown}Pre-filled:{:else}The published figure is {percentShort(published.value, 2)}:{/if}
          {published.source}, as of {when(published.asOf)}.
          {#if published.url}<a href={published.url} rel="noopener noreferrer" target="_blank">Source</a>{/if}
          {#if !inflShown}<button type="button" class="link-button" onclick={() => (app.plan.january.lastYearInflation = published.value)}>Use {percentShort(published.value, 2)}</button>{/if}
        </p>
        {#if published.provisional}
          <p class="field-note warn">
            Not the final figure: it covers the months to {when(published.asOf)}. The December figure, which completes {lastYear}, is
            usually published in mid-January. Check it then and update this if it differs.
          </p>
        {/if}
        {#if app.market.lastYearInflation.stale}<p class="field-note warn">This page’s inflation figure is more than a year old.</p>{/if}
      {:else}
        <p class="field-note">This page’s data has no published figure for {lastYear} yet. Enter it from the US Bureau of Labor Statistics CPI release (CPI-U, December to December).</p>
      {/if}
    </div>

    <div class="field-col">
      <PercentField
        label={`Portfolio return in ${lastYear}`}
        bind:value={app.plan.january.lastYearReturn}
        nullable
        allowNegative
        min={-0.99}
        max={10}
        hint="As your statement shows it: before inflation, after fees, for the whole year. A fall is negative, for example −25%."
      />
      {#if !shockOn}
        <p class="field-note">The shock rule is off, so this is only recorded in the log; it does not change this year’s spending.</p>
      {/if}
    </div>

    <div class="field-col">
      <MoneyField
        label={`Last year’s planned spending (${lastYear} dollars)`}
        bind:value={app.plan.january.lastYearPlanned}
        nullable
        min={0}
        max={1e9}
        hint="The figure this page gave you to spend last year (base plus the bonus paid), in last year’s dollars. The limit on cuts compares with it. Leave it empty in a plan’s first year."
      />
      {#if plannedIsFromLog && filledBaseYear !== null}
        <p class="field-note">Filled in from your {filledBaseYear} check-in in this plan’s log.{#if fromLog && fromLog.gap > 0} That was {fromLog.gap + 1} years ago, so last year’s inflation should cover every year since.{/if}</p>
      {/if}
      {#if !limitOn}
        <p class="field-note">The limit on cuts is off, so this does not change this year’s figure.</p>
      {:else if plannedCarried === null}
        <p class="field-note warn">Left empty, the limit on cuts cannot apply this year: nothing stops this year’s spending falling more than {percentShort(app.plan.cutLimit.maxCut, 0)} below last year’s.</p>
      {:else}
        <p class="field-note">
          In today’s dollars: {money(plannedCarried)}{#if j.lastYearInflation !== null}, after {percentShort(j.lastYearInflation, 2)} inflation{/if}.
          The limit on cuts keeps this year’s spending at or above {money(plannedCarried * (1 - app.plan.cutLimit.maxCut))} while the portfolio holds that much{#if r.cutLimit.bound}; this year it applies{/if}.
        </p>
      {/if}
    </div>

    <div class="field-col">
      <MoneyField
        label={`What you actually spent in ${lastYear} (optional)`}
        bind:value={app.plan.january.lastYearSpend}
        nullable
        min={0}
        max={1e9}
        hint="For the log only, in last year’s dollars. It does not change the figure; the limit on cuts uses last year’s planned spending."
      />
    </div>
  </div>

  {#if shockOn}
    <details class="before">
      <summary>The year before last (for a recovery year)</summary>
      <p class="small muted">A fall of {percentShort(app.plan.shock.deep, 0)} or more two years ago can make this a recovery year, paying part of the bonus.</p>
      <div class="fields">
        <div class="field-col">
          <PercentField label={`Portfolio return in ${lastYear - 1}`} bind:value={app.plan.january.returnYearBefore} nullable allowNegative min={-0.99} max={10} hint="As the statement showed it." />
        </div>
        <div class="field-col">
          <PercentField label={`Inflation in ${lastYear - 1}`} bind:value={app.plan.january.inflationYearBefore} nullable allowNegative min={-0.5} max={2} hint="Only used when the shock rule reads returns after inflation." />
        </div>
      </div>
    </details>
  {/if}

  <div class={['status', { alert: r.status !== 'normal' }]}>
    <p><strong>{status.title}</strong> {status.body}</p>
    <p class="tabular">This year: {moneyHero(r.spend)} = {moneyHero(r.base)} base + {moneyHero(Math.max(r.spend - r.base, 0))} bonus.</p>
  </div>

  <div class="log">
    <h3>Yearly log</h3>
    {#if !app.active.id}
      <p class="small muted">The log belongs to a saved plan. Recording this year saves the plan first.</p>
    {/if}
    <label class="small" for={`${uid}-note`}>Note for {app.year} (optional)</label>
    <input id={`${uid}-note`} class="text-input" type="text" maxlength="500" bind:value={note} placeholder="For example, sold the rental in March" />
    <div class="row">
      <button type="button" class="button primary" onclick={recordYear}>
        {thisYearEntry ? `Record ${app.year} again (replaces the entry)` : `Record ${app.year}`}
      </button>
      {#if log.length > 0}<button type="button" class="button" onclick={exportLog}>Download the log (.csv)</button>{/if}
    </div>
    {#if app.active.id && app.unsaved}<p class="small muted">Recording also saves the plan’s current inputs.</p>{/if}

    {#if askSave}
      <form class="ask" onsubmit={saveAndRecord}>
        <label for={`${uid}-save`}>Name this plan to save it, then record {app.year}</label>
        <input id={`${uid}-save`} class="text-input" type="text" maxlength="80" bind:this={saveInput} bind:value={saveName} placeholder="For example, Base case" />
        <div class="row">
          <button type="submit" class="button primary">Save and record</button>
          <button type="button" class="button" onclick={() => (askSave = false)}>Cancel</button>
        </div>
      </form>
    {/if}

    {#if said}
      <p class="said small" role="status">
        {said}
        {#if undo}<button type="button" class="link-button" onclick={undoRemove}>Undo</button>{/if}
      </p>
    {/if}
    <p class="sr-only" aria-live="polite">{announce}</p>

    {#if log.length > 0}
      {#if spark}
        <figure class="spark">
          <figcaption class="small">
            <span class="key"><span class="swatch swatch-base" aria-hidden="true"></span> base</span>
            <span class="key"><span class="key-line" aria-hidden="true"></span> planned spending</span>
            <span class="muted">by year, each in its own year’s dollars</span>
          </figcaption>
          <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label={`Base and planned spending from ${spark.y0} to ${spark.y1}; the table below has the numbers.`}>
            <line x1={PAD.l} x2={W - PAD.r} y1={H - PAD.b} y2={H - PAD.b} class="axis" />
            {#if log.length > 1}
              <path d={spark.spend} class="l-spend" />
              <path d={spark.base} class="l-base" />
            {/if}
            {#each log as e (e.year)}
              <circle cx={spark.x(e.year)} cy={spark.y(e.spend)} r="4" class="d-spend" />
              <circle cx={spark.x(e.year)} cy={spark.y(e.base)} r="4" class="d-base" />
            {/each}
            <text x={PAD.l} y={H - 4} class="tick">{spark.y0}</text>
            {#if spark.y1 !== spark.y0}<text x={W - PAD.r} y={H - 4} class="tick end">{spark.y1}</text>{/if}
          </svg>
        </figure>
      {/if}
      <div class="table-scroll">
        <table>
          <caption>Check-ins for “{app.active.name}”, each in its own year’s dollars</caption>
          <thead>
            <tr>
              <th scope="col">Year</th>
              <th scope="col" class="num">Balance</th>
              <th scope="col" class="num">Base</th>
              <th scope="col" class="num">Bonus</th>
              <th scope="col" class="num">Planned</th>
              <th scope="col">Status</th>
              <th scope="col" class="num">Return the year before</th>
              <th scope="col" class="num">Inflation</th>
              <th scope="col" class="num">Spent the year before</th>
              <th scope="col">Note</th>
              <th scope="col"><span class="sr-only">Actions</span></th>
            </tr>
          </thead>
          <tbody>
            {#each [...log].reverse() as e (e.year)}
              <tr>
                <th scope="row">{e.year}</th>
                <td class="num">{money(e.portfolio, 1000)}</td>
                <td class="num">{money(e.base)}</td>
                <td class="num">{money(e.bonus)}</td>
                <td class="num">{money(e.spend)}</td>
                <td>{statusWord(e.status)}</td>
                <td class="num">{e.lastYearReturn === null ? '—' : percent(e.lastYearReturn, 1)}</td>
                <td class="num">{e.inflation === null ? '—' : percent(e.inflation, 1)}</td>
                <td class="num">{e.lastYearSpent === undefined ? '—' : money(e.lastYearSpent)}</td>
                <td class="note-cell">
                  {#if editing === e.year}
                    <label class="sr-only" for={`${uid}-note-${e.year}`}>Note for {e.year}</label>
                    <input id={`${uid}-note-${e.year}`} class="text-input" type="text" maxlength="500" bind:value={editText} onkeydown={(ev) => { if (ev.key === 'Enter') saveEdit(e); if (ev.key === 'Escape') { ev.stopPropagation(); editing = null; } }} />
                  {:else}
                    {e.note ?? ''}
                  {/if}
                </td>
                <td class="acts">
                  {#if editing === e.year}
                    <button type="button" class="link-button" onclick={() => saveEdit(e)}>Save note</button>
                    <button type="button" class="link-button" onclick={() => (editing = null)}>Cancel</button>
                  {:else}
                    <button type="button" class="link-button" id={`${uid}-edit-${e.year}`} onclick={() => startEdit(e)}>Edit note<span class="sr-only"> for {e.year}</span></button>
                    <button type="button" class="link-button del" onclick={() => removeEntry(e)}>Delete<span class="sr-only"> {e.year}</span></button>
                  {/if}
                </td>
              </tr>
            {/each}
          </tbody>
        </table>
      </div>
    {:else if app.active.id}
      <p class="small muted">No check-ins recorded for this plan yet.</p>
    {/if}
  </div>
</section>

<style>
  .january {
    margin: 0 0 2rem;
    padding: 1.5rem 0 1.75rem;
    border-bottom: 1px solid var(--rule);
  }
  h2 {
    margin-bottom: 0.4rem;
  }
  .lead {
    color: var(--muted);
  }
  .fields {
    display: grid;
    gap: 0 28px;
    grid-template-columns: minmax(0, 1fr);
  }
  @media (min-width: 720px) {
    .fields {
      grid-template-columns: repeat(2, minmax(0, 1fr));
    }
  }
  .field-col {
    margin-bottom: 0.5rem;
  }
  .field-note.warn,
  .warn {
    color: var(--bad);
  }
  .before {
    margin: 0.5rem 0 1rem;
  }
  .before > summary {
    min-height: 44px;
    display: inline-flex;
    align-items: center;
    cursor: pointer;
    text-decoration: underline;
    text-decoration-color: var(--line);
    text-underline-offset: 0.18em;
  }
  .status {
    margin: 1rem 0 1.5rem;
    padding: 10px 14px;
    border-left: 3px solid var(--base);
    background: var(--base-wash);
  }
  .status.alert {
    border-left-color: var(--bad);
    background: var(--bad-wash);
  }
  .status p:last-child {
    margin-bottom: 0;
  }
  h3 {
    margin: 0 0 0.5rem;
  }
  .row {
    display: flex;
    flex-wrap: wrap;
    gap: 8px;
    margin: 10px 0 6px;
  }
  .button.primary {
    background: var(--ink);
    color: var(--paper);
    border-color: var(--ink);
    font-weight: 600;
  }
  .ask {
    margin: 10px 0;
    padding: 10px 12px;
    border-left: 3px solid var(--bonus);
    background: var(--bonus-wash);
  }
  .ask label {
    font-weight: 600;
  }
  .said {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 0 12px;
  }
  .spark {
    margin: 1rem 0 0.5rem;
    max-width: 480px;
  }
  .spark figcaption {
    display: flex;
    flex-wrap: wrap;
    gap: 4px 14px;
    align-items: center;
    margin-bottom: 4px;
  }
  .key {
    display: inline-flex;
    align-items: center;
    gap: 6px;
  }
  .key-line {
    display: inline-block;
    width: 16px;
    border-top: 2px solid var(--ink);
  }
  .spark svg {
    display: block;
    width: 100%;
    height: auto;
    overflow: visible;
  }
  .axis {
    stroke: var(--rule);
    stroke-width: 1;
  }
  .l-spend,
  .l-base {
    fill: none;
    stroke-width: 2;
    stroke-linejoin: round;
  }
  .l-spend {
    stroke: var(--ink);
  }
  .l-base {
    stroke: var(--base);
  }
  .d-spend {
    fill: var(--ink);
    stroke: var(--paper);
    stroke-width: 2;
  }
  .d-base {
    fill: var(--base);
    stroke: var(--paper);
    stroke-width: 2;
  }
  .tick {
    font-size: 10px;
    fill: var(--muted);
    font-variant-numeric: tabular-nums;
  }
  .tick.end {
    text-anchor: end;
  }
  /* Keeps the screen-reader-only labels inside the scroll box (they are absolutely positioned). */
  .table-scroll {
    position: relative;
  }
  .note-cell {
    white-space: normal;
    min-width: 10rem;
  }
  .acts {
    white-space: nowrap;
  }
  .acts .link-button + .link-button {
    margin-left: 12px;
  }
  .del {
    color: var(--bad);
  }
</style>
