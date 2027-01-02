// The caveat that sits beside every "never failed", "no failures" or highest-floor figure on the
// page, so the conditions are worded the same way everywhere (decision D36, ui-brief "Words").
import type { Plan } from '../engine/plan';
import { percentShort } from './format';
import { ssCounts } from './ss/words';

export interface PastRecord {
  windows: number;
  firstStartYear: number | null;
  lastStartYear: number | null;
}

/** "81 overlapping start years, 1881 to 1961, of US and international stock history". */
export function pastRecordWords(rec: PastRecord | null | undefined): string {
  if (!rec || rec.windows <= 0) return 'the overlapping past start years of US and international stock history from 1881 on';
  const n = rec.windows;
  const span = rec.firstStartYear !== null && rec.lastStartYear !== null ? `, ${rec.firstStartYear} to ${rec.lastStartYear},` : '';
  return `${n} overlapping ${n === 1 ? 'start year' : 'start years'}${span} of US and international stock history`;
}

/** How Social Security is counted in this plan: "with Social Security counted at 80%". */
export function ssCondition(plan: Plan): string {
  const one = plan.socialSecurity.person1;
  const two = plan.person2 ? plan.socialSecurity.person2 : null;
  const on = (s: typeof one) => ssCounts(plan, s === one ? 'person1' : 'person2');
  if (!two) return on(one) ? `with Social Security counted at ${percentShort(one.countedShare, 0)}` : 'with no Social Security counted';
  if (!on(one) && !on(two)) return 'with no Social Security counted';
  if (on(one) && on(two) && one.countedShare === two.countedShare) return `with both Social Security benefits counted at ${percentShort(one.countedShare, 0)}`;
  return 'with Social Security counted as set above';
}

/**
 * The full caveat: "In the past only, with Social Security counted at 80%: 81 overlapping start
 * years, 1881 to 1961, of US and international stock history, which hold only a handful of
 * independent eras."
 */
export function pastCaveat(rec: PastRecord | null | undefined, plan: Plan): string {
  return `In the past only, ${ssCondition(plan)}: ${pastRecordWords(rec)}, which hold only a handful of independent eras.`;
}
