<script lang="ts">
  import { onMount } from 'svelte';
  import { applyTheme, readTheme } from '../theme';
  import type { ThemeChoice } from '../theme';

  let choice = $state<ThemeChoice>('system');
  onMount(() => {
    choice = readTheme();
  });
  const order: ThemeChoice[] = ['system', 'light', 'dark'];
  const names: Record<ThemeChoice, string> = { system: 'Auto', light: 'Light', dark: 'Dark' };

  function next(): void {
    choice = order[(order.indexOf(choice) + 1) % order.length];
    applyTheme(choice);
  }
</script>

<button type="button" class="header-button theme-switch" onclick={next} aria-label={`Colours: ${names[choice]}. Change`}>
  <span class="muted">Colours</span>
  <span class={['knob', choice]} aria-hidden="true"></span>
  <span class="name">{names[choice]}</span>
</button>

<style>
  /* A three-position knob. The line on it points left, up or right. */
  .theme-switch {
    gap: 8px;
  }
  .knob {
    position: relative;
    width: 26px;
    height: 26px;
    border-radius: 50%;
    background: linear-gradient(var(--cap-hi), var(--cap));
    box-shadow: var(--raised-low);
  }
  .knob::after {
    content: '';
    position: absolute;
    left: 12px;
    top: 2px;
    width: 2px;
    height: 11px;
    border-radius: 1px;
    background: var(--ink);
    transform-origin: 50% 11px;
    transition: transform 0.14s ease-out;
  }
  .knob.system::after {
    transform: rotate(-50deg);
  }
  .knob.dark::after {
    transform: rotate(50deg);
  }
  .theme-switch:hover .knob {
    background: var(--cap-hover);
  }
  .theme-switch:active .knob {
    box-shadow: var(--down);
  }
  .name {
    min-width: 2.4em;
    text-align: left;
  }
</style>
