// The plain-language summary of a plan: one paragraph the reader can copy. Built only from what
// the page already shows; it says "could" and "would have", never "will" or "safe".
import { lowestIsAfterRunningOut } from '../lowest';
import { ssMonthly } from '../../engine/plan';
import type { Plan, PlanThisYear } from '../../engine/plan';
import type { SimBundle } from '../worker/protocol';
import { money, moneyHero, percent, percentShort } from '../format';

function list(items: string[]): string {
  if (items.length <= 1) return items.join('');
  return items.slice(0, -1).join(', ') + ' and ' + items[items.length - 1];
}

const count = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;

export function plainSummary(plan: Plan, t: PlanThisYear, sim: SimBundle | null): string {
  const r = t.result;
  const bonusPaid = Math.max(r.spend - r.base, 0);
  const ages = plan.person2 ? `${plan.person1.age} and ${plan.person2.age}` : `${plan.person1.age}`;
  const parts: string[] = [];

  let first = `At ${ages} with ${money(plan.portfolio, 1000)}, the rule suggests spending about ${moneyHero(r.spend)} this year`;
  if (t.floor <= 0) {
    first += ', all of it a bonus that moves with markets, because the plan sets no base.';
  } else if (r.status === 'shock' && r.bonusShare <= 0) {
    first += `: the ${moneyHero(r.base)} base only. Last year’s fall was large enough that none of the ${moneyHero(r.bonus)} bonus is paid this year.`;
  } else if (r.status === 'shock') {
    first += `: a ${moneyHero(r.base)} base plus ${moneyHero(bonusPaid)}, which is ${percentShort(r.bonusShare, 0)} of a ${moneyHero(r.bonus)} bonus, because last year’s fall triggered the shock rule.`;
  } else if (r.status === 'recovery') {
    first += `: a ${moneyHero(r.base)} base, plus ${moneyHero(bonusPaid)}, which is ${percentShort(r.bonusShare, 0)} of a ${moneyHero(r.bonus)} bonus, because the portfolio fell sharply the year before last.`;
  } else {
    const lim = plan.cutLimit.on ? `, though the limit on cuts keeps a fall from one year to the next to ${percentShort(plan.cutLimit.maxCut, 0)} or less while the money lasts` : '';
    first += `: a ${moneyHero(r.base)} base and a ${moneyHero(bonusPaid)} bonus. The whole figure can fall after a bad year${lim}; the base is meant to stay level, and it does so only as long as the money lasts.`;
  }
  parts.push(first);
  const c = r.cutLimit;
  if (c.bound && c.held >= 0.005 && c.spendPrev !== null && c.maxCut !== null) {
    parts.push(
      `This year the limit on cuts holds spending at ${percentShort(1 - c.maxCut, 0)} of last year’s ${moneyHero(c.spendPrev)} where the rule alone would pay ${moneyHero(c.spendWithoutLimit)}; the ${moneyHero(c.held)} held up comes out of later years.`,
    );
  } else if (c.on && c.spendPrev === null && plan.january.lastYearBase !== null) {
    parts.push('Last year’s planned spending is not entered, so the limit on cuts does not apply this year.');
  }

  let second = `That is about ${money(r.spend / 12, 10)} a month`;
  if (r.withdrawal > 0.5) second += `; the portfolio would supply ${moneyHero(r.withdrawal)} of it, ${percent(r.withdrawalShare, 1)} of the balance.`;
  else second += '; outside income covers it this year.';
  parts.push(second);

  const income: string[] = [];
  (['person1', 'person2'] as const).forEach((person, i) => {
    const s = plan.socialSecurity[person];
    if (s.mode === 'none' || !plan[person]) return;
    const who = plan.person2 ? (i === 0 ? 'your' : 'your partner’s') : '';
    income.push(`${who ? who + ' ' : ''}Social Security of ${money(ssMonthly(plan, person), 10)} a month from ${s.claimAge}${s.mode === 'estimated' ? ' (estimated from the portfolio)' : ''}, counted at ${percentShort(s.countedShare, 0)}`);
  });
  const level = plan.otherIncome.filter((r) => !r.risesWithInflation).length;
  if (plan.otherIncome.length > 0) income.push(`${count(plan.otherIncome.length, 'other income row', 'other income rows')}${level ? ` (${level} not rising with inflation)` : ''}`);
  if (plan.oneOffs.length > 0) income.push(count(plan.oneOffs.length, 'dated one-off', 'dated one-offs'));
  if (income.length > 0) parts.push(`It counts on ${list(income)}.`);

  if (plan.taxRate > 0) {
    parts.push(`After one rough tax rate of ${percentShort(plan.taxRate, 1)}, that would leave about ${moneyHero(t.afterTax.spend)} to spend.`);
  }

  if (sim && sim.windows > 0) {
    const risk = sim.risk;
    const span = sim.firstStartYear !== null && sim.lastStartYear !== null ? ` from ${sim.firstStartYear} to ${sim.lastStartYear}` : '';
    let hist = `Run through the ${sim.windows} past start years${span}`;
    if (t.floor > 0) {
      const touched = risk.floorTouches.length;
      const failed = risk.failed.length;
      hist += `, spending would have fallen to the ${moneyHero(t.floor)} base in ${count(touched, 'start year', 'start years')}`;
      hist += failed === 0 ? ' and the base would always have been paid' : `, and the base could not have been paid in ${failed}`;
    }
    if (risk.largestCut) {
      const where = risk.largestCut.startYear !== null ? ` (the ${risk.largestCut.startYear} start, at age ${risk.largestCut.age})` : '';
      hist += `; the largest one-year cut would have been ${percent(risk.largestCut.share, 0)}${where}`;
    }
    if (risk.lowestSpend) {
      const where = risk.lowestSpend.startYear !== null ? ` (the ${risk.lowestSpend.startYear} start, at age ${risk.lowestSpend.age})` : '';
      hist += `; ${lowestIsAfterRunningOut(risk) ? 'the least paid in a year, after the money ran out,' : 'the lowest single year'} would have been ${moneyHero(risk.lowestSpend.value)}${where}`;
    }
    hist += '.';
    parts.push(hist);
    parts.push(
      'Those start years overlap and come from markets that stayed open, so they are thin evidence: the future could be worse than any of them, and the figure is worked out again each January.',
    );
  } else {
    parts.push('The future could be worse than anything in the past record, and the figure is worked out again each January.');
  }
  return parts.join(' ');
}
