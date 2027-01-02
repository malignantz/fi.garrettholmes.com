<!--
  "Work out the monthly figure", under each person's Social Security fields: three ways in (a
  statement figure, the earnings record, a quick estimate), the amount at every claiming age, and
  a button that puts the chosen figure into the plan. Only the monthly amount and the claiming age
  go into the plan; the pasted record goes through app.setEarnings and never into a link.
-->
<script lang="ts">
  import { app } from '../state/app.svelte';
  import NumberField from '../ui/NumberField.svelte';
  import { money } from '../format';
  import ClaimStrip from './ClaimStrip.svelte';
  import KnownEntry from './KnownEntry.svelte';
  import QuickEntry from './QuickEntry.svelte';
  import RecordEntry from './RecordEntry.svelte';
  import SsNotes from './SsNotes.svelte';
  import { atAge, birthYearFromAge, birthYearProblem } from './logic';
  import type { ComputedOutcome, EntryMethod, KnownOutcome } from './logic';

  interface Props {
    /** Which person: 1 (you) or 2 (partner). */
    person: 1 | 2;
  }
  let { person }: Props = $props();
  const uid = $props.id();

  const who = $derived(person === 1 ? ('person1' as const) : ('person2' as const));
  const ss = $derived(app.plan.socialSecurity[who]);
  const personAge = $derived(person === 1 ? app.plan.person1.age : (app.plan.person2?.age ?? app.plan.person1.age));
  const couple = $derived(app.plan.person2 !== null);
  const year = $derived(app.year);

  // svelte-ignore state_referenced_locally (a kept record decides only the opening choice)
  let method = $state<EntryMethod>(app.earnings[person === 1 ? 'person1' : 'person2'] ? 'record' : 'known');
  let birthOverride = $state<number | null>(null);
  const birthYear = $derived(birthOverride ?? birthYearFromAge(year, personAge));
  const birthProblem = $derived(birthYearProblem(birthYear, year));

  let knownOut = $state<KnownOutcome | undefined>();
  let recordOut = $state<ComputedOutcome | undefined>();
  let quickOut = $state<ComputedOutcome | undefined>();
  const current = $derived(method === 'known' ? knownOut : method === 'record' ? recordOut : quickOut);
  const strip = $derived(current?.ok ? current.strip : []);

  /** The age picked in the strip; null follows the plan's claiming age. */
  let picked = $state<number | null>(null);
  const age = $derived(picked ?? ss.claimAge);
  const amount = $derived(atAge(strip, age));
  const inPlan = $derived(ss.mode === 'known' && ss.claimAge === age && ss.monthlyBenefitAtClaim === amount);
  let applied = $state<string | null>(null);

  const methods: { value: EntryMethod; label: string; note: string }[] = [
    { value: 'known', label: 'I know my benefit', note: 'A figure from your SSA statement.' },
    { value: 'record', label: 'From my earnings record', note: 'Paste the table from ssa.gov. The best answer.' },
    { value: 'quick', label: 'Quick estimate', note: 'Years worked and a typical pay. Rough.' },
  ];

  function use(): void {
    app.plan.socialSecurity[who].mode = 'known';
    app.plan.socialSecurity[who].claimAge = age;
    app.plan.socialSecurity[who].monthlyBenefitAtClaim = amount;
    picked = null;
    applied = `Done: the plan now counts ${money(amount)} a month from ${age}.`;
  }

  function pick(a: number): void {
    picked = a;
    applied = null;
  }

  const head = $derived(couple ? 'h4' : 'h3');
</script>

