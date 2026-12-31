<!-- Money in today's dollars. Accepts 1000000, 1,000,000, $1m, 1.2m, 850k; formats on blur. -->
<script lang="ts">
  import NumericInput from './NumericInput.svelte';
  import { money, parseMoney } from '../format';
  import type { ComponentProps } from 'svelte';

  type Props = Omit<ComponentProps<typeof NumericInput>, 'parse' | 'format'> & { allowNegative?: boolean };
  let { value = $bindable(), message = $bindable(null), allowNegative = false, min, max = 1e10, ...rest }: Props = $props();
</script>

<NumericInput
  bind:value
  bind:message
  parse={(t) => parseMoney(t, { allowNegative })}
  format={(v) => money(v)}
  min={min ?? (allowNegative ? -1e10 : 0)}
  {max}
  inputmode="decimal"
  {...rest}
/>
