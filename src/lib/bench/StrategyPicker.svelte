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
  /* A bank of keys in a bed: the one chosen stays down. */
  .strategy {
    display: flex;
    flex-wrap: wrap;
    gap: 5px;
    margin: 0;
    padding: 5px 5px 8px;
    border: 0;
    border-radius: 9px;
    background: var(--well);
    box-shadow: var(--recess);
    min-width: 0;
  }
  label {
    position: relative;
    flex: 1 1 auto;
    display: inline-flex;
    align-items: center;
    justify-content: center;
    min-height: 44px;
    padding: 0 16px;
    border-radius: var(--radius);
    background: linear-gradient(var(--cap-hi), var(--cap) 60%);
    box-shadow: var(--raised);
    font-weight: 500;
    cursor: pointer;
    transition:
      transform 0.08s ease-out,
      box-shadow 0.08s ease-out;
  }
  label:hover:not(.checked) {
    background: var(--cap-hover);
    transform: translateY(1px);
    box-shadow: var(--raised-hover);
  }
  label.checked,
  label:active:not(.checked),
  label:active {
    transform: translateY(var(--travel));
    box-shadow: var(--down);
  }
  label.checked {
    background: var(--on);
    color: var(--on-ink);
  }
  label:has(input:focus-visible) {
    outline: 3px solid var(--focus);
    outline-offset: 3px;
    z-index: 1;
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
      min-height: 3em;
    }
    label {
      padding: 0 12px;
      font-size: 0.97rem;
    }
  }
</style>
