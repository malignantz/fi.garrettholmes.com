<!--
  "Take it with you": a one-page printout, a link that reopens these inputs, spreadsheet files,
  a yearly calendar reminder, and a plain-language summary to copy. Files are made in the browser
  (Blob + a[download]); nothing is sent anywhere, and the address bar is never touched.
-->
<script lang="ts">
  import { app } from '../state/app.svelte';
  import Fold from '../ui/Fold.svelte';
  import Section from '../ui/Section.svelte';
  import { encodePlan } from '../persist/link';
  import type { LinkablePlan } from '../persist/link';
  import { saveTextFile } from '../persist/file';
  import { percentilesCsv, startYearsCsv, workingCsv } from '../takeaway/csv';
  import { reminderIcs } from '../takeaway/ics';
  import { plainSummary } from '../takeaway/summary';
  import { SITE_URL } from '../site';

  const uid = $props.id();
  let link = $state('');
  let linkField: HTMLInputElement | undefined = $state();
  let announce = $state('');
  let copiedWhat = $state<'link' | 'summary' | null>(null);
  let fileNote = $state('');

  const summary = $derived(plainSummary(app.plan, app.thisYear, app.sim.data));
  const sim = $derived(app.sim.data);
  const stamp = $derived(`${app.year}`);
  const slug = $derived((app.active.name || 'plan').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'plan');

  function tell(text: string): void {
    announce = '';
    queueMicrotask(() => (announce = text));
  }

  function makeLink(): void {
    const here = typeof location !== 'undefined' ? location.origin + location.pathname : SITE_URL + '/';
    link = here + encodePlan($state.snapshot(app.plan) as LinkablePlan, app.active.name, { rule: app.strategy, rate: app.rate });
    copiedWhat = null;
    queueMicrotask(() => linkField?.select());
    tell('Link made. It is in the field below.');
  }

  async function copy(text: string, what: 'link' | 'summary', field?: HTMLInputElement | HTMLTextAreaElement): Promise<void> {
    let ok = false;
    try {
      await navigator.clipboard.writeText(text);
      ok = true;
    } catch {
      if (field) {
        field.select();
        try {
          ok = document.execCommand('copy');
        } catch {
          ok = false;
        }
      }
    }
    copiedWhat = ok ? what : null;
    tell(ok ? 'Copied.' : 'Could not copy here: select the text and copy it by hand.');
  }

  function download(name: string, text: string, type: string, label: string): void {
    saveTextFile(name, text, type);
    fileNote = `Downloaded ${label}.`;
    tell(fileNote);
  }

  const csvType = 'text/csv;charset=utf-8';
  function csvWorking(): void {
    download(`withdrawal-${slug}-${stamp}-working.csv`, workingCsv(app.resolved, app.thisYear.result, app.thisYear.floor), csvType, 'this year’s working');
  }
  function csvPercentiles(): void {
    if (!sim) return;
    download(`withdrawal-${slug}-${stamp}-by-age.csv`, percentilesCsv(sim.percentiles, app.year), csvType, 'the projection by age');
  }
  function csvStarts(): void {
    if (!sim) return;
    download(`withdrawal-${slug}-${stamp}-start-years.csv`, startYearsCsv(sim.starts), csvType, 'the start-year summaries');
  }
  function ics(): void {
    download('withdrawal-january-reminder.ics', reminderIcs({ year: app.year + 1, siteUrl: SITE_URL, now: new Date() }), 'text/calendar;charset=utf-8', 'the calendar reminder');
  }

  let summaryField: HTMLTextAreaElement | undefined = $state();
</script>

