<!--
  One of the main controls: a slider with its amount beside the label. The slider moves between the
  given stops; the field takes any amount within `min` and `max`, on the track or off it.
-->
<script lang="ts">
  import NumericInput from '../ui/NumericInput.svelte';
  import { nearestStop } from './steps';
  import type { Snippet } from 'svelte';

  interface Props {
    label: string;
    value: number;
    stops: readonly number[];
    min: number;
    max: number;
    parse: (t: string) => number | null;
    format: (v: number) => string;
    integer?: boolean;
    onset: (v: number) => void;
    /** Values engraved under the groove with their text, and values that get a short line only. */
    marks: readonly { at: number; text: string }[];
    lines: readonly number[];
    /** A short line under the slider. */
    note?: Snippet;
  }
  let { label, value, stops, min, max, parse, format, integer = false, onset, marks, lines, note }: Props = $props();

  const id = $props.id();
  const pos = $derived(nearestStop(stops, value));

  /** How far along the groove a value is, in thousandths. */
  const along = (v: number) => (nearestStop(stops, v) / Math.max(1, stops.length - 1)) * 1000;
  const scale = $derived(marks.map((m) => `M${along(m.at).toFixed(1)} 0V9`).join('') + lines.map((v) => `M${along(v).toFixed(1)} 0V5`).join(''));
</script>

<div class="dial">
  <div class="dial-head">
    <label for={id}>{label}</label>
    <NumericInput label={`${label} (type an amount)`} hideLabel {value} {parse} {format} {min} {max} {integer} inputmode={integer ? 'numeric' : 'decimal'} oncommit={(v) => v !== null && onset(v)} class="dial-field" />
  </div>
  <div class="fader">
    <input
      {id}
      type="range"
      min="0"
      max={stops.length - 1}
      step="1"
      value={pos}
      aria-valuetext={format(value)}
      oninput={(e) => onset(stops[Number(e.currentTarget.value)])}
    />
    <div class="scale" aria-hidden="true">
      <svg viewBox="0 0 1000 9" preserveAspectRatio="none"><path d={scale} /></svg>
      {#each marks as m (m.at)}<span style:left={`${along(m.at) / 10}%`}>{m.text}</span>{/each}
    </div>
  </div>
  {#if note}<div class="dial-note">{@render note()}</div>{/if}
</div>

<style>
  .dial {
    padding: 8px 0 6px;
  }
  .dial-head {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 12px;
  }
  .dial-head label {
    font-weight: 600;
    font-size: 1.05rem;
  }
  .dial-head :global(.dial-field) {
    position: relative;
    margin: 0;
    padding: 0;
    width: 8.5em;
  }
  .dial-head :global(.dial-field .field-head) {
    position: absolute;
  }
  .dial-head :global(.dial-field .text-input) {
    margin: 0;
    padding-block: 4px;
    text-align: right;
    font-weight: 600;
    font-size: 1.3rem;
    line-height: 1.2;
  }
  .fader {
    position: relative;
    padding-bottom: 15px;
    --thumb: 26px;
  }
  input[type='range'] {
    position: relative;
    z-index: 1;
    display: block;
    width: 100%;
    height: 44px;
    margin: 0;
  }
  input[type='range']::-webkit-slider-thumb {
    height: 30px;
    margin-top: -12px;
  }
  input[type='range']::-moz-range-thumb {
    height: 30px;
  }
  input[type='range']:focus-visible {
    outline-offset: -2px;
  }
  /* The scale starts and ends under the middle of the cap. */
  .scale {
    position: absolute;
    left: calc(var(--thumb) / 2);
    right: calc(var(--thumb) / 2);
    top: 34px;
    pointer-events: none;
  }
  .scale svg {
    display: block;
    width: 100%;
    height: 9px;
    overflow: visible;
  }
  .scale path {
    stroke: var(--ink);
    stroke-width: 1;
    vector-effect: non-scaling-stroke;
    opacity: 0.75;
  }
  .scale span {
    position: absolute;
    top: 10px;
    transform: translateX(-50%);
    font-size: 12px;
    font-weight: 500;
    line-height: 16px;
    white-space: nowrap;
    color: var(--muted);
    font-variant-numeric: tabular-nums lining-nums;
  }
  .dial-note {
    font-size: 0.88rem;
    line-height: 1.45;
    color: var(--muted);
    margin-top: 4px;
    min-height: 24px;
  }
  .dial-note :global(.link-button) {
    min-height: 24px;
    font-size: inherit;
  }
</style>
