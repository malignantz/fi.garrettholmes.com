<!--
  A slider with a number field beside it (the brief's rule). The value is a decimal rate; the
  slider and the field show it as a percentage. `mark` puts a labelled tick on the track (for
  example the calculated return).
-->
<script lang="ts">
  import Hint from './Hint.svelte';
  import NumericInput from './NumericInput.svelte';
  import { parsePercent, percent } from '../format';
  import type { Snippet } from 'svelte';

  interface Props {
    label: string;
    value: number;
    min: number;
    max: number;
    step?: number;
    hint?: string;
    /** Decimal places in the readout (default 1). */
    digits?: number;
    /** Readout for a value (default percent). */
    format?: (v: number) => string;
    parse?: (t: string) => number | null;
    mark?: number | null;
    markLabel?: string;
    oncommit?: (v: number) => void;
    /** Extra controls under the slider (a reset button, say). */
    children?: Snippet;
  }

  let {
    label,
    value = $bindable(),
    min,
    max,
    step = 0.001,
    hint,
    digits = 1,
    format,
    parse = (t: string) => parsePercent(t),
    mark = null,
    markLabel = '',
    oncommit,
    children,
  }: Props = $props();

  const uid = $props.id();
  const id = `s-${uid}`;
  const hintId = `${id}-hint`;
  let hintOpen = $state(false);
  const fmt = $derived(format ?? ((v: number) => percent(v, digits)));

  function set(v: number | null): void {
    if (v === null || !Number.isFinite(v)) return;
    const c = Math.min(max, Math.max(min, v));
    if (oncommit) oncommit(c);
    else value = c;
  }

  const pos = (v: number) => `${((v - min) / (max - min)) * 100}%`;
  const markIn = $derived(mark !== null && Number.isFinite(mark) && mark >= min && mark <= max);
</script>

<div class="field slider-field">
  <div class="field-head">
    <label for={id}>{label}</label>
    {#if hint}<Hint part="toggle" id={hintId} {label} bind:open={hintOpen} />{/if}
  </div>
  {#if hint}<Hint part="text" id={hintId} {label} text={hint} open={hintOpen} />{/if}
  <div class="slider-row">
    <div class="slider-track">
      <input
        {id}
        type="range"
        {min}
        {max}
        {step}
        value={value}
        style:--fill={(Math.min(max, Math.max(min, value)) - min) / (max - min)}
        aria-valuetext={fmt(value)}
        aria-describedby={hint ? hintId : undefined}
        oninput={(e) => set(Number(e.currentTarget.value))}
      />
      {#if markIn}
        <span class="slider-mark" style:left={`calc(${pos(mark as number)} + (0.5 - ${((mark as number) - min) / (max - min)}) * var(--thumb))`} aria-hidden="true"></span>
        <span class="slider-mark-label" style:left={`calc(${pos(mark as number)} + (0.5 - ${((mark as number) - min) / (max - min)}) * var(--thumb))`} aria-hidden="true">{markLabel}</span>
      {/if}
      <span class="slider-ends" aria-hidden="true"><span>{fmt(min)}</span><span>{fmt(max)}</span></span>
    </div>
    <NumericInput
      label={`${label} (type a number)`}
      hideLabel
      value={value}
      {parse}
      format={fmt}
      {min}
      {max}
      oncommit={(v) => set(v)}
      class="slider-number"
    />
  </div>
  {#if markIn && markLabel}<p class="sr-only">{markLabel}</p>{/if}
  {#if children}<div class="slider-extra">{@render children()}</div>{/if}
</div>
