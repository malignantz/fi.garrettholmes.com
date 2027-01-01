// Plans and links carry the rule version they were made with (CLAUDE.md). A plan made under an older
// rule is opened under the current one: fields it does not have take their current defaults (for
// 1.0.0 plans, the limit on cuts is switched on at 25%), and the page says once what changed.
import { RULE_VERSION } from '../../engine/VERSION';

/** The rule version assumed for a plan, link or autosaved copy that does not say (all of them predate 1.1.0). */
export const UNVERSIONED_RULE = '1.0.0';

function parts(v: string): number[] {
  return v.split('.').map((x) => Number.parseInt(x, 10) || 0);
}

/** True when `made` (absent: 1.0.0) is an older rule version than the one this page runs. */
export function madeUnderOlderRule(made: string | null | undefined, current: string = RULE_VERSION): boolean {
  const a = parts(typeof made === 'string' && made.trim() !== '' ? made : UNVERSIONED_RULE);
  const b = parts(current);
  for (let i = 0; i < Math.max(a.length, b.length); i++) {
    const x = a[i] ?? 0;
    const y = b[i] ?? 0;
    if (x !== y) return x < y;
  }
  return false;
}

/** The one-time notice for a plan made under an older rule, or null when it was made under this one. */
export function ruleChangeNotice(made: string | null | undefined, what: 'plan' | 'link' = 'plan'): string | null {
  if (!madeUnderOlderRule(made)) return null;
  const v = typeof made === 'string' && made.trim() !== '' ? made : UNVERSIONED_RULE;
  return (
    `This ${what === 'link' ? 'shared plan' : 'plan'} was made under rule ${v}; the page now uses rule ${RULE_VERSION}, which adds a limit on cuts, on by default: ` +
    'in a year after a bad market, planned spending falls by at most 25% from last year’s. The floor still wins, and the limit never plans more than the money there is. ' +
    'In Explore this year’s figure does not change. In the January check-in it can, once last year’s planned spending is entered or filled in from the yearly log; later years in the projection, the replay and the largest one-year cut can change too. ' +
    `To see the plan as rule ${v} gave it, switch off “Limit on cuts” under “Floor and spending shape”.`
  );
}