<section class="ss-panel" aria-labelledby={`ss-${uid}`} data-ss-person={person}>
  <svelte:element this={head} id={`ss-${uid}`} class="panel-head">
    Work out the monthly figure{couple ? (person === 1 ? ': you' : ': your partner') : ''}
  </svelte:element>
  <p class="field-note lead">Three ways in. Whichever you use, only the monthly amount and claiming age go into the plan.</p>

  <fieldset class="methods">
    <legend class="sr-only">How to work out the benefit</legend>
    {#each methods as m (m.value)}
      <label class={['method', { checked: method === m.value }]}>
        <input type="radio" name={`method-${uid}`} value={m.value} checked={method === m.value} onchange={() => (method = m.value)} />
        <span class="method-text"><span class="method-label">{m.label}</span><span class="method-note">{m.note}</span></span>
      </label>
    {/each}
  </fieldset>

  <NumberField
    label="Birth year"
    value={birthYear}
    oncommit={(v) => (birthOverride = v)}
    integer
    min={1900}
    max={year}
    hint={birthOverride === null
      ? `Worked out from the age ${personAge}; correct it if it is a year out.`
      : 'Sets full retirement age and which SSA tables apply.'}
  />
  {#if birthProblem}<p class="field-note">{birthProblem}</p>{/if}

  <div hidden={method !== 'known'}>
    <KnownEntry {birthYear} currentYear={year} start={ss.mode === 'known' ? ss.monthlyBenefitAtClaim : null}
      startAge={ss.claimAge} bind:outcome={knownOut} />
  </div>
  <div hidden={method !== 'record'}>
    <RecordEntry {who} {birthYear} currentYear={year} bind:outcome={recordOut} />
  </div>
  <div hidden={method !== 'quick'}>
    <QuickEntry {birthYear} currentYear={year} bind:outcome={quickOut} />
  </div>

  {#if strip.length}
    <ClaimStrip
      rows={strip}
      value={age}
      planAge={ss.mode === 'known' && atAge(strip, ss.claimAge) === ss.monthlyBenefitAtClaim ? ss.claimAge : null}
      label="Monthly benefit by claiming age, today’s dollars"
      onchange={pick}
    />
    <p class="field-note">
      Claiming at 62 is the earliest and smallest; each year of waiting adds to every later payment, up to 70. SSA pays for a month only
      if you are 62 for the whole of it, so for most people the first possible month is at 62 and 1 month (born on the 1st or 2nd of a
      month: at 62). The figure for 62 here is for 62 exactly, a little lower than that first month’s.
    </p>
    <div class="use-row">
      <button type="button" class="button" onclick={use} disabled={inPlan}>
        {inPlan ? `In the plan: ${money(amount)} from ${age}` : `Use ${money(amount)} a month from ${age}`}
      </button>
      <p class="field-note" aria-live="polite">{applied ?? ''}</p>
    </div>
    {#if ss.mode === 'known' && !inPlan}
      <p class="field-note">
        The plan now counts {money(ss.monthlyBenefitAtClaim)} a month from {ss.claimAge}.
      </p>
    {/if}
  {/if}

  {#if person === 2 || !couple}
    <SsNotes />
  {/if}
</section>

<style>
  .ss-panel {
    margin: 1rem 0 0.5rem;
    padding-top: 0.75rem;
    border-top: 1px solid var(--line);
  }
  .panel-head {
    font-family: var(--sans);
    font-size: 1rem;
    font-weight: 700;
    margin: 0;
  }
  .lead {
    margin-bottom: 0.75rem;
  }
  .methods {
    border-radius: var(--radius);
    box-shadow: var(--sunk);
    overflow: hidden;
    background: var(--surface);
    margin: 0 0 1rem;
    padding: 0;
    min-width: 0;
  }
  .method {
    position: relative;
    display: flex;
    gap: 10px;
    align-items: flex-start;
    padding: 10px 12px;
    min-height: 44px;
    cursor: pointer;
    border-bottom: 1px solid var(--rule);
  }
  .method:last-child {
    border-bottom: 0;
  }
  .method input {
    margin: 0.2em 0 0;
    width: 18px;
    height: 18px;
    flex: none;
    accent-color: var(--glaze);
  }
  .method:has(input:focus-visible) {
    outline: 3px solid var(--focus);
    outline-offset: -3px;
  }
  .method input:focus-visible {
    outline: none;
  }
  .method.checked {
    background: var(--clay);
    color: var(--clay-ink);
    box-shadow: inset 0 1px 0 var(--clay-hi), inset 0 0 0 1px var(--clay-edge);
  }
  .method.checked .method-note {
    color: inherit;
  }
  .method:hover:not(.checked) {
    background: var(--wash);
  }
  .method-text {
    display: flex;
    flex-direction: column;
  }
  .method-label {
    font-weight: 600;
    font-size: 0.95rem;
  }
  .method-note {
    font-size: 0.85rem;
    color: var(--muted);
  }
  .use-row {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 4px 12px;
    margin-top: 0.5rem;
  }
  .use-row .field-note {
    margin: 0;
  }
</style>
