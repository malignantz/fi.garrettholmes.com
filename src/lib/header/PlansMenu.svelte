<!--
  The saved-plans menu in the header: a disclosure button with the open plan's name and an
  "unsaved" mark, opening a panel (a bottom sheet on phones) with save, open, duplicate, rename,
  delete (with undo), new, import, export and "compare with". Nothing leaves the device.
-->
<script lang="ts">
  import { tick } from 'svelte';
  import { app } from '../state/app.svelte';
  import { exportPlans, importPlans, readTextFile, saveTextFile } from '../persist/file';
  import type { ImportReport } from '../persist/file';
  import { sanitizeRecord } from '../persist/storage';
  import type { SavedPlan } from '../persist/storage';
  import ComparePlans from '../plans/ComparePlans.svelte';

  type View = 'main' | 'name' | 'confirm-delete' | 'confirm-leave';
  type Pending = { kind: 'open'; id: string } | { kind: 'new' } | { kind: 'open-record'; record: SavedPlan };

  const uid = $props.id();
  const panelId = `plans-panel-${uid}`;

  let open = $state(false);
  let view = $state<View>('main');
  let nameMode = $state<'save-as' | 'rename' | 'save-first'>('save-as');
  let nameText = $state('');
  let deleteId = $state<string | null>(null);
  let pending = $state<Pending | null>(null);
  let message = $state('');
  let announce = $state('');
  let undo = $state<{ record: SavedPlan; wasOpen: boolean } | null>(null);
  let includeEarnings = $state(false);
  let importReport = $state<ImportReport | null>(null);
  let imported = $state<SavedPlan[]>([]);
  let compareChoice = $state('');

  let wrap: HTMLElement | undefined = $state();
  let trigger: HTMLButtonElement | undefined = $state();
  let panel: HTMLElement | undefined = $state();
  let nameInput: HTMLInputElement | undefined = $state();
  let fileInput: HTMLInputElement | undefined = $state();
  let dialog: HTMLDialogElement | undefined = $state();
  let compareOpen = $state(false);

  const others = $derived(app.savedPlans.filter((p) => p.id !== app.active.id));
  const compareName = $derived(app.savedPlans.find((p) => p.id === app.compareWithId)?.name ?? null);
  const hasEarnings = $derived(!!(app.earnings.person1 || app.earnings.person2) || app.store.all().some((r) => r.earnings));

  $effect(() => {
    // Keep the compare choice on a plan that exists.
    if (!others.some((p) => p.id === compareChoice)) compareChoice = others[0]?.id ?? '';
    if (app.compareWithId && !app.savedPlans.some((p) => p.id === app.compareWithId)) app.compareWithId = null;
  });

  function say(text: string): void {
    message = text;
    announce = '';
    // A fresh string each time, so a repeated "Saved" is read out again.
    queueMicrotask(() => (announce = text));
  }

  async function toggle(): Promise<void> {
    if (open) return close(true);
    open = true;
    view = 'main';
    await tick();
    panel?.querySelector<HTMLElement>('.plans-title')?.focus();
  }

  function close(returnFocus: boolean): void {
    open = false;
    view = 'main';
    pending = null;
    importReport = null;
    if (returnFocus) trigger?.focus();
  }

  function onkeydown(e: KeyboardEvent): void {
    if (e.key === 'Escape' && open) {
      e.stopPropagation();
      if (view !== 'main') back();
      else close(true);
    }
  }

  function onfocusout(e: FocusEvent): void {
    const next = e.relatedTarget as Node | null;
    if (open && next && wrap && !wrap.contains(next) && !(dialog && dialog.contains(next))) close(false);
  }

  $effect(() => {
    const el = wrap;
    if (!el) return;
    el.addEventListener('keydown', onkeydown);
    el.addEventListener('focusout', onfocusout);
    return () => {
      el.removeEventListener('keydown', onkeydown);
      el.removeEventListener('focusout', onfocusout);
    };
  });

  function onBackdrop(): void {
    close(true);
  }

  async function back(): Promise<void> {
    view = 'main';
    pending = null;
    await tick();
    panel?.querySelector<HTMLElement>('.plans-title')?.focus();
  }

  async function askName(mode: typeof nameMode, initial: string): Promise<void> {
    nameMode = mode;
    nameText = initial;
    view = 'name';
    await tick();
    nameInput?.focus();
    nameInput?.select();
  }

  // --- Save, save as, rename ---------------------------------------------------------------

  function save(): void {
    if (!app.active.id) {
      void askName('save-as', app.active.name === 'Your plan' || app.active.name === 'Shared plan' ? '' : app.active.name);
      return;
    }
    const rec = app.saveCurrent();
    say(`Saved “${rec.name}”.`);
  }

  function submitName(e: SubmitEvent): void {
    e.preventDefault();
    const name = nameText.replace(/\s+/g, ' ').trim();
    if (!name) {
      nameInput?.focus();
      return;
    }
    if (nameMode === 'rename') {
      if (app.active.id) app.store.rename(app.active.id, name);
      app.setActiveName(name);
      app.refreshSaved();
      say(`Renamed to “${name}”.`);
      void back();
      return;
    }
    const rec = app.saveAsNew(name);
    say(`Saved “${rec.name}”.`);
    if (nameMode === 'save-first' && pending) {
      const p = pending;
      pending = null;
      finishLeave(p);
      return;
    }
    void back();
  }

  function duplicate(): void {
    if (!app.active.id) return;
    const original = app.active.name;
    const copy = app.store.duplicate(app.active.id);
    if (!copy) return;
    // The copy takes the plan as it is on screen; the original stays as last saved.
    const rec = app.store.save({ id: copy.id, name: copy.name, plan: $state.snapshot(app.plan), earnings: $state.snapshot(app.earnings) });
    app.loadPlan(rec);
    app.refreshSaved();
    say(`Made “${rec.name}” from the plan on screen and opened it. “${original}” stays as last saved.`);
  }

  // --- Delete with undo ----------------------------------------------------------------------

  async function askDelete(id: string): Promise<void> {
    deleteId = id;
    view = 'confirm-delete';
    await tick();
    panel?.querySelector<HTMLElement>('.confirm-delete')?.focus();
  }

  const deleteName = $derived(app.savedPlans.find((p) => p.id === deleteId)?.name ?? '');
  const deleteLog = $derived(app.savedPlans.find((p) => p.id === deleteId)?.checkIns ?? 0);

  function confirmDelete(): void {
    if (!deleteId) return;
    const record = app.store.get(deleteId);
    if (!record) return void back();
    const wasOpen = app.active.id === record.id;
    app.store.remove(record.id);
    if (wasOpen) app.detachActive();
    if (app.compareWithId === record.id) app.compareWithId = null;
    app.refreshSaved();
    undo = { record, wasOpen };
    say(`Deleted “${record.name}”.${wasOpen ? ' Its inputs stay on screen, unsaved.' : ''}`);
    deleteId = null;
    void back();
  }

  function undoDelete(): void {
    if (!undo) return;
    const [rec] = app.store.importRecords([undo.record]);
    if (rec && undo.wasOpen && app.active.id === null) app.attachTo(rec);
    app.refreshSaved();
    say(`Brought back “${undo.record.name}”.`);
    undo = null;
  }

  // --- Open, new, with a question first when there are unsaved changes -----------------------

  async function leave(p: Pending): Promise<void> {
    if (!app.unsaved) return finishLeave(p);
    pending = p;
    view = 'confirm-leave';
    await tick();
    panel?.querySelector<HTMLElement>('.confirm-leave')?.focus();
  }

  function saveThenLeave(): void {
    if (!pending) return;
    if (!app.active.id) {
      void askName('save-first', app.active.name === 'Your plan' || app.active.name === 'Shared plan' ? '' : app.active.name);
      return;
    }
    app.saveCurrent();
    const p = pending;
    pending = null;
    finishLeave(p);
  }

  function finishLeave(p: Pending): void {
    if (p.kind === 'new') {
      app.resetToDefaults();
      say('Opened a new plan from the defaults. It is not saved yet.');
    } else {
      const rec = p.kind === 'open' ? app.store.get(p.id) : p.record;
      if (!rec) return void back();
      app.loadPlan(rec);
      if (app.compareWithId === rec.id) app.compareWithId = null;
      say(`Opened “${rec.name}”.`);
    }
    undo = null;
    close(true);
  }

  // --- Files ---------------------------------------------------------------------------------

  function currentRecord(): SavedPlan | null {
    const stored = app.active.id ? app.store.get(app.active.id) : null;
    const { record } = sanitizeRecord(
      {
        ...(stored ?? {}),
        id: stored?.id ?? undefined,
        name: app.active.name,
        plan: $state.snapshot(app.plan),
        earnings: $state.snapshot(app.earnings),
        log: stored?.log ?? [],
      },
      app.year,
    );
    return record;
  }

  function exportThis(): void {
    const rec = currentRecord();
    if (!rec) return;
    const f = exportPlans([rec], { includeEarnings });
    saveTextFile(f.filename, f.text);
    say(`Exported “${rec.name}”${includeEarnings && rec.earnings ? ', with the earnings record' : ''}.`);
  }

  function exportAll(): void {
    const all = app.store.all();
    if (all.length === 0) return;
    const f = exportPlans(all, { includeEarnings });
    saveTextFile(f.filename, f.text);
    say(`Exported ${all.length} ${all.length === 1 ? 'plan' : 'plans'}.`);
  }

  async function onfile(e: Event & { currentTarget: HTMLInputElement }): Promise<void> {
    const file = e.currentTarget.files?.[0];
    e.currentTarget.value = '';
    if (!file) return;
    const text = await readTextFile(file);
    const report = importPlans(text, app.year);
    importReport = report;
    imported = report.records.length > 0 ? app.store.importRecords(report.records) : [];
    app.refreshSaved();
    say(report.summary + (imported.length > 0 ? ' They are now in the list of saved plans.' : ''));
  }

  // --- Compare -------------------------------------------------------------------------------

  async function startCompare(): Promise<void> {
    if (!compareChoice) return;
    app.compareWithId = compareChoice;
    close(false);
    await tick();
    showCompare();
  }

  function showCompare(): void {
    if (!dialog) return;
    compareOpen = true;
    if (!dialog.open) dialog.showModal();
  }

  function onDialogClose(): void {
    compareOpen = false;
    trigger?.focus();
  }

  function stopCompare(): void {
    app.compareWithId = null;
    dialog?.close();
  }

  const fmtDate = (iso: string) => {
    const d = new Date(iso);
    return Number.isNaN(d.getTime()) ? '' : d.toLocaleDateString('en-US', { year: 'numeric', month: 'short', day: 'numeric' });
  };
