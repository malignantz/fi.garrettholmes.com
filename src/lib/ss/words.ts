// A person's Social Security in words, the same wherever the plan is described.
import { ssMonthly } from '../../engine/plan';
import type { Plan } from '../../engine/plan';
import { money, percentShort } from '../format';

type Who = 'person1' | 'person2';

/** Whether any benefit from this person reaches the plan. */
export function ssCounts(plan: Plan, who: Who): boolean {
  return plan.socialSecurity[who].countedShare > 0 && ssMonthly(plan, who) > 0;
}

/** "$1,800 a month from 67, counted at 80%", or "none". An estimate says that it is one. */
export function ssWords(plan: Plan, who: Who): string {
  const s = plan.socialSecurity[who];
  if (!plan[who] || s.mode === 'none') return 'none';
  const guess = s.mode === 'estimated' ? ' (estimate)' : '';
  return `${money(ssMonthly(plan, who))} a month from ${s.claimAge}${guess}, counted at ${percentShort(s.countedShare, 0)}`;
}
