<!--
  Entry (b): work the benefit out from the earnings record pasted from my Social Security.
  The record stays in this component's memory; it is kept in this browser (app.setEarnings) only
  when the reader ticks the box, and it never goes into a link.
-->
<script lang="ts">
  import { untrack } from 'svelte';
  import { app } from '../state/app.svelte';
  import MoneyField from '../ui/MoneyField.svelte';
  import NumberField from '../ui/NumberField.svelte';
  import { money, parseMoney } from '../format';
  import { readRecord, recordOutcome, rowsToText, summarizeRows } from './logic';
  import type { ComputedOutcome } from './logic';
  import type { EarningsRow } from '../../engine/ss';

  interface Props {
    who: 'person1' | 'person2';
    birthYear: number | null;
    currentYear: number;
    outcome?: ComputedOutcome;
  }
  let { who, birthYear, currentYear, outcome = $bindable() }: Props = $props();
  const uid = $props.id();

  let text = $state('');
  let rows = $state<EarningsRow[]>([]);
  let warnings = $state<string[]>([]);
  let edited = $state(false);
  let remember = $state(false);
  let stopYear = $state<number | null>(null);
  let futureSalary = $state<number | null>(null);
  let cellMsg = $state<string | null>(null);
  /** The stored text this component last wrote or read, so outside changes can be told apart. */
  let seen: string | undefined = undefined;

  const summary = $derived(summarizeRows(rows));
  const stop = $derived(stopYear ?? currentYear);
  const result = $derived(recordOutcome({ rows, birthYear, stopYear: stop, futureSalary, currentYear }));
  const counted = $derived(new Set(result.result?.years.filter((y) => y.top35 && y.source === 'record').map((y) => y.year) ?? []));
  const r = $derived(result.result);
  const plannedYears = $derived(futureSalary && futureSalary > 0 ? Math.max(0, stop - currentYear) : 0);
  $effect(() => {
    outcome = result;
  });

  function read(t: string): void {
    const r = readRecord(t, currentYear);
    rows = r.rows;
    warnings = r.warnings;
    edited = false;
  }

  function storedForm(): string {
    return edited ? rowsToText(rows) : text;
  }

  function persist(): void {
    const value = remember && text.trim() !== '' ? storedForm() : null;
    seen = value ?? undefined;
    app.setEarnings(who, value);
  }

  // A record kept on this device (or one that arrives with a saved plan) fills the box.
  $effect(() => {
    const stored = app.earnings[who];
    if (stored === seen) return;
    seen = stored;
    untrack(() => {
      if (stored) {
        text = stored;
        read(stored);
        remember = true;
      } else {
        remember = false;
      }
    });
  });

  function oninput(e: Event & { currentTarget: HTMLTextAreaElement }): void {
    text = e.currentTarget.value;
    read(text);
    if (remember) persist();
  }

  function setCell(i: number, raw: string): void {
    const v = raw.trim() === '' ? 0 : parseMoney(raw);
    if (v === null || v < 0) {
      cellMsg = `Could not read “${raw}” for ${rows[i].year}; kept ${money(rows[i].earnings)}.`;
      return;
    }
    cellMsg = null;
    rows[i] = { year: rows[i].year, earnings: v };
    edited = true;
    if (remember) persist();
  }

  function forget(): void {
    text = '';
    rows = [];
    warnings = [];
    edited = false;
    remember = false;
    persist();
  }
</script>

