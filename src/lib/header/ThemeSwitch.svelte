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
  <span class={['disc', choice]} aria-hidden="true"></span> <span class="word">Colours</span> {names[choice]}
</button>

<style>
  button.theme-switch.header-button {
    background: linear-gradient(var(--stone-top), var(--stone));
    border-color: var(--line);
    box-shadow: var(--lift-stone);
  }
  button.theme-switch.header-button:hover {
    box-shadow: var(--lift-high);
  }
  button.theme-switch.header-button:active {
    background: var(--well);
    box-shadow: var(--sink);
  }
  .word {
    color: color-mix(in srgb, var(--ink) 82%, var(--stone));
    font-weight: 400;
  }
  /* Day, night, or half of each when the device decides. */
  .disc {
    width: 14px;
    height: 14px;
    border: 1.5px solid var(--ink);
    border-radius: 50%;
  }
  .disc.dark {
    background: var(--ink);
  }
  .disc.system {
    background: linear-gradient(to right, transparent 50%, var(--ink) 50%);
  }
</style>
