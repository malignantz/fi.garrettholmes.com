<!--
  The monthly benefit at each claiming age 62 to 70, as a radio group of bars: pick an age with a
  click, a tap or the arrow keys. The bar is drawn in cobalt (part of what holds up the base); the
  amount is always written out, so the bar is never the only carrier of the number.
-->
<script lang="ts">
  import { money } from '../format';
  import type { StripRow } from './logic';

  interface Props {
    rows: StripRow[];
    /** The age picked. */
    value: number;
    /** The claiming age the plan uses now (marked "in the plan" when it carries this amount). */
    planAge?: number | null;
    label: string;
    onchange: (age: number) => void;
  }
  let { rows, value, planAge = null, label, onchange }: Props = $props();
  const uid = $props.id();
  const top = $derived(Math.max(1, ...rows.map((r) => r.monthly)));
</script>

<fieldset class="strip">
  <legend class="strip-legend">{label}</legend>
  <div class="strip-rows">
    {#each rows as r (r.age)}
      <label class={['strip-row', { chosen: r.age === value }]}>
        <input type="radio" name={`strip-${uid}`} value={r.age} checked={r.age === value} onchange={() => onchange(r.age)} />
        <span class="strip-age">{r.age}</span>
        <span class="strip-bar" aria-hidden="true"><span style:width={`${(100 * r.monthly) / top}%`}></span></span>
        <span class="strip-amount tabular">{money(r.monthly)}<span class="sr-only"> a month from age {r.age}</span></span>
        {#if r.age === planAge}<span class="strip-tag">in the plan</span>{/if}
      </label>
    {/each}
  </div>
</fieldset>

<style>
  .strip {
    border: 0;
    margin: 0.75rem 0 0.5rem;
    padding: 0;
    min-width: 0;
  }
  .strip-legend {
    font-weight: 600;
    font-size: 0.95rem;
    padding: 0;
    margin-bottom: 4px;
  }
  .strip-rows {
    border-radius: var(--radius);
    box-shadow: var(--sunk);
    overflow: hidden;
    background: var(--surface);
  }
  .strip-row {
    position: relative;
    display: grid;
    grid-template-columns: 2.2em 1fr auto;
    grid-template-areas: 'age bar amount' 'age tag tag';
    align-items: center;
    column-gap: 10px;
    min-height: 44px;
    padding: 4px 10px;
    cursor: pointer;
    border-bottom: 1px solid var(--rule);
    font-size: 0.925rem;
  }
  .strip-row:hover:not(.chosen) {
    background: var(--wash);
  }
  .strip-row:last-child {
    border-bottom: 0;
  }
  .strip-row input {
    position: absolute;
    opacity: 0;
    inset: 0;
    margin: 0;
    cursor: pointer;
  }
  .strip-row:has(input:focus-visible) {
    outline: 3px solid var(--focus);
    outline-offset: -3px;
  }
  .strip-age {
    grid-area: age;
    font-variant-numeric: tabular-nums lining-nums;
  }
  .strip-bar {
    grid-area: bar;
    display: block;
    height: 10px;
    background: var(--wash);
  }
  .strip-bar > span {
    display: block;
    height: 100%;
    background: var(--base);
    opacity: 0.45;
  }
  .strip-amount {
    grid-area: amount;
    text-align: right;
    min-width: 5.5ch;
    font-variant-numeric: tabular-nums lining-nums;
  }
  .strip-tag {
    grid-area: tag;
    font-size: 0.75rem;
    color: var(--muted);
  }
  .chosen {
    background: var(--clay);
    color: var(--clay-ink);
    font-weight: 700;
    box-shadow: inset 0 1px 0 var(--clay-hi), inset 0 0 0 1px var(--clay-edge);
  }
  .chosen .strip-tag {
    color: inherit;
  }
  .chosen .strip-bar > span {
    opacity: 1;
  }
</style>
