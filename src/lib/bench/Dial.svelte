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
    /** Amounts stamped along the scale under the trough. */
    marks: readonly number[];
    short?: (v: number) => string;
    /** A short line under the slider. */
    note?: Snippet;
  }
  let { label, value, stops, min, max, parse, format, integer = false, onset, marks, short = format, note }: Props = $props();

  const id = $props.id();
  const pos = $derived(nearestStop(stops, value));
  const share = (i: number) => (stops.length > 1 ? i / (stops.length - 1) : 0);
  const fill = $derived(share(pos));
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
  <div class="scale" aria-hidden="true">
    {#each marks as m (m)}<span class={{ past: m <= value }} style:--at={share(nearestStop(stops, m))}>{short(m)}</span>{/each}
  </div>
  {#if note}<div class="dial-note">{@render note()}</div>{/if}
</div>

<style>
  .dial {
    padding: 4px 0 2px;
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
    font-weight: 700;
    font-size: 1.15rem;
  }
  input[type='range'] {
    height: 42px;
    --thumb: 34px;
  }
  /* Stamped into the tray, so the glaze in the trough can be read against it. */
  .scale {
    position: relative;
    height: 21px;
    margin-top: -3px;
    font-size: 0.78rem;
    line-height: 15px;
    color: var(--muted);
    font-variant-numeric: tabular-nums lining-nums;
    pointer-events: none;
  }
  .scale span {
    position: absolute;
    left: calc(var(--at) * (100% - 34px) + 17px);
    transform: translateX(-50%);
    padding-top: 6px;
    white-space: nowrap;
  }
  .scale span::before {
    content: '';
    position: absolute;
    top: 0;
    left: calc(50% - 1px);
    width: 2px;
    height: 5px;
    background: var(--line);
  }
  .scale .past {
    color: var(--ink);
  }
  .scale .past::before {
    background: var(--ink);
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
