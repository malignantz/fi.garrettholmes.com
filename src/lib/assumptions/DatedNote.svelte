<!-- As-of date and source of a pre-filled market value, with a reset and a warning when stale. -->
<script lang="ts">
  import type { MarketItem } from '../state/app.svelte';

  interface Props {
    item: MarketItem;
    /** The value now in the plan. */
    current: number;
    /** How the dated value is written, e.g. "38.3". */
    shown: string;
    /** Short source name, e.g. "Shiller". */
    sourceName: string;
    onreset: () => void;
    id?: string;
  }
  let { item, current, shown, sourceName, onreset, id }: Props = $props();

  const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
  function when(asOf: string): string {
    const m = /^(\d{4})(?:-(\d{2}))?(?:-(\d{2}))?/.exec(asOf);
    if (!m) return asOf || 'an unknown date';
    const month = m[2] ? MONTHS[Number(m[2]) - 1] : null;
    if (m[3] && month) return `${Number(m[3])} ${month} ${m[1]}`;
    return month ? `${month} ${m[1]}` : m[1];
  }
  const differs = $derived(Math.abs(current - item.value) > 1e-9);
</script>

<p class="dated" {id}>
  {#if differs}
    You changed this. The dated value is {shown} ({sourceName}, {when(item.asOf)}).
    <button type="button" class="link-button" onclick={onreset}>Reset to {shown}</button>
  {:else}
    {sourceName}, as of {when(item.asOf)}.
    {#if item.url}<a href={item.url} rel="noopener noreferrer" target="_blank">Source</a>{/if}
  {/if}
  {#if item.stale}<br /><span class="stale">More than a year old:</span> check the source for a newer reading.{/if}
</p>
