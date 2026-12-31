<script lang="ts">
  import { app } from '../state/app.svelte';
  import Group from '../ui/Group.svelte';
  import NumberField from '../ui/NumberField.svelte';
  import PercentField from '../ui/PercentField.svelte';
  import SliderField from '../ui/SliderField.svelte';
  import Notice from '../ui/Notice.svelte';
  import DatedNote from './DatedNote.svelte';
  import { PLAN_LIMITS } from '../../engine/plan';
  import { decimal, percent, percentShort } from '../format';
  import { portfolioSummary } from './summaries';

  const p = $derived(app.plan);
  const m = app.market;
  const r = $derived(app.thisYear.result.r);
</script>

<Group label="Portfolio and return" summary={portfolioSummary(p, r)}>
  <PercentField
    label="Stocks"
    unit="share of the portfolio"
    bind:value={app.plan.stockShare}
    min={0}
    max={1}
    digits={0}
    hint="The rest is in bonds. The rule was tested with all stocks; bonds lower both the swings and the assumed return."
  />
  {#if p.stockShare >= 1}
    <Notice level="caution">
      All stocks means wide swings. In the worst past stretches (US stocks from 1929 to 1932, for example) the balance fell by more
      than half within a few years, and the bonus would have shrunk with it.
    </Notice>
  {/if}

  <PercentField
    label="US share of stocks"
    bind:value={app.plan.usShare}
    min={0}
    max={1}
    digits={0}
    hint={`The rest, ${percentShort(1 - p.usShare, 0)}, is stocks outside the US. 60% US was the mix tested.`}
  />

  <div class="field-row">
    <div>
      <NumberField
        label="US CAPE"
        bind:value={app.plan.capeUS}
        min={PLAN_LIMITS.cape[0]}
        max={PLAN_LIMITS.cape[1]}
        digits={1}
        hint="Price ÷ ten-year average earnings. Higher means pricier stocks and a lower assumed return."
      />
      <DatedNote item={m.capeUS} current={p.capeUS} shown={decimal(m.capeUS.value, 1)} sourceName="Shiller" onreset={() => (app.plan.capeUS = m.capeUS.value)} />
    </div>
    <div>
      <NumberField
        label="Ex-US CAPE"
        bind:value={app.plan.capeEx}
        min={PLAN_LIMITS.cape[0]}
        max={PLAN_LIMITS.cape[1]}
        digits={1}
        hint="The same measure for stocks outside the US."
      />
      <DatedNote item={m.capeEx} current={p.capeEx} shown={decimal(m.capeEx.value, 1)} sourceName="Siblis Research" onreset={() => (app.plan.capeEx = m.capeEx.value)} />
    </div>
  </div>

  <PercentField
    label="Bond return after inflation"
    bind:value={app.plan.bondReturn}
    min={PLAN_LIMITS.bondReturn[0]}
    max={PLAN_LIMITS.bondReturn[1]}
    allowNegative
    digits={2}
    hint="The yearly return assumed for the bond part, after inflation. It matters only when stocks are below 100%."
  />
  <DatedNote
    item={m.bondReturn}
    current={p.bondReturn}
    shown={percentShort(m.bondReturn.value, 2)}
    sourceName="10-year TIPS yield, rounded down"
    onreset={() => (app.plan.bondReturn = m.bondReturn.value)}
  />

  <SliderField
    label="Assumed return before fees"
    value={p.returnOverride ?? app.calculatedReturn}
    min={PLAN_LIMITS.returnOverride[0]}
    max={PLAN_LIMITS.returnOverride[1]}
    step={0.0005}
    digits={2}
    mark={app.calculatedReturn}
    markLabel={`calculated ${percent(app.calculatedReturn, 2)}`}
    oncommit={(v) => (app.plan.returnOverride = v)}
    hint="The yearly return after inflation that sets this year’s spending. It is worked out from the CAPE readings unless you set your own."
  >
    {#if p.returnOverride !== null}
      <p class="field-note">
        You set {percent(p.returnOverride, 2)}.
        <button type="button" class="link-button" onclick={() => (app.plan.returnOverride = null)}>Use the calculated {percent(app.calculatedReturn, 2)}</button>
      </p>
    {:else}
      <p class="field-note">Using the calculated value. A lower figure costs little, because spending rises later if returns come in higher.</p>
    {/if}
  </SliderField>

  <PercentField
    label="Fees"
    unit="a year"
    bind:value={app.plan.fee}
    min={PLAN_LIMITS.fee[0]}
    max={PLAN_LIMITS.fee[1]}
    digits={2}
    hint="Fund and adviser fees as a share of the portfolio. They come off the assumed return and every past year’s return."
  />
</Group>
