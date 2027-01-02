<!--
  The strategy: five keys in one tray, each with a small drawing of how spending moves under it
  (shapes.ts). One raised cap marks the choice and glides to the next one.
-->
<script lang="ts">
  import type { RuleName } from '../../engine/types';
  import { app } from '../state/app.svelte';
  import { ruleText } from '../sections/parts/rules';
  import { SHAPES, SHAPE_START } from './shapes';

  const RULES: RuleName[] = ['combined', 'fixed', 'vanguard', 'gk', 'vpw'];
  const text = (rule: RuleName) => ruleText(rule, app.rate);
  const TOP = Math.max(...RULES.flatMap((r) => SHAPES[r].spend));
  /** One bar for each year, from `from` up to `to`. */
  const bars = (to: number[], from?: number[]) => to.map((v, i) => `M${i + 0.1} ${TOP - (from?.[i] ?? 0)}V${TOP - v}h.8V${TOP - (from?.[i] ?? 0)}z`).join('');
</script>

<fieldset class="strategy" aria-describedby="strategy-line" style:--i={RULES.indexOf(app.strategy)}>
  <legend class="sr-only">Withdrawal strategy</legend>
  {#each RULES as rule (rule)}
    {const s = $derived(SHAPES[rule])}
    <label class={{ checked: app.strategy === rule }}>
      <input type="radio" name="strategy" value={rule} checked={app.strategy === rule} onchange={() => app.setStrategy(rule)} />
      <svg viewBox={`0 0 30 ${TOP}`} preserveAspectRatio="none" aria-hidden="true">
        {#if s.base}
          <path class="base" d={bars(s.base)} />
          <path class="bonus" d={bars(s.spend, s.base)} />
        {:else}
          <path class="plain" d={bars(s.spend)} />
        {/if}
      </svg>
      <span>{text(rule).pick}</span>
    </label>
  {/each}
</fieldset>
<div class="under">
  <p class="line" id="strategy-line">
    {text(app.strategy).line}
    {#if app.combined}<a href="vista/">How it works</a>{/if}
  </p>
  <p class="shapes-note">Drawn: 30 years of spending from a {SHAPE_START} start.</p>
</div>

<style>
  .strategy {
    position: relative;
    display: grid;
    grid-template-columns: repeat(5, minmax(0, 1fr));
    margin: 0;
    padding: 5px;
    border: 1px solid var(--line);
    border-radius: var(--r-tray);
    background: var(--surface);
    box-shadow: inset 0 2px 4px var(--edge);
    min-width: 0;
  }
  .strategy::before {
    content: '';
    position: absolute;
    inset: 5px auto 5px 5px;
    width: calc((100% - 10px) / 5);
    border: 2px solid var(--accent);
    border-radius: 10px;
    background: var(--cap);
    box-shadow: var(--lift-cap-hover);
    transform: translateX(calc(var(--i) * 100%));
    transition: transform 0.3s var(--glide);
  }
  label {
    position: relative;
    display: flex;
    flex-direction: column;
    gap: 6px;
    padding: 9px 16px 8px;
    border-radius: 10px;
    cursor: pointer;
    font-weight: 600;
    font-size: 0.95rem;
    line-height: 1.15;
    color: var(--muted);
  }
  /* A hairline between neighbours, away from the cap. */
  label + label::before {
    content: '';
    position: absolute;
    left: 0;
    top: 14px;
    bottom: 14px;
    width: 1px;
    background: var(--rule);
  }
  label.checked::before,
  label.checked + label::before {
    opacity: 0;
  }
  label:hover {
    color: var(--ink);
  }
  label:not(.checked):hover {
    background: var(--wash);
  }
  label:active svg {
    transform: translateY(1px);
  }
  label.checked {
    color: var(--accent);
    font-weight: 700;
  }
  label:has(input:focus-visible) {
    outline: 3px solid var(--focus);
    outline-offset: 2px;
  }
  input {
    position: absolute;
    inset: 0;
    margin: 0;
    opacity: 0;
    cursor: pointer;
  }
  svg {
    display: block;
    width: 100%;
    height: 38px;
    border-bottom: 1px solid var(--line);
  }
  .base {
    fill: var(--base);
  }
  .bonus {
    fill: var(--bonus);
  }
  .plain {
    fill: var(--compare);
  }
  .under {
    display: flex;
    flex-wrap: wrap;
    align-items: baseline;
    justify-content: space-between;
    gap: 0 24px;
    margin-top: 8px;
  }
  .under p {
    margin: 0;
    max-width: none;
  }
  .line {
    font-size: 0.95rem;
  }
  .shapes-note {
    font-size: 0.82rem;
    color: var(--muted);
  }
  @media (max-width: 719px) {
    .strategy {
      margin-inline: -6px;
      padding: 4px;
    }
    .strategy::before {
      inset: 4px auto 4px 4px;
      width: calc((100% - 8px) / 5);
    }
    label {
      align-items: center;
      gap: 5px;
      padding: 8px 5px 6px;
      font-size: 0.75rem;
      text-align: center;
      letter-spacing: -0.015em;
    }
    label span {
      display: grid;
      place-items: center;
      min-height: 2.3em;
    }
    svg {
      height: 30px;
    }
    .line {
      min-height: 3em;
      line-height: 1.5;
    }
  }
</style>
