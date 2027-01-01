// The status line under the answer: what kind of year this is, in words, and why.
// The shock rule is off by default; when on it is 'graduated' or 'cliff'. The limit on cuts (rule
// 1.1.0, on by default) adds a sentence when it holds this year's spending up, or when it cannot apply.
import type { Plan } from '../../engine/plan';
import type { ThisYearResult } from '../../engine/types';
import { DEFAULT_SHOCK } from '../../engine/defaults';
import type { Mode } from '../persist/storage';
import { money, percentShort } from '../format';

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

/**
 * What the limit on cuts did this year, in one or two sentences, or null when there is nothing to say.
 * Bound: "target $X, limited to 75% of last year's $Y = $Z".
 */
export function cutLimitSentence(r: ThisYearResult, plan: Plan, mode: Mode): string | null {
  const c = r.cutLimit;
  if (!c.on || c.maxCut === null) return null;
  const keep = percentShort(1 - c.maxCut, 0);
  if (c.spendPrev === null) {
    if (mode !== 'january') return null;
    return 'The limit on cuts cannot apply this year, because last year’s planned spending is not entered.';
  }
  if (!c.bound || c.held < 0.005) return null;
  if (c.stoppedAtMoney) {
    return `The limit on cuts would hold spending at ${keep} of last year’s ${money(c.spendPrev)} (${money(c.lowest ?? 0)}), but the portfolio and this year’s income hold only ${money(c.available)}, so it holds spending at that. The plan’s own figure was ${money(c.spendWithoutLimit)}.`;
  }
  return `The limit on cuts holds spending at ${keep} of last year’s ${money(c.spendPrev)}: ${money(r.spend)} instead of the plan’s own figure of ${money(c.spendWithoutLimit)}. The ${money(c.held)} held up comes out of later years.`;
}

export function statusSentence(r: ThisYearResult, plan: Plan, mode: Mode, floor: number): StatusLine {
  const base = statusBase(r, plan, mode, floor);
  const lim = cutLimitSentence(r, plan, mode);
  if (!lim) return base;
  const bound = r.cutLimit.bound && r.cutLimit.held >= 0.005;
  return { title: bound && r.status === 'normal' ? 'Limit on cuts applies.' : base.title, body: bound && r.status === 'normal' ? lim : `${base.body} ${lim}` };
}

function statusBase(r: ThisYearResult, plan: Plan, mode: Mode, floor: number): StatusLine {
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
  const lim = plan.cutLimit.on ? ` (by at most ${percentShort(plan.cutLimit.maxCut, 0)} from last year’s, with the limit on cuts)` : '';
  if (!plan.floorOn || floor <= 0) {
    return { title: 'A normal year.', body: `With no floor there is no base, so the whole amount flexes with markets${lim}.` };
  }
  if (!plan.shock.on) {
    return {
      title: 'A normal year.',
      body: `Base and full bonus. The whole figure is worked out again each January from the balance, so after a fall it is smaller${lim}.`,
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
