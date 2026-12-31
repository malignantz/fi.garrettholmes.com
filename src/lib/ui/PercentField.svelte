<!-- A rate stored as a decimal (0.04) and shown as a percentage. Accepts "4" or "4%". -->
<script lang="ts">
  import NumericInput from './NumericInput.svelte';
  import { parsePercent, percentShort } from '../format';
  import type { ComponentProps } from 'svelte';

  type Props = Omit<ComponentProps<typeof NumericInput>, 'parse' | 'format'> & {
    allowNegative?: boolean;
    /** Most decimal places shown (default 2). */
    digits?: number;
  };
  let { value = $bindable(), message = $bindable(null), allowNegative = false, digits = 2, min = 0, max = 1, ...rest }: Props = $props();
</script>

<NumericInput
  bind:value
  bind:message
  parse={(t) => parsePercent(t, { allowNegative: allowNegative || min < 0 })}
  format={(v) => percentShort(v, digits)}
  {min}
  {max}
  inputmode="decimal"
  {...rest}
/>