<Section id="take-away" title="Take it with you" lead="To print, to share, to work on, or to come back to in January.">
  <div class="blocks">
  <div class="block">
    <h3>A one-page summary</h3>
    <p>The figure, the inputs, the working in brief and the past record. Choose “Save as PDF” in the print window to keep a file.</p>
    <button type="button" class="button" onclick={() => window.print()}>Print or save as PDF</button>
  </div>

  <div class="block">
    <h3>A link to these inputs</h3>
    <p>
      The link holds this plan’s inputs after the # mark, so they are not sent to this site’s server when the link is opened. Anyone
      with the link can read them. It never includes a pasted earnings record or your yearly log.
    </p>
    <button type="button" class="button" onclick={makeLink}>{link ? 'Make the link again' : 'Make a link'}</button>
    {#if link}
      <div class="copy-row">
        <label class="sr-only" for={`${uid}-link`}>Link to this plan</label>
        <input id={`${uid}-link`} class="text-input" type="text" readonly value={link} bind:this={linkField} onfocus={(e) => e.currentTarget.select()} />
        <button type="button" class="button" onclick={() => copy(link, 'link', linkField)}>{copiedWhat === 'link' ? 'Copied' : 'Copy'}</button>
      </div>
      <p class="small muted">It reflects the inputs when you made it; make it again after changes. {link.length.toLocaleString('en-US')} characters.</p>
    {/if}
  </div>

  <div class="block">
    <h3>Spreadsheet files</h3>
    <p>Comma-separated files that open in any spreadsheet. Amounts are in today’s dollars and rates are decimals (0.04 is 4%).</p>
    <div class="buttons">
      {#if app.combined}<button type="button" class="button" onclick={csvWorking}>This year’s working</button>{/if}
      <button type="button" class="button" onclick={csvPercentiles} disabled={!sim}>Spending and balance by age</button>
      <button type="button" class="button" onclick={csvStarts} disabled={!sim}>Each past start year</button>
    </div>
    {#if !sim}<p class="small muted">The by-age and start-year files are ready once the past record has been worked out.</p>{/if}
  </div>

  {#if app.combined}
  <div class="block">
    <h3>A reminder for next January</h3>
    <p>
      A calendar file for the first Saturday of each January, when the check-in is due. It holds a short note and this site’s
      address, nothing about your plan, and needs no email address.
    </p>
    <button type="button" class="button" onclick={ics}>Download the reminder (.ics)</button>
  </div>
  {/if}
  </div>
  {#if fileNote}<p class="small" role="status">{fileNote}</p>{/if}

  {#if app.combined}
  <Fold summary="The plan in a paragraph, to copy">
    <label class="sr-only" for={`${uid}-summary`}>Plain-language summary of this plan</label>
    <textarea id={`${uid}-summary`} class="text-input summary" readonly rows="7" bind:this={summaryField} value={summary}></textarea>
    <button type="button" class="button" onclick={() => copy(summary, 'summary', summaryField)}>{copiedWhat === 'summary' ? 'Copied' : 'Copy the paragraph'}</button>
  </Fold>
  {/if}

  <p class="sr-only" aria-live="polite">{announce}</p>
</Section>

<style>
  .blocks {
    display: grid;
    grid-template-columns: repeat(auto-fit, minmax(min(100%, 18rem), 1fr));
    gap: 1.5rem 2.5rem;
    margin-bottom: 1rem;
  }
  .block {
    min-width: 0;
  }
  .block p {
    font-size: 0.925rem;
  }
  h3 {
    margin: 0 0 0.4rem;
  }
  .copy-row {
    display: flex;
    gap: 8px;
    margin-top: 10px;
    max-width: 44rem;
  }
  .copy-row .text-input {
    margin: 0;
    flex: 1;
    min-width: 0;
    font-size: 0.85rem;
  }
  .buttons {
    display: flex;
    flex-wrap: wrap;
    gap: 8px;
  }
  .button:disabled {
    opacity: 0.5;
    cursor: not-allowed;
  }
  .summary {
    max-width: 44rem;
    resize: vertical;
    line-height: 1.5;
    margin-bottom: 8px;
    font-size: 0.95rem;
  }
</style>
