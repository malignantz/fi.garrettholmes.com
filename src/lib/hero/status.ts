// The status line under the answer: what kind of year this is, in words, and why.
// The shock rule is off by default (rule 1.0.0); when on it is 'graduated' or 'cliff'.
import type { Plan } from '../../engine/plan';
import type { ThisYearResult } from '../../engine/types';
import { DEFAULT_SHOCK } from '../../engine/defaults';
import type { Mode } from '../persist/storage';
import { percentShort } from '../format';

export interface StatusLine {
  title: string;
  body: string;
}

/** The fall at which this plan's shock rule starts to hold back the bonus, in words. */
function trigger(plan: Plan): string {
  if (plan.shock.variant === 'graduated') return `more than ${percentShort(DEFAULT_SHOCK.gradStart ?? 0.1, 0)}`;
  return `${percentShort(plan.shock.bunker, 0)} or more`;
}

/** What this year pays, worded from the share of the bonus actually paid. */
function pays(share: number): string {
  if (share <= 0) return 'the base only, and the bonus stays invested';
  if (share >= 1) return 'the base and the full bonus';
  return `the base and ${percentShort(share, 0)} of the bonus; the rest stays invested`;
}

export function statusSentence(r: ThisYearResult, plan: Plan, mode: Mode, floor: number): StatusLine {
  const deep = percentShort(plan.shock.deep, 0);
  const ret = plan.january.lastYearReturn;
  if (r.status === 'shock') {
    const fell = ret !== null && ret < 0 ? `Last year the portfolio fell ${percentShort(-ret, 1)}, ` : 'Last year the portfolio fell ';
    return {
      title: 'A shock year.',
      body: `${fell}which is ${trigger(plan)}, so this year pays ${pays(r.bonusShare)}.`,
    };
  }
  if (r.status === 'recovery') {
    return {
      title: 'A recovery year.',
      body: `The year before last the portfolio fell ${deep} or more, so this year pays ${pays(r.bonusShare)}.`,
    };
  }
  if (!plan.floorOn || floor <= 0) {
    return { title: 'A normal year.', body: 'With no floor there is no base, so the whole amount flexes with markets.' };
  }
  if (!plan.shock.on) {
    return {
      title: 'A normal year.',
      body: 'Base and full bonus. The whole figure is worked out again each January from the balance, so after a fall it is smaller.',
    };
  }
  if (mode === 'january' && ret !== null) {
    return { title: 'A normal year.', body: `Last year’s return was not a fall of ${trigger(plan)}, so the full bonus is paid.` };
  }
  return {
    title: 'A normal year.',
    body: `Base and full bonus. After a fall of ${trigger(plan)} in a year, the next year would pay less of the bonus; the January check-in reads last year’s return.`,
  };
}
