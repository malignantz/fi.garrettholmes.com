<!--
  "How was this worked out?": every step from the CAPE readings to this year's withdrawal, in exact
  dollars, so a reader can follow it with a calculator.
-->
<script lang="ts">
  import { app } from '../state/app.svelte';
  import Section from '../ui/Section.svelte';
  import { RETURN_CONSTANTS } from '../../engine/defaults';
  import { decimal, money, percent, percentShort, years } from '../format';

  const p = $derived(app.resolved);
  const t = $derived(app.thisYear);
  const r = $derived(t.result);
  const ret = $derived(r.ret);
  const january = $derived(app.mode === 'january');
  const pct = (x: number) => percent(x, 2);
  const cl = $derived(r.cutLimit);
  const heldAtMoney = $derived((r.arrival ? r.arrival.wealth * r.arrival.factor : r.wealth * r.factor) * p.tilt > r.target + 0.005);
  const keep = $derived(cl.maxCut === null ? '' : percentShort(1 - cl.maxCut, 0));

  const streams = $derived(
    (r.pvByStream ?? [])
      .filter((s) => Math.abs(s.pv) >= 0.5)
      .map((s) => ({ ...s, label: friendly(s.label) })),
  );
  function friendly(label: string): string {
    if (label === 'Social Security (person 1)') return p.person2 ? 'Social Security (you)' : 'Social Security';
    if (label === 'Social Security (person 2)') return 'Social Security (partner)';
    return label || 'Unnamed row';
  }

  const valClamped = $derived.by(() => {
    const raw = RETURN_CONSTANTS.valIntercept + RETURN_CONSTANTS.valSlope * ret.ey;
    if (raw < RETURN_CONSTANTS.valMin - 1e-12) return 'raised to the 3% lower limit';
    if (raw > RETURN_CONSTANTS.valMax + 1e-12) return 'lowered to the 7% upper limit';
    return null;
  });

  const peopleSpan = $derived.by(() => {
    const a = `plan to ${p.person1.planToAge} − age ${p.person1.age}`;
    if (!p.person2) return a;
    return `the longer of (${a}) and (plan to ${p.person2.planToAge} − age ${p.person2.age})`;
  });

  const baseWhy = $derived.by(() => {
    const F = t.floor;
    if (F <= 0) return 'Nothing is set aside for fixed costs, so the base is zero and all of the total is bonus.';
    const from = app.floorSource === 'worked-out' ? 'The most that was paid in every past start year' : app.floorSource === 'carried' ? 'Last year’s base in today’s dollars' : 'The fixed costs you entered';
    return `${from}, ${money(F)}. It stays level after inflation.`;
  });

  const shareWhy = $derived.by(() => {
    const last = p.january.lastYearReturn;
    const fall = typeof last === 'number' && last < 0 ? ` of ${percentShort(-last, 0)}` : '';
    if (r.status === 'shock') {
      return r.bonusShare <= 0
        ? `A shock year: after last year’s fall${fall}, none of the bonus is paid, only the base.`
        : `A shock year: after last year’s fall${fall}, ${percentShort(r.bonusShare, 0)} of the bonus is paid.`;
    }
    if (r.status === 'recovery') return `A recovery year: the year before last fell ${percentShort(p.shock.deep, 0)} or more, so ${percentShort(r.bonusShare, 0)} of the bonus is paid.`;
    return 'A normal year, so all of the bonus is paid.';
  });

  /** Every step, or only the ones that carry the figure from start to end. */
  let all = $state(false);
</script>

<Section
  id="working"
  title="How was this worked out?"
  lead="From the market readings to this year’s withdrawal, in exact dollars. Rates are after inflation."
