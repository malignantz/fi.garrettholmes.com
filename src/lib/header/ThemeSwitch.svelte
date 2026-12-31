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
  <span class="muted">Colours</span> {names[choice]}
</button>
