<!--
  How each strategy did from one start year: a row per strategy, base and bonus first. The other rows
  are radio buttons that choose which one the chart draws against it.
-->
<script lang="ts">
  import type { RuleName } from '../../../engine/types';
  import { money, percent } from '../../format';
  import type { Outcome } from './compareYears';
  import { ruleText } from './rules';

  interface Props {
    outcomes: Outcome[];
    rate: number;
    rival: RuleName;
    onrival: (r: RuleName) => void;
  }
  let { outcomes, rate, rival, onrival }: Props = $props();
  const uid = $props.id();
  const cells = (o: Outcome) => [
    { cap: 'Average year', text: money(o.average, 100) },
    { cap: 'Lowest year', text: `${money(o.lowest, 100)}`, sub: `age ${o.lowestAge}` },
    { cap: 'Largest cut', text: o.cut >= 0.005 ? percent(o.cut, 0) : 'none' },
    { cap: 'Left at the end', text: money(o.end, 1000) },
  ];
</script>

<fieldset class="outcomes">
  <legend class="sr-only">Strategy to draw against base and bonus</legend>
  <div class="row header" aria-hidden="true">
    <span>Strategy</span><span>Average year</span><span>Lowest year</span><span>Largest cut</span><span>Left at the end</span>
  </div>
  {#each outcomes as o (o.rule)}
    {#if o.rule === 'combined'}
      <div class="row own">{@render body(o)}</div>
    {:else}
      <label class={['row', 'option', { on: o.rule === rival }]}>
        {@render body(o)}
      </label>
    {/if}
  {/each}
</fieldset>

{#snippet body(o: Outcome)}
  <span class="name">
    {#if o.rule !== 'combined'}<input type="radio" name={`rival-${uid}`} value={o.rule} checked={o.rule === rival} onchange={() => onrival(o.rule)} />{/if}
    <span class={['key', o.rule === 'combined' ? 'k-own' : o.rule === rival ? 'k-rival' : 'k-rest']} aria-hidden="true"></span>
    <span>
      {ruleText(o.rule, rate).short}
      {#if o.shortAge !== null}<span class="short">✕ fell short from age {o.shortAge}</span>{/if}
    </span>
  </span>
  {#each cells(o) as c (c.cap)}
    <span class="cell"><span class="cap">{c.cap} </span>{c.text}{#if c.sub}<span class="sub"> {c.sub}</span>{/if}</span>
  {/each}
{/snippet}

<style>
  .outcomes {
    border: 0;
    margin: 1rem 0 0.5rem;
    padding: 0;
    min-width: 0;
    container-type: inline-size;
    font-variant-numeric: tabular-nums lining-nums;
    font-size: 0.95rem;
    border-top: 1px solid var(--ink);
  }
  .row {
    display: grid;
    grid-template-columns: minmax(0, 1.9fr) repeat(4, minmax(0, 1fr));
    gap: 4px 12px;
    align-items: center;
    min-height: 48px;
    padding: 6px 8px;
    border-bottom: 1px solid var(--rule);
  }
  .header {
    min-height: 0;
    font-size: 0.8rem;
    color: var(--muted);
  }
  .header span:not(:first-child),
  .cell {
    text-align: right;
  }
  .option {
    cursor: pointer;
  }
  .option:hover,
  .option.on {
    background: var(--wash);
  }
  .option:has(input:focus-visible) {
    outline: 3px solid var(--focus);
    outline-offset: -3px;
  }
  .own,
  .option.on .name {
    font-weight: 700;
  }
  .own .cell {
    font-weight: 400;
  }
  .name {
    display: flex;
    align-items: center;
    gap: 8px;
  }
  input {
    margin: 0;
    width: 18px;
    height: 18px;
    flex: none;
    accent-color: var(--ink);
  }
  .own .name {
    padding-left: 26px;
  }
  .key {
    flex: none;
    width: 18px;
    border-top: 2.25px solid var(--ink);
  }
  .k-rival {
    border-top: 2px solid var(--compare);
  }
  .k-rest {
    border-top: 1px solid var(--compare);
    opacity: 0.5;
  }
  .short {
    display: block;
    font-size: 0.8rem;
    font-weight: 600;
    color: var(--bad);
  }
  .sub {
    display: block;
    font-size: 0.8rem;
    color: var(--muted);
  }
  .cap {
    position: absolute;
    width: 1px;
    height: 1px;
    overflow: hidden;
    clip-path: inset(50%);
  }
  @container (max-width: 560px) {
    .header {
      display: none;
    }
    .row {
      grid-template-columns: repeat(2, minmax(0, 1fr));
      padding: 10px 4px;
    }
    .name {
      grid-column: 1 / -1;
    }
    .cell {
      text-align: left;
      padding-left: 26px;
    }
    .cap {
      position: static;
      display: block;
      width: auto;
      height: auto;
      clip-path: none;
      font-size: 0.8rem;
      color: var(--muted);
    }
    .sub {
      display: inline;
      margin-left: 0.4em;
    }
  }
</style>