>
  <ol class={['working', { brief: !all }]} id="working-steps">
    <li>
      <span class="w-what">Earnings yield</span>
      <span class="w-how">
        1 ÷ US CAPE {decimal(p.capeUS, 2)} = {pct(1 / p.capeUS)}; 1 ÷ ex-US CAPE {decimal(p.capeEx, 2)} = {pct(1 / p.capeEx)}; weighted
        {percentShort(p.usShare, 0)} US and {percentShort(1 - p.usShare, 0)} ex-US
      </span>
      <span class="w-val">{pct(ret.ey)}</span>
    </li>
    <li>
      <span class="w-what">Valuation term</span>
      <span class="w-how">1.75% + half the earnings yield, held between 3% and 7%{valClamped ? `; ${valClamped}` : ''}</span>
      <span class="w-val">{pct(ret.rVal)}</span>
    </li>
    <li>
      <span class="w-what">Stock return</span>
      <span class="w-how">the average of 4.5% and the valuation term</span>
      <span class="w-val">{pct(ret.rStock)}</span>
    </li>
    <li>
      <span class="w-what">Portfolio return before fees</span>
      <span class="w-how">
        {#if ret.overridden}
          your own figure, which replaces the calculated {percent(app.calculatedReturn, 2)}
        {:else}
          {percentShort(p.stockShare, 0)} stocks at {pct(ret.rStock)} and {percentShort(1 - p.stockShare, 0)} bonds at {pct(p.bondReturn)}
        {/if}
      </span>
      <span class="w-val">{pct(ret.rGross)}</span>
    </li>
    <li class="w-key w-main">
      <span class="w-what">Assumed return, r</span>
      <span class="w-how">{pct(ret.rGross)} before fees, minus fees of {pct(ret.fee)}</span>
      <span class="w-val">{pct(r.r)}</span>
    </li>
    <li>
      <span class="w-what">Years left</span>
      <span class="w-how">{peopleSpan}, at least 10</span>
      <span class="w-val">{years(r.H)}</span>
    </li>
    {#each streams as s, i (i)}
      <li>
        <span class="w-what">Present value: {s.label}</span>
        <span class="w-how">its counted payments over the years left, discounted at r</span>
        <span class="w-val">{money(s.pv)}</span>
      </li>
    {/each}
    {#if streams.length === 0}
      <li>
        <span class="w-what">Outside income</span>
        <span class="w-how">none in the plan</span>
        <span class="w-val">{money(0)}</span>
      </li>
    {/if}
    <li class="w-key w-main">
      <span class="w-what">Total wealth</span>
      <span class="w-how">portfolio {money(p.portfolio)} + present value of outside money {money(r.pv)}</span>
      <span class="w-val">{money(r.wealth)}</span>
    </li>
    <li>
      <span class="w-what">Payment factor</span>
      <span class="w-how">r ÷ ((1 − (1 + r)<sup>−{r.H}</sup>) × (1 + r)): the share of wealth that, taken at the start of each year, lasts {years(r.H)}</span>
      <span class="w-val">{percent(r.factor, 3)}</span>
    </li>
    {#if r.arrival}
      <li class="w-main">
        <span class="w-what">Until more money arrives</span>
        <span class="w-how">
          total wealth counts money due in {years(r.arrival.years)}, which cannot be spent yet; what there is until then, {money(r.arrival.wealth)},
          spread over {years(r.arrival.years)} at {percent(r.arrival.factor, 3)}
        </span>
        <span class="w-val">{money(r.arrival.wealth * r.arrival.factor)}</span>
      </li>
    {/if}
    <li class="w-main">
      <span class="w-what">Target</span>
      <span class="w-how">{r.arrival ? 'the payment until more money arrives, which is the smaller one,' : 'total wealth × payment factor'} × tilt {percentShort(p.tilt, 0)}{heldAtMoney ? ', held at the money there is this year' : ''}</span>
      <span class="w-val">{money(r.target)}</span>
    </li>
    {#if cl.on && cl.maxCut !== null}
      <li class={{ 'w-key': cl.bound, 'w-main': cl.bound }}>
        <span class="w-what">Limit on cuts</span>
        <span class="w-how">
          {#if cl.spendPrev === null}
            {#if january}
              last year’s planned spending is not entered, so the limit cannot apply this year
            {:else}
              Explore treats this as the plan’s first year, with no last year to compare with, so the limit does not apply to this
              figure; it applies in every later year of the projection and the replay
            {/if}
          {:else if cl.bound && cl.stoppedAtMoney}
            target {money(r.target)}, limited to {keep} of last year’s {money(cl.spendPrev)} = {money(cl.lowest ?? 0)}, but the portfolio and
            this year’s income hold only {money(cl.available)}, so the total is held at that
          {:else if cl.bound}
            target {money(r.target)}, limited to {keep} of last year’s {money(cl.spendPrev)} = {money(r.total)}
          {:else}
            {keep} of last year’s planned spending of {money(cl.spendPrev)} (in today’s dollars) is {money(cl.lowest ?? 0)}; the target is not
            below it, so the limit does not change it
          {/if}
        </span>
        <span class="w-val">{cl.spendPrev === null ? '—' : money(r.total)}</span>
      </li>
    {:else if Math.abs(r.total - r.target) > 0.5}
      <li>
        <span class="w-what">Total after limits</span>
        <span class="w-how">after the collar and guardrails</span>
        <span class="w-val">{money(r.total)}</span>
      </li>
    {/if}
    <li class="w-main">
      <span class="w-what"><span class="swatch swatch-base" aria-hidden="true"></span> Base</span>
      <span class="w-how">{baseWhy}</span>
      <span class="w-val">{money(r.base)}</span>
    </li>
    <li class="w-main">
      <span class="w-what"><span class="swatch swatch-bonus" aria-hidden="true"></span> Bonus</span>
      <span class="w-how">total {money(r.total)} − base {money(r.base)}</span>
      <span class="w-val">{money(r.bonus)}</span>
    </li>
    <li>
      <span class="w-what">Share of the bonus paid</span>
      <span class="w-how">{shareWhy}</span>
      <span class="w-val">{percentShort(r.bonusShare, 0)}</span>
    </li>
    <li class="w-key w-main">
      <span class="w-what">Planned spending</span>
      <span class="w-how">base + {percentShort(r.bonusShare, 0)} of the bonus</span>
      <span class="w-val">{money(r.spend)}</span>
    </li>
    {#if cl.held >= 0.005}
      <li>
        <span class="w-what">Held up by the limit on cuts</span>
        <span class="w-how">planned spending − {money(cl.spendWithoutLimit)}, the same year worked out with the limit off; it is spent from later years</span>
        <span class="w-val">{money(cl.held)}</span>
      </li>
    {/if}
    <li>
      <span class="w-what">Income this year</span>
      <span class="w-how">counted outside income arriving this year{r.oneOff !== 0 ? `, and a one-off amount of ${money(r.oneOff)}` : ''}</span>
      <span class="w-val">{money(r.income + r.oneOff)}</span>
    </li>
    <li class="w-key w-main">
      <span class="w-what">Withdrawal</span>
      <span class="w-how">
        planned spending − income{r.withdrawal < 0 ? '; negative means the surplus goes into the portfolio' : ''}{r.shortfall > 0.5
          ? `; the portfolio can pay only this much, ${money(r.shortfall)} short`
          : ''}
      </span>
      <span class="w-val">{money(r.withdrawal)}</span>
    </li>
    <li>
      <span class="w-what">Share of the portfolio</span>
      <span class="w-how">withdrawal ÷ portfolio {money(p.portfolio)}</span>
      <span class="w-val">{r.withdrawalShare === null ? '—' : percent(r.withdrawalShare, 2)}</span>
    </li>
  </ol>
  <button type="button" class="button" aria-expanded={all} aria-controls="working-steps" onclick={() => (all = !all)}>{all ? 'Show the main steps only' : 'Show every step'}</button>
  <p class="small muted after">
    The figure at the top is the planned spending rounded to the nearest $100. Monthly amounts are the yearly ones divided by 12.
  </p>
</Section>

<style>
  .working {
    list-style: none;
    margin: 0 0 1rem;
    padding: 0;
    border-top: 1px solid var(--ink);
    counter-reset: step;
  }
  .working li {
    display: grid;
    grid-template-columns: minmax(0, 1fr) auto;
    grid-template-areas:
      'what val'
      'how how';
    column-gap: 16px;
    padding: 10px 0;
    border-bottom: 1px solid var(--rule);
    counter-increment: step;
  }
  .brief li:not(.w-main),
  .brief .w-what::before {
    display: none;
  }
  .after {
    margin-top: 1rem;
  }
  .w-what {
    grid-area: what;
    font-weight: 600;
    display: flex;
    align-items: center;
    gap: 6px;
  }
  .w-what::before {
    content: counter(step);
    font-size: 0.75rem;
    font-weight: 400;
    color: var(--muted);
    min-width: 1.6em;
    font-variant-numeric: tabular-nums;
  }
  .w-how {
    grid-area: how;
    font-size: 0.875rem;
    color: var(--muted);
    padding-left: calc(1.6em * 0.75 / 0.875 + 6px);
    max-width: 62ch;
  }
  .w-val {
    grid-area: val;
    text-align: right;
    font-variant-numeric: tabular-nums lining-nums;
    white-space: nowrap;
  }
  .w-key .w-val {
    font-weight: 600;
  }
  .w-key {
    background: linear-gradient(var(--wash), var(--wash));
    margin-inline: -10px;
    padding-inline: 10px;
    border-radius: 3px;
  }
  @media (min-width: 720px) {
    .working li {
      grid-template-columns: 13rem minmax(0, 1fr) auto;
      grid-template-areas: 'what how val';
      align-items: baseline;
    }
    .w-how {
      padding-left: 0;
    }
  }
</style>