</script>

<div class="plans" bind:this={wrap}>
  <button
    type="button"
    class="plans-trigger"
    aria-expanded={open}
    aria-controls={panelId}
    bind:this={trigger}
    onclick={toggle}
  >
    <span class="sr-only">Saved plans. Open plan:</span>
    <span class="plans-name">{app.active.name}</span>
    {#if app.unsaved}<span class="plans-unsaved"><span aria-hidden="true">●</span> <span class="plans-words">not saved</span></span>{/if}
    <span class="caret" aria-hidden="true">▾</span>
  </button>

  {#if open}
    <button type="button" class="plans-backdrop" tabindex="-1" aria-hidden="true" onclick={onBackdrop}></button>
    <div class="plans-panel" id={panelId} bind:this={panel} role="region" aria-labelledby={`${panelId}-title`}>
      <div class="panel-head">
        <h2 class="plans-title" id={`${panelId}-title`} tabindex="-1">Saved plans</h2>
        <button type="button" class="link-button" onclick={() => close(true)}>Close</button>
      </div>
      <p class="first-use small muted">
        Plans are saved in this browser on this device only. Clearing site data deletes them. Export a file to keep a copy.
      </p>
      {#if app.storageNote}<p class="small warn">{app.storageNote}</p>{/if}

      {#if message}
        <div class="message small" role="status">
          {message}
          {#if undo}<button type="button" class="link-button" onclick={undoDelete}>Undo</button>{/if}
        </div>
      {/if}

      {#if view === 'name'}
        <form class="name-form" onsubmit={submitName}>
          <label for={`${panelId}-name`}>
            {nameMode === 'rename' ? 'New name' : 'Name for this plan'}
          </label>
          {#if nameMode === 'save-first'}<p class="small muted">Save this plan first, then the other one opens.</p>{/if}
          <input id={`${panelId}-name`} class="text-input" type="text" maxlength="80" autocomplete="off" bind:this={nameInput} bind:value={nameText} placeholder="For example, Base case" />
          <div class="row">
            <button type="submit" class="button primary">{nameMode === 'rename' ? 'Rename' : 'Save'}</button>
            <button type="button" class="button" onclick={back}>Cancel</button>
          </div>
        </form>
      {:else if view === 'confirm-delete'}
        <div class="confirm confirm-delete" tabindex="-1" role="group" aria-label="Confirm delete">
          <p>
            Delete “{deleteName}” from this browser?{#if deleteLog > 0} Its yearly log of {deleteLog} {deleteLog === 1 ? 'check-in' : 'check-ins'} goes with it.{/if}
            You can undo this until you leave the page.
          </p>
          <div class="row">
            <button type="button" class="button danger" onclick={confirmDelete}>Delete</button>
            <button type="button" class="button" onclick={back}>Keep it</button>
          </div>
        </div>
      {:else if view === 'confirm-leave'}
        <div class="confirm confirm-leave" tabindex="-1" role="group" aria-label="Unsaved changes">
          <p>“{app.active.name}” has changes that are not saved. What should happen to them?</p>
          <div class="row">
            <button type="button" class="button primary" onclick={saveThenLeave}>Save them first</button>
            <button type="button" class="button" onclick={() => pending && finishLeave(pending)}>Discard them</button>
            <button type="button" class="button" onclick={back}>Cancel</button>
          </div>
        </div>
      {:else}
        <div class="group">
          <h3 class="group-title">This plan</h3>
          <div class="actions">
            <button type="button" class="button primary" onclick={save}>Save</button>
            <button type="button" class="button" onclick={() => askName('save-as', app.active.id ? `${app.active.name} (2)` : '')}>Save as…</button>
            <button type="button" class="button" onclick={() => askName('rename', app.active.name)}>Rename</button>
            <button type="button" class="button" onclick={duplicate} disabled={!app.active.id} aria-describedby={app.active.id ? undefined : `${panelId}-dup-note`}>Duplicate</button>
            <button type="button" class="button" onclick={() => app.active.id && askDelete(app.active.id)} disabled={!app.active.id}>Delete</button>
          </div>
          {#if !app.active.id}<p class="small muted" id={`${panelId}-dup-note`}>Duplicate and Delete work on a saved plan; this one is not saved yet.</p>{/if}
          <button type="button" class="button wide" onclick={() => leave({ kind: 'new' })}>New plan from the defaults</button>
        </div>

        <div class="group">
          <h3 class="group-title">Open another plan</h3>
          {#if others.length === 0}
            <p class="small muted">No other saved plans in this browser yet.</p>
          {:else}
            <ul class="plan-list">
              {#each others as p (p.id)}
                <li>
                  <button type="button" class="plan-open" onclick={() => leave({ kind: 'open', id: p.id })}>
                    <span class="plan-open-name">{p.name}</span>
                    <span class="small muted">
                      saved {fmtDate(p.updatedAt)}{#if p.checkIns > 0} · {p.checkIns} {p.checkIns === 1 ? 'check-in' : 'check-ins'}{/if}
                    </span>
                  </button>
                  <button type="button" class="link-button row-delete" onclick={() => askDelete(p.id)}>Delete<span class="sr-only"> {p.name}</span></button>
                </li>
              {/each}
            </ul>
          {/if}
        </div>

        <div class="group">
          <h3 class="group-title">Compare two plans</h3>
          {#if others.length === 0}
            <p class="small muted">Save at least one other plan to compare it with this one.</p>
          {:else}
            <label class="small" for={`${panelId}-cmp`}>Compare this plan with</label>
            <div class="row">
              <select id={`${panelId}-cmp`} class="text-input select" bind:value={compareChoice}>
                {#each others as p (p.id)}<option value={p.id}>{p.name}</option>{/each}
              </select>
              <button type="button" class="button" onclick={startCompare}>Compare</button>
            </div>
            {#if compareName}
              <p class="small">
                Comparing with “{compareName}”. <button type="button" class="link-button" onclick={() => { close(false); showCompare(); }}>Show the comparison</button>
              </p>
            {/if}
          {/if}
        </div>

        <div class="group">
          <h3 class="group-title">Files</h3>
          <label class="check">
            <input type="checkbox" bind:checked={includeEarnings} />
            <span>Include my Social Security earnings record{#if !hasEarnings}{" "}<span class="muted">(none pasted)</span>{/if}</span>
          </label>
          <div class="actions">
            <button type="button" class="button" onclick={exportThis}>Export this plan</button>
            <button type="button" class="button" onclick={exportAll} disabled={app.savedPlans.length === 0}>Export all plans</button>
            <button type="button" class="button" onclick={() => fileInput?.click()}>Import from a file…</button>
          </div>
          <input class="sr-only" type="file" accept=".json,application/json" tabindex="-1" aria-hidden="true" bind:this={fileInput} onchange={onfile} />
          <p class="small muted">A file holds the plan’s inputs and its yearly log. The earnings record goes in only if the box is ticked.</p>
          {#if importReport}
            <div class="import-report small">
              {#each importReport.repaired.filter((r) => r.messages.length > 0) as r (r.name)}
                <details>
                  <summary>Repairs in “{r.name}”</summary>
                  <ul>{#each r.messages as m, i (i)}<li>{m}</li>{/each}</ul>
                </details>
              {/each}
              {#if importReport.earningsIncluded}<p>The file included an earnings record, which is kept on this device only.</p>{/if}
              {#if imported.length === 1}
                <button type="button" class="button" onclick={() => leave({ kind: 'open-record', record: imported[0] })}>Open “{imported[0].name}”</button>
              {/if}
            </div>
          {/if}
        </div>
      {/if}
    </div>
  {/if}

  <p class="sr-only" aria-live="polite">{announce}</p>

  <dialog class="compare-dialog" bind:this={dialog} onclose={onDialogClose} aria-labelledby={`${panelId}-cmp-title`}>
    {#if compareOpen && app.compareWithId}
      <ComparePlans otherId={app.compareWithId} titleId={`${panelId}-cmp-title`} onclose={() => dialog?.close()} onstop={stopCompare} />
    {/if}
  </dialog>
</div>

<style>
  .plans {
    position: relative;
  }
  .plans-trigger {
    display: inline-flex;
    align-items: center;
    gap: 0.45em;
    min-height: 40px;
    max-width: 62vw;
    padding: 0 12px;
    border: 0;
    border-radius: var(--radius);
    background: linear-gradient(var(--cap-hi), var(--cap) 60%);
    box-shadow: var(--raised);
    margin-bottom: 3px;
    color: var(--ink);
    cursor: pointer;
    font-size: 0.92rem;
  }
  .plans-trigger:hover {
    background: var(--cap-hover);
  }
  .plans-trigger:active,
  .plans-trigger[aria-expanded='true'] {
    transform: translateY(var(--travel));
    background: var(--on);
    color: var(--on-ink);
    box-shadow: var(--down);
  }
  .plans-trigger[aria-expanded='true'] :is(.caret, .plans-unsaved),
  .plans-trigger:active :is(.caret, .plans-unsaved) {
    color: inherit;
  }
  .plans-trigger[aria-expanded='true'] .caret {
    transform: rotate(180deg);
  }
  .plans-name {
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
    font-weight: 600;
  }
  .plans-unsaved {
    white-space: nowrap;
    color: var(--bad);
    font-size: 0.82rem;
  }
  /* A phone has room for the mark only; the words stay for a screen reader. */
  @media (max-width: 719px) {
    .plans-trigger {
      min-height: 44px;
      max-width: calc(100vw - 2 * var(--gutter) - 198px);
    }
    .plans-words {
      position: absolute;
      width: 1px;
      height: 1px;
      overflow: hidden;
      clip-path: inset(50%);
    }
  }
  .caret {
    color: var(--ink);
  }
  .plans-backdrop {
    position: fixed;
    inset: 0;
    z-index: 40;
    border: 0;
    padding: 0;
    background: rgba(0, 0, 0, 0.3);
    cursor: default;
  }
  .plans-panel {
    position: fixed;
    left: 0;
    right: 0;
    bottom: 0;
    z-index: 41;
    max-height: 88vh;
    overflow-y: auto;
    overscroll-behavior: contain;
    padding: 14px var(--gutter) 24px;
    background: linear-gradient(var(--case-top), var(--plate) 60px);
    color: var(--ink);
    border-radius: 12px 12px 0 0;
    box-shadow: inset 0 1px 0 var(--lit-strong), 0 0 0 1px var(--line), 0 -6px 20px var(--shade);
    text-align: left;
  }
  @media (min-width: 720px) {
    .plans-backdrop {
      background: transparent;
    }
    .plans-panel {
      position: absolute;
      left: auto;
      right: 0;
      bottom: auto;
      top: calc(100% + 6px);
      width: min(420px, 92vw);
      max-height: min(80vh, 760px);
      border-radius: 9px;
      box-shadow: inset 0 1px 0 var(--lit-strong), 0 0 0 1px var(--line), 0 3px 0 1px var(--cap-side), 0 16px 30px -4px var(--shade);
      padding: 14px 18px 18px;
    }
  }
  .panel-head {
    display: flex;
    align-items: center;
    justify-content: space-between;
  }
  .plans-title {
    font-size: 1.25rem;
  }
  .plans-title:focus {
    outline: none;
  }
  .plans-title:focus-visible {
    outline: 3px solid var(--focus);
  }
  .first-use {
    margin: 4px 0 10px;
  }
  .warn {
    color: var(--bad);
  }
  .message {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 0 12px;
    padding: 4px 10px;
    margin: 0 0 10px;
    border-radius: var(--radius);
    background: var(--window);
    box-shadow: var(--recess);
  }
  .group {
    padding: 12px 0;
    border-top: 1px solid var(--line);
    border-bottom: 0;
    box-shadow: inset 0 1px 0 var(--lit);
  }
  .group-title {
    font-size: 1rem;
    font-weight: 600;
    margin: 0 0 8px;
  }
  .actions,
  .row {
    display: flex;
    flex-wrap: wrap;
    gap: 8px;
    margin: 0 0 8px;
  }
  .row .select {
    flex: 1 1 12rem;
    width: auto;
    margin: 0;
  }


  .button.danger {
    color: var(--bad);
    font-weight: 600;
  }
  .button.wide {
    width: 100%;
    justify-content: center;
  }
  .plan-list {
    list-style: none;
    margin: 0;
    padding: 0;
  }
  .plan-list li {
    display: flex;
    align-items: center;
    gap: 8px;
    border-bottom: 1px solid var(--line);
  }
  .plan-open {
    flex: 1;
    min-width: 0;
    display: flex;
    flex-direction: column;
    align-items: flex-start;
    min-height: 48px;
    padding: 6px 4px;
    border: 0;
    background: none;
    text-align: left;
    cursor: pointer;
  }
  .plan-open:hover {
    background: var(--wash);
  }
  .plan-open-name {
    font-weight: 600;
    overflow-wrap: anywhere;
  }
  .row-delete {
    color: var(--bad);
    padding: 0 4px;
  }
  .name-form label {
    font-weight: 600;
  }
  .name-form .row {
    margin-top: 10px;
  }
  .confirm {
    padding: 10px 0;
  }
  .confirm:focus {
    outline: none;
  }
  .check {
    display: flex;
    align-items: center;
    gap: 10px;
    min-height: 44px;
    margin-bottom: 10px;
    line-height: 1.35;
    cursor: pointer;
  }
  .check input {
    width: 22px;
    height: 22px;
    margin: 0;
    flex: none;
  }
  .import-report ul {
    margin: 4px 0;
    padding-left: 1.2em;
  }
  .import-report summary {
    min-height: 44px;
    display: flex;
    align-items: center;
    cursor: pointer;
  }
  .compare-dialog {
    width: min(920px, 100vw);
    max-width: 100vw;
    max-height: 100dvh;
    margin: auto;
    padding: 0;
    border: 1px solid var(--line);
    border-radius: 10px;
    background: var(--paper);
    box-shadow: 0 20px 50px var(--shade);
    color: var(--ink);
  }
  .compare-dialog::backdrop {
    background: rgba(0, 0, 0, 0.45);
  }
  @media (max-width: 719px) {
    .compare-dialog {
      width: 100vw;
      height: 100dvh;
      max-height: 100dvh;
      border: 0;
      border-radius: 0;
    }
  }
</style>
