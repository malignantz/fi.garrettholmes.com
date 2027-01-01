// The closed line of each assumptions group: "Label — current value".
import { effectiveFloor, planHorizon } from '../../engine/plan';
import type { Plan, SocialSecurityPlan } from '../../engine/plan';
import { money, moneyCompact, percentShort, years } from '../format';

export function peopleSummary(p: Plan): string {
  const h = years(planHorizon(p));
  if (!p.person2) return `age ${p.person1.age}, planning to ${p.person1.planToAge} · ${h}`;
  return `ages ${p.person1.age} and ${p.person2.age}, to ${p.person1.planToAge} and ${p.person2.planToAge} · ${h}`;
}

export function portfolioSummary(p: Plan, r: number): string {
  const mix = p.stockShare >= 1 ? 'all stocks' : `${percentShort(p.stockShare, 0)} stocks`;
  const ret = p.returnOverride !== null ? `your return ${percentShort(p.returnOverride, 1)}` : `return ${percentShort(r, 2)} after fees`;
  return `${mix}, ${percentShort(p.usShare, 0)} of them US · ${ret}`;
}

/** "cuts limited to 25%" or "no limit on cuts". */
export function cutLimitSummary(p: Plan): string {
  return p.cutLimit.on ? `cuts limited to ${percentShort(p.cutLimit.maxCut, 0)}` : 'no limit on cuts';
}

export function floorSummary(p: Plan): string {
  const tilt = `tilt ${percentShort(p.tilt, 0)}`;
  const lim = cutLimitSummary(p);
  if (!p.floorOn) return `no floor · ${tilt} · ${lim} · shock rule off`;
  const f = effectiveFloor(p);
  const fl = p.floorFollowsPortfolio ? `floor ${money(f, 100)} (${percentShort(p.floorShare, 1)} of the portfolio)` : `floor ${money(f, 100)}`;
  const shock = !p.shock.on ? 'shock rule off' : p.shock.variant === 'cliff' ? 'shock rule on, all-or-nothing' : 'shock rule on, gradual';
  return `${fl} · ${tilt} · ${lim} · ${shock}`;
}

function ssOne(s: SocialSecurityPlan): string {
  if (s.mode === 'none') return 'none';
  return `${money(s.monthlyBenefitAtClaim)} a month from ${s.claimAge}, counted at ${percentShort(s.countedShare, 0)}`;
}

export function ssSummary(p: Plan): string {
  if (!p.person2) return ssOne(p.socialSecurity.person1);
  return `you: ${ssOne(p.socialSecurity.person1)}; partner: ${ssOne(p.socialSecurity.person2)}`;
}

export function incomeSummary(p: Plan): string {
  const rows = p.otherIncome;
  if (rows.length === 0) return 'none';
  if (rows.length === 1) {
    const r = rows[0];
    return `${r.label || 'income'}, ${moneyCompact(r.amount)} a year from ${r.startAge}${r.endAge === null ? '' : ` to ${r.endAge}`}`;
  }
  const list = rows.slice(0, 3).map((r) => r.label || 'income');
  return `${rows.length} rows: ${list.join(', ')}${rows.length > 3 ? '…' : ''}`;
}

export function oneOffSummary(p: Plan): string {
  const rows = p.oneOffs;
  if (rows.length === 0) return 'none';
  const one = (r: Plan['oneOffs'][number]) =>
    `${r.label || (r.amount >= 0 ? 'money in' : 'cost')} ${r.amount >= 0 ? '+' : '−'}${moneyCompact(Math.abs(r.amount))} in ${r.year}`;
  if (rows.length <= 2) return rows.map(one).join('; ');
  return `${rows.length} rows: ${rows
    .slice(0, 3)
    .map((r) => r.label || 'item')
    .join(', ')}${rows.length > 3 ? '…' : ''}`;
}

export function taxSummary(p: Plan): string {
  return p.taxRate > 0 ? `${percentShort(p.taxRate, 1)}, a rough figure` : 'none set (figures are before tax)';
}

export function stressSummary(p: Plan): string {
  if (p.haircut <= 0) return 'past returns as they were';
  const pts = (p.haircut * 100).toFixed(2).replace(/0+$/, '').replace(/\.$/, '');
  return `every past year ${pts} ${pts === '1' ? 'point' : 'points'} worse`;
}
