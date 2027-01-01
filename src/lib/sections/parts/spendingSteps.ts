// Why a level withdrawal does not draw a level line: the spending charts show the withdrawal plus
// outside income. No DOM, so it is unit-tested (spendingSteps.test.ts).
import type { StreamInput } from '../../../engine/types';
import type { ChartMark } from '../../charts/AgeChart.svelte';
import { money } from '../../format';
import { listWords } from '../../charts/scale';

export interface IncomeStart {
  /** Year index of the first payment. */
  at: number;
  label: string;
  amount: number;
}

/** Outside income that begins after the first year of the plan, earliest first. */
export function incomeStarts(streams: readonly StreamInput[], years: number): IncomeStart[] {
  return streams
    .flatMap((s) => {
      const at = s.values.slice(0, years).findIndex((v) => v > 0);
      return at > 0 ? [{ at, label: s.label.replace(/ \(person \d\)$/, '') || 'Other income', amount: s.values[at] }] : [];
    })
    .sort((a, b) => a.at - b.at);
}

/** One mark per year in which income begins. */
export function incomeMarks(starts: readonly IncomeStart[]): ChartMark[] {
  const out: ChartMark[] = [];
  for (const s of starts) {
    if (out.some((m) => m.at === s.at)) continue;
    const same = new Set(starts.filter((t) => t.at === s.at).map((t) => t.label));
    out.push({ at: s.at, label: same.size === 1 ? `${s.label} starts` : 'Outside income starts' });
  }
  return out;
}

/** First year index in which the fixed rule's own withdrawal is smaller than it began, or null. */
export function withdrawalDrop(spend: readonly number[], income: readonly number[]): number | null {
  const own = (k: number) => spend[k] - (income[k] ?? 0);
  // More than $2, so whole-dollar rounding is not read as a cut.
  const k = spend.findIndex((_, i) => own(i) < own(0) - 2);
  return k > 0 ? k : null;
}

/** Explains the steps in the fixed rule's line, or null if it has none. */
export function fixedLineNote(o: {
  name: string;
  spend: readonly number[];
  income: readonly number[];
  starts: readonly IncomeStart[];
  ages: readonly number[];
  /** The line is the median of many start years, not one of them. */
  median?: boolean;
}): string | null {
  const drop = withdrawalDrop(o.spend, o.income);
  if (o.spend.length === 0 || (o.starts.length === 0 && drop === null)) return null;
  const bits = [`The ${o.name} withdrawal is set once, from the starting portfolio: ${money(o.spend[0] - (o.income[0] ?? 0), 100)} a year after inflation${drop === null ? '' : ' while the money lasts'}, whatever the balance does. The line shows all spending, so it also includes outside income.`];
  if (o.starts.length) {
    bits.push(`It steps up when ${listWords(o.starts.map((s) => `${s.label} starts at age ${o.ages[s.at]} (${money(s.amount, 100)} a year)`))}.`);
  }
  if (drop !== null) {
    bits.push(
      o.median
        ? `It falls from age ${o.ages[drop]} because by then at least half of the start years had run out of money.`
        : `It falls from age ${o.ages[drop]} because the portfolio has run out${o.income.slice(drop, o.spend.length).some((v) => v > 0) ? ', which leaves only the outside income' : ''}.`,
    );
  }
  return bits.join(' ');
}
