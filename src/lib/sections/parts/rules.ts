// Names and one-line descriptions of the rules in the comparison. Parameters are read from the
// engine's defaults, never typed here.
import type { RuleName } from '../../../engine/types';
import { DEFAULT_GK, DEFAULT_VANGUARD, DEFAULT_VPW } from '../../../engine/defaults';
import { percentShort } from '../../format';

export interface RuleText {
  name: string;
  /** The name on the strategy picker, which shows the rate elsewhere. */
  pick: string;
  /** One short line under the picker. */
  line: string;
  short: string;
  what: string;
  strength: string;
  weakness: string;
}

export function ruleText(rule: RuleName, rate: number): RuleText {
  const r = percentShort(rate, 1);
  switch (rule) {
    case 'combined':
      return {
        name: 'Base and bonus',
        pick: 'Base & Bonus',
        line: 'Worked out again every year from what is left, with a floor under it.',
        short: 'Base and bonus',
        what: 'Each year, spending is worked out again from the portfolio, outside income and the years left, and never set below the floor while the money lasts. It is shown as a steadier base and a bonus on top; with the shock rule off the split names the parts and does not change the amount.',
        strength: 'Keeps a floor while spending more when markets allow.',
        weakness: 'Spending can drop sharply in one year when the balance falls.',
      };
    case 'fixed':
      return {
        name: `Fixed ${r} (“the 4% rule”, Bengen 1994)`,
        pick: 'Fixed (4% rule)',
        line: 'The same amount every year, rising only with inflation.',
        short: `Fixed ${r}`,
        what: `Take ${r} of the starting portfolio in the first year, then the same amount after inflation every year.`,
        strength: 'Perfectly steady and the simplest to follow.',
        weakness: 'Ignores markets, so it can run the account dry or leave a great deal unspent.',
      };
    case 'vanguard':
      return {
        name: 'Vanguard dynamic spending',
        pick: 'Vanguard dynamic',
        line: 'A share of the balance, with small limits on each year’s rise or fall.',
        short: 'Vanguard dynamic',
        what: `Take ${r} of each year’s balance, but no more than ${percentShort(DEFAULT_VANGUARD.ceiling, 1)} above or ${percentShort(DEFAULT_VANGUARD.floor, 1)} below last year’s spending.`,
        strength: 'Small year-to-year changes while still following the markets.',
        weakness: 'Slow to cut, so a long bad run can lower spending for many years.',
      };
    case 'gk':
      return {
        name: 'Guyton-Klinger decision rules',
        pick: 'Guyton-Klinger',
        line: 'Steady, with a cut or a raise when the withdrawal rate drifts too far.',
        short: 'Guyton-Klinger',
        what: `Start at ${r} and follow inflation; cut ${percentShort(DEFAULT_GK.cut, 0)} when the withdrawal rate rises ${percentShort(DEFAULT_GK.upper - 1, 0)} above where it started, raise ${percentShort(DEFAULT_GK.raise, 0)} when it falls ${percentShort(1 - DEFAULT_GK.lower, 0)} below.`,
        strength: 'Spending changes only in steps, and only when the rules fire.',
        weakness: 'Repeated cuts can push spending low in a long downturn.',
      };
    case 'vpw':
      return {
        name: 'Variable percentage withdrawal (VPW, Bogleheads)',
        pick: 'VPW',
        line: 'A share of the balance that grows with age. It follows every market swing.',
        short: 'VPW',
        what: `Take a percentage of each year’s balance that rises with age, worked out to age ${DEFAULT_VPW.toAge} and never above ${percentShort(DEFAULT_VPW.maxRate, 0)}.`,
        strength: 'Cannot run out and tends to use the money fully.',
        weakness: 'Spending moves with every market swing and has no floor.',
      };
  }
}
