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
  {#if app.combined}<a href="base-and-bonus/">How it works</a>{/if}
</p>

<style>
  .strategy {
    display: flex;
    flex-wrap: wrap;
    gap: 8px;
    margin: 0;
    padding: 0;
    border: 0;
    min-width: 0;
  }
  label {
    position: relative;
    display: inline-flex;
    align-items: center;
    min-height: 44px;
    padding: 0 16px;
    border: 1px solid var(--line);
    border-radius: var(--radius);
    background: var(--surface);
    cursor: pointer;
  }
  label:hover {
    background: var(--wash);
  }
  label.checked {
    background: var(--ink);
    border-color: var(--ink);
    color: var(--paper);
    font-weight: 600;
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
  @media (max-width: 559px) {
    .line {
      min-height: 3.2em;
    }
    .strategy {
      gap: 6px;
    }
    label {
      padding: 0 12px;
      font-size: 0.95rem;
    }
  }
</style>
