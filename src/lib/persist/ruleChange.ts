// Plans and links carry the rule version they were made with (CLAUDE.md). A plan made under an older
// rule is opened under the current one: fields it does not have take their current defaults (for
// 1.0.0 plans, the limit on cuts is switched on at 25%; for plans before 1.2.0, the base stays level
// and is worked out unless a floor was typed; for plans before 1.3.0, money that has not arrived yet is
// not spent), and the page says once what changed.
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
  const parts = [`This ${what === 'link' ? 'shared plan' : 'plan'} was made under rule ${v}; the page now uses rule ${RULE_VERSION}.`];
  if (madeUnderOlderRule(v, '1.1.0')) {
    parts.push(
      'There is now a limit on cuts, on by default: in a year after a bad market, planned spending falls by at most 25% from last year’s. You can switch it off under “Fixed costs and spending shape”.',
    );
  }
  if (madeUnderOlderRule(v, '1.2.0')) {
    parts.push(
      'The base is now the most you could commit to fixed costs, worked out from the past record unless you typed a figure of your own. It stays the same every year after inflation instead of growing. ' +
        'The year’s total does not change because of this, unless you switched on the shock rule, which now cuts deeper.',
    );
  }
  if (madeUnderOlderRule(v, '1.3.0')) {
    parts.push(
      'The rule also no longer spends money that has not arrived yet, such as Social Security that starts years from now. This changes only plans whose portfolio could not carry the spending until then.',
    );
  }
  return parts.join(' ');
}
