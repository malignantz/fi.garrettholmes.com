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
    /** A short line under the slider. */
    note?: Snippet;
  }
  let { label, value, stops, min, max, parse, format, integer = false, onset, note }: Props = $props();

  const id = $props.id();
  const pos = $derived(nearestStop(stops, value));
  const fill = $derived(stops.length > 1 ? pos / (stops.length - 1) : 0);
</script>

<div class="dial">
  <div class="dial-head">
    <label for={id}>{label}</label>
    <NumericInput label={`${label} (type an amount)`} hideLabel {value} {parse} {format} {min} {max} {integer} inputmode={integer ? 'numeric' : 'decimal'} oncommit={(v) => v !== null && onset(v)} class="dial-field" />
  </div>
  <input
    {id}
    type="range"
    min="0"
    max={stops.length - 1}
    step="1"
    value={pos}
    aria-valuetext={format(value)}
    style:--fill={fill}
    oninput={(e) => onset(stops[Number(e.currentTarget.value)])}
  />
  {#if note}<div class="dial-note">{@render note()}</div>{/if}
</div>

<style>
  .dial {
    padding: 8px 0 4px;
  }
  .dial-head {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 12px;
  }
  .dial-head label {
    font-weight: 700;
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
    text-align: right;
    font-family: var(--display);
    font-stretch: 106%;
    font-weight: 660;
    font-size: 1.15rem;
    letter-spacing: -0.01em;
  }
  .dial-note {
    font-size: 0.85rem;
    line-height: 1.45;
    color: var(--muted);
    min-height: 24px;
  }
  .dial-note :global(.link-button) {
    min-height: 24px;
    font-size: inherit;
  }
</style>