<div class="record">
  <p class="how">
    Sign in at <a href="https://www.ssa.gov/myaccount/" rel="noopener noreferrer">my Social Security</a>, open
    <em>Review your full earnings record</em>, select the table of years and amounts, copy it and paste it here.
    The printed Statement’s table works too.
  </p>
  <p class="privacy"><strong>The record stays in this browser. It is never sent anywhere and never put in a link.</strong></p>

  <div class="field">
    <div class="field-head"><label for={`paste-${uid}`}>Your earnings record</label></div>
    <textarea
      id={`paste-${uid}`}
      class="text-input paste"
      rows="6"
      spellcheck="false"
      autocomplete="off"
      placeholder={'Work Year   Taxed Social Security Earnings\n2025        $61,250\n2024        $58,900\n…'}
      value={text}
      {oninput}
      aria-describedby={`read-${uid}`}
    ></textarea>
  </div>

  <div class="keep">
    <label class="check">
      <input type="checkbox" bind:checked={remember} onchange={persist} disabled={text.trim() === ''} />
      <span>Remember this record on this device</span>
    </label>
    {#if text.trim() !== ''}
      <button type="button" class="link-button" onclick={forget}>Forget it</button>
    {/if}
  </div>
  <p class="field-note">
    Unticked, the record is gone when you close the page. Ticked, it is kept in this browser’s storage with
    this plan, and goes into an exported plan file only if you choose that when exporting.
  </p>

  <div id={`read-${uid}`} aria-live="polite">
    {#if text.trim() !== ''}
      {#if summary.count > 0 || summary.notRecorded.length}
        <p class="read-line">
          Read <strong>{summary.count}</strong> {summary.count === 1 ? 'year' : 'years'}, {summary.firstYear} to {summary.lastYear}{#if summary.highest};
            highest {money(summary.highest.earnings)} in {summary.highest.year}{/if}{#if summary.zeroYears}; {summary.zeroYears} with $0{/if}{#if summary.notRecorded.length};
            {summary.notRecorded.join(', ')} not yet recorded{/if}.
          {#if edited}<span class="muted">(with your corrections)</span>{/if}
        </p>
      {/if}
      {#if warnings.length}
        <ul class="warnings">
          {#each warnings as w, i (i)}<li>{w}</li>{/each}
        </ul>
      {/if}
    {/if}
  </div>

  {#if rows.length}
    <details class="data-table">
      <summary>Check and correct the {rows.length} years read</summary>
      <!-- svelte-ignore a11y_no_noninteractive_tabindex (a scrollable region must be reachable by keyboard) -->
      <div class="table-scroll years-scroll" role="region" aria-label="Years read from the record" tabindex="0">
        <table>
          <caption>Taxed Social Security earnings by year</caption>
          <thead>
            <tr><th scope="col">Year</th><th scope="col" class="num">Earnings</th><th scope="col">In the 35</th></tr>
          </thead>
          <tbody>
            {#each rows as r, i (r.year)}
              <tr>
                <th scope="row">{r.year}</th>
                <td class="num">
                  <input
                    class="cell-input"
                    type="text"
                    inputmode="decimal"
                    aria-label={`Earnings in ${r.year}`}
                    value={r.notRecorded ? '' : money(r.earnings)}
                    placeholder={r.notRecorded ? 'not recorded' : ''}
                    onchange={(e) => setCell(i, e.currentTarget.value)}
                  />
                </td>
                <td>{counted.has(r.year) ? 'yes' : ''}</td>
              </tr>
            {/each}
          </tbody>
        </table>
      </div>
      <p class="field-msg" aria-live="polite">{cellMsg ?? ''}</p>
      <p class="field-note">
        To add a missing year, add a line such as <code>2019 45000</code> to the pasted text. Changing the pasted
        text reads it afresh and drops corrections made here.
      </p>
    </details>
  {/if}

  <div class="field-row plan-row">
    <NumberField
      label="Year you stop work"
      value={stop}
      oncommit={(v) => (stopYear = v)}
      integer
      min={currentYear}
      max={currentYear + 60}
      hint={`The first year with no pay. Already stopped? Leave it at ${currentYear}.`}
    />
    <MoneyField
      label="Pay a year until then"
      bind:value={futureSalary}
      nullable
      placeholder="none"
      min={0}
      max={1e7}
      hint="Today’s dollars. Empty means no more work is counted."
    />
  </div>
  {#if plannedYears > 0 && futureSalary}
    <p class="field-note">
      Counting the record plus {plannedYears} planned {plannedYears === 1 ? 'year' : 'years'} at {money(futureSalary)}
      ({currentYear}{plannedYears > 1 ? `–${stop - 1}` : ''}).
    </p>
  {/if}

  {#if result.ok && r}
    <div class="rests">
      <p>
        This rests on your highest 35 years of pay, adjusted for wage growth: on average
        <strong>{money(result.averageYearly)} a year</strong> ({money(r.aime)} a month).
        {#if result.zeroYears > 0}
          <strong>{result.zeroYears} of the 35 years are zeros</strong>, which is why stopping early lowers the benefit.
        {:else}
          None of the 35 years is a zero.
        {/if}
      </p>
      {#if r.insured === 'no'}
        <p class="warn-line">
          This record has {r.credits} of the 40 credits needed for a retirement benefit, so the benefit is $0 unless more
          years of work are added.
        </p>
      {/if}
      <details>
        <summary>How it was worked out</summary>
        <ul class="working">
          <li>Each year capped at that year’s taxable maximum, then indexed to {r.indexingYear} wages.</li>
          <li>Highest 35 years total {money(r.top35Total)}; divided by 420 months: {money(r.aime)} a month.</li>
          <li>
            90% of the first {money(r.bendPoints[0])}, 32% up to {money(r.bendPoints[1])}, 15% above: {money(r.piaAtEligibility)}
            a month at full retirement age{r.colas.length ? `, ${money(r.pia)} after cost-of-living increases` : ''}.
          </li>
          {#each r.notes as n, i (i)}<li>{n}</li>{/each}
        </ul>
      </details>
    </div>
  {:else if result.message && text.trim() !== ''}
    <p class="field-note">{result.message}</p>
  {/if}
</div>

<style>
  .record {
    margin-top: 0.75rem;
  }
  .how,
  .privacy {
    font-size: 0.925rem;
    margin: 0 0 0.6rem;
  }
  .paste {
    font-family: ui-monospace, 'SF Mono', Menlo, Consolas, monospace;
    font-size: 0.85rem;
    line-height: 1.4;
    resize: vertical;
    min-height: 8rem;
  }
  .keep {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    justify-content: space-between;
    gap: 4px 16px;
  }
  .check {
    display: inline-flex;
    align-items: center;
    gap: 10px;
    min-height: 44px;
    cursor: pointer;
    font-size: 0.95rem;
  }
  .check input {
    width: 20px;
    height: 20px;
    margin: 0;
    accent-color: var(--near);
  }
  .read-line {
    margin: 0.75rem 0 0.25rem;
    font-size: 0.925rem;
  }
  .warnings {
    margin: 0.25rem 0 0;
    padding-left: 1.2em;
    font-size: 0.85rem;
    color: var(--muted);
  }
  .years-scroll {
    max-height: 22rem;
    overflow-y: auto;
  }
  .cell-input {
    width: 8.5em;
    min-height: 36px;
    padding: 4px 8px;
    border: 1px solid var(--line);
    border-radius: var(--radius);
    background: var(--well);
    box-shadow: var(--sink);
    color: var(--ink);
    font: inherit;
    text-align: right;
    font-variant-numeric: tabular-nums lining-nums;
  }
  .plan-row {
    margin-top: 1rem;
  }
  .rests {
    font-size: 0.925rem;
  }
  .rests p {
    margin: 0.5rem 0;
  }
  .warn-line {
    color: var(--bad);
  }
  .rests summary {
    cursor: pointer;
    min-height: 44px;
    display: inline-flex;
    align-items: center;
    text-decoration: underline;
    text-decoration-color: var(--line);
    text-underline-offset: 0.18em;
  }
  .working {
    margin: 0.25rem 0 0;
    padding-left: 1.2em;
    font-size: 0.875rem;
  }
  code {
    font-size: 0.85em;
  }
</style>
