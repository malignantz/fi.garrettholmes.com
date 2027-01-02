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

<!-- Two test tiles, one for each glaze the page comes in; the one in use stands forward. -->
<button type="button" class="button theme-switch" onclick={next} aria-label={`Colours: ${names[choice]}. Change`}>
  <span class={['glazes', choice]} aria-hidden="true"><i></i><i></i></span>
  <span class="word">Colours</span> <span class="name">{names[choice]}</span>
</button>

<style>
  .theme-switch {
    font-size: 0.92rem;
    padding: 0 12px;
  }
  .word {
    font-weight: 400;
  }
  .name {
    min-width: 2.4em;
    text-align: left;
  }
  .glazes {
    display: inline-flex;
    gap: 2px;
  }
  i {
    width: 10px;
    height: 18px;
    border-radius: 2px;
    border: 1px solid var(--clay-edge);
    border-bottom: 4px solid var(--clay-side);
    background: #b9ccc1;
    transition: transform 0.15s;
  }
  i + i {
    background: #17100d;
  }
  .light i:first-child,
  .dark i + i {
    transform: translateY(-3px);
    box-shadow: 0 0 0 1px var(--clay-ink);
  }
  @media (max-width: 719px) {
    .word {
      position: absolute;
      width: 1px;
      height: 1px;
      overflow: hidden;
      clip-path: inset(50%);
    }
  }
</style>
