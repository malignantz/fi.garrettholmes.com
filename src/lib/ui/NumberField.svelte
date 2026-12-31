<!-- Plain numbers: ages, years, CAPE readings. -->
<script lang="ts">
  import NumericInput from './NumericInput.svelte';
  import { parseNumber } from '../format';
  import type { ComponentProps } from 'svelte';

  type Props = Omit<ComponentProps<typeof NumericInput>, 'parse' | 'format'> & {
    /** Decimal places shown when not an integer field (default 1). */
    digits?: number;
    format?: (v: number) => string;
  };
  let { value = $bindable(), message = $bindable(null), integer = false, digits = 1, format, ...rest }: Props = $props();
  const fmt = $derived(format ?? ((v: number) => (integer ? String(Math.round(v)) : String(Number(v.toFixed(digits))))));
</script>

<NumericInput
  bind:value
  bind:message
  parse={(t) => parseNumber(t, { allowNegative: (rest.min ?? 0) < 0 })}
  format={fmt}
  {integer}
  inputmode={integer ? 'numeric' : 'decimal'}
  {...rest}
/>
