<!-- The strategy, as a row of tiles: the one chosen is dipped in glaze, with one line about the one chosen. -->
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
    <label class={['dip', { checked: app.strategy === rule }]}>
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
  .strategy {
    display: flex;
    flex-wrap: wrap;
    gap: 10px;
    margin: 0;
    padding: 0;
    border: 0;
    min-width: 0;
  }
  label {
    flex: 1 1 auto;
    display: inline-flex;
    align-items: center;
    justify-content: center;
    min-height: 50px;
    margin-bottom: 4px;
    padding: 0 14px 4px;
    box-shadow: var(--raised);
    font-weight: 600;
    text-align: center;
    cursor: pointer;
  }
  label:active,
  label.checked {
    transform: translateY(2px);
    box-shadow: var(--pressed);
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
      min-height: 2lh;
      font-size: 0.9rem;
    }
    .strategy {
      gap: 7px;
    }
    label {
      min-height: 46px;
      padding: 0 9px 4px;
      font-size: 0.9rem;
    }
  }
</style>
