<!-- Two to four options with radio semantics (arrow keys move between them). -->
<script lang="ts" generics="T extends string | number">
  import Hint from './Hint.svelte';

  interface Option {
    value: T;
    label: string;
  }
  interface Props {
    label: string;
    options: Option[];
    value: T;
    hint?: string;
    onchange?: (value: T) => void;
    hideLegend?: boolean;
    size?: 'normal' | 'small';
  }
  let { label, options, value = $bindable(), hint, onchange, hideLegend = false, size = 'normal' }: Props = $props();
  const uid = $props.id();
  const name = `seg-${uid}`;
  let hintOpen = $state(false);
  /** Where the gliding cap stands. */
  const at = $derived(options.findIndex((o) => o.value === value));

  function pick(v: T): void {
    if (onchange) onchange(v);
    else value = v;
  }
</script>

<fieldset class="field segmented-field" aria-describedby={hint ? `${name}-hint` : undefined}>
  <div class="field-head">
    <legend class={{ 'sr-only': hideLegend }}>{label}</legend>
    {#if hint}<Hint part="toggle" id={`${name}-hint`} {label} bind:open={hintOpen} />{/if}
  </div>
  {#if hint}<Hint part="text" id={`${name}-hint`} {label} text={hint} open={hintOpen} />{/if}
  <div class={['segmented', { small: size === 'small', none: at < 0 }]} style:--n={options.length} style:--i={at}>
    {#each options as o (o.value)}
      <label class={['seg-option', { checked: o.value === value }]}>
        <input type="radio" {name} value={o.value} checked={o.value === value} onchange={() => pick(o.value)} />
        <span>{o.label}</span>
      </label>
    {/each}
  </div>
</fieldset>
