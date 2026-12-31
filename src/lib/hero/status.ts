// The status line under the answer: what kind of year this is, in words, and why.
import type { Plan } from '../../engine/plan';
import type { ThisYearResult } from '../../engine/types';
import type { Mode } from '../persist/storage';
import { percentShort } from '../format';

export interface StatusLine {
  title: string;
  body: string;
}

export function statusSentence(r: ThisYearResult, plan: Plan, mode: Mode, floor: number): StatusLine {
  const bunker = percentShort(plan.shock.bunker, 0);
  const deep = percentShort(plan.shock.deep, 0);
  const ret = plan.january.lastYearReturn;
  if (r.status === 'shock') {
    const fell = ret !== null && ret < 0 ? `Last year the portfolio fell ${percentShort(-ret, 1)}, ` : 'Last year the portfolio fell ';
    return {
      title: 'A shock year.',
      body: `${fell}which is ${bunker} or more, so this year pays the base only and the bonus waits.`,
    };
  }
  if (r.status === 'recovery') {
    return {
      title: 'A recovery year.',
      body: `The year before last the portfolio fell ${deep} or more, so this year pays the base and ${percentShort(r.bonusShare, 0)} of the bonus.`,
    };
  }
  if (!plan.floorOn || floor <= 0) {
    return { title: 'A normal year.', body: 'With no floor, the shock rule is off and the whole amount flexes with markets.' };
  }
  if (!plan.shock.on) {
    return { title: 'A normal year.', body: 'The shock rule is switched off, so the full bonus is paid whatever last year did.' };
  }
  if (mode === 'january' && ret !== null) {
    return { title: 'A normal year.', body: `Last year’s return was not a fall of ${bunker} or more, so the full bonus is paid.` };
  }
  return {
    title: 'A normal year.',
    body: `Base and full bonus. After a fall of ${bunker} or more in a year, the next year would pay the base only; the January check-in reads last year’s return.`,
  };
}
