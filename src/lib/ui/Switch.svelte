<!-- An on/off switch whose label says what it does in words. -->
<script lang="ts">
  import Hint from './Hint.svelte';

  interface Props {
    label: string;
    checked: boolean;
    hint?: string;
    onchange?: (checked: boolean) => void;
    disabled?: boolean;
  }
  let { label, checked = $bindable(), hint, onchange, disabled = false }: Props = $props();
  const uid = $props.id();
  const id = `sw-${uid}`;
  let hintOpen = $state(false);

  function toggle(): void {
    const next = !checked;
    if (onchange) onchange(next);
    else checked = next;
  }
</script>

<div class="field switch-field">
  <div class="switch-row">
    <button
      {id}
      type="button"
      role="switch"
      class="switch"
      aria-checked={checked}
      aria-describedby={hint ? `${id}-hint` : undefined}
      {disabled}
      onclick={toggle}
    >
      <span class="switch-track" aria-hidden="true"><span class="switch-thumb"></span></span>
      <span class="switch-label">{label}</span>
      <span class="switch-state" aria-hidden="true">{checked ? 'On' : 'Off'}</span>
    </button>
    {#if hint}<Hint part="toggle" id={`${id}-hint`} {label} bind:open={hintOpen} />{/if}
  </div>
  {#if hint}<Hint part="text" id={`${id}-hint`} {label} text={hint} open={hintOpen} />{/if}
</div>
