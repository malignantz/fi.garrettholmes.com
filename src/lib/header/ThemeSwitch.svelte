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

<button type="button" class="button theme-switch" onclick={next} aria-label={`Colours: ${names[choice]}. Change`}>
  <span class={['disc', choice]} aria-hidden="true"></span><span class="word">Colours</span> {names[choice]}
</button>

<style>
  .theme-switch {
    min-width: 8.9em;
    padding: 0 12px;
    font-size: 0.88rem;
  }
  .word {
    font-weight: 400;
  }
  /* Half and half for automatic, open for light, filled for dark. */
  .disc {
    width: 14px;
    height: 14px;
    border: 2px solid var(--accent);
    border-radius: 50%;
    background: linear-gradient(to right, var(--accent) 50%, transparent 50%);
  }
  .disc.light {
    background: none;
  }
  .disc.dark {
    background: var(--accent);
  }
  @media (max-width: 719px) {
    .theme-switch {
      min-width: 0;
    }
    .word {
      position: absolute;
      clip-path: inset(50%);
    }
  }
</style>
