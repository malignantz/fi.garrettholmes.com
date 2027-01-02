<!-- The strategy, as a row of plain choices with one line about the one chosen. -->
<script lang="ts">
  import type { RuleName } from '../../engine/types';
  import { app } from '../state/app.svelte';
  import { ruleText } from '../sections/parts/rules';

  const RULES: RuleName[] = ['combined', 'fixed', 'vanguard', 'gk', 'vpw'];
  const text = (rule: RuleName) => ruleText(rule, app.rate);
</script>

<fieldset class="strategy" aria-describedby="strategy-line">
  <legend class="sr-only">Withdrawal strategy</legend>
  {#each RULES as rule (rule)}
    <label class={{ checked: app.strategy === rule }}>
      <input type="radio" name="strategy" value={rule} checked={app.strategy === rule} onchange={() => app.setStrategy(rule)} />
      <span>{text(rule).pick}</span>
    </label>
  {/each}
</fieldset>
<p class="line" id="strategy-line">
  {text(app.strategy).line}
  {#if app.combined}<a href="vista/">How it works</a>{/if}
</p>

<style>
  /* One channel across the sheet, with the chosen strategy standing up in it. */
  .strategy {
    display: grid;
    grid-template-columns: repeat(6, minmax(0, 1fr));
    gap: 4px;
    margin: 0;
    padding: 4px;
    border: 1px solid var(--line);
    border-radius: 18px;
    background: var(--well);
    box-shadow: var(--sink);
    min-width: 0;
  }
  label {
    position: relative;
    grid-column: span 2;
    display: flex;
    align-items: center;
    justify-content: center;
    min-height: 48px;
    padding: 4px 8px;
    border: 1px solid transparent;
    border-radius: 13px;
    font-size: 0.95rem;
    font-weight: 600;
    line-height: 1.15;
    text-align: center;
    cursor: pointer;
    transition:
      box-shadow 0.12s ease,
      transform 0.12s ease;
  }
  label:nth-of-type(n + 4) {
    grid-column: span 3;
  }
  label:hover:not(.checked) {
    background: linear-gradient(var(--stone-top), var(--stone));
    border-color: var(--line);
    box-shadow: var(--lift-stone);
  }
  label:active {
    transform: translateY(1px);
  }
  label.checked {
    background: linear-gradient(var(--near-top), var(--near));
    border-color: var(--near);
    box-shadow: var(--lift-near);
    color: var(--near-ink);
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
  .line {
    margin: 8px 0 0;
    color: var(--muted);
    max-width: none;
  }
  @media (max-width: 719px) {
    .line {
      min-height: 3.2em;
    }
  }
  @media (min-width: 720px) {
    .strategy {
      grid-template-columns: repeat(5, minmax(0, 1fr));
    }
    label,
    label:nth-of-type(n + 4) {
      grid-column: auto;
      font-size: 1rem;
    }
  }
</style>
