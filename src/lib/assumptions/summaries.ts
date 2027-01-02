// The line under each assumptions group's label: its current value, in words.
import { effectiveFloor, planHorizon } from '../../engine/plan';
import type { FloorSource, Plan, SocialSecurityPlan } from '../../engine/plan';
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

/** "25% limit on cuts" or "no limit on cuts". */
export function cutLimitSummary(p: Plan): string {
  return p.cutLimit.on ? `${percentShort(p.cutLimit.maxCut, 0)} limit on cuts` : 'no limit on cuts';
}

/** The tilt and the shock rule are named only when they are not at their defaults (100% and off). */
export function floorSummary(p: Plan, source: FloorSource, known = true): string {
  const f = known ? money(effectiveFloor(p), 100) : '…';
  const parts = [
    !p.floorOn ? 'no floor' : source === 'worked-out' ? `fixed costs ${f}, worked out` : source === 'carried' ? `fixed costs ${f}, last year’s base` : `fixed costs ${f}, your figure`,
    cutLimitSummary(p),
  ];
  if (Math.abs(p.tilt - 1) > 1e-9) parts.push(`tilt ${percentShort(p.tilt, 0)}`);
  if (p.floorOn && p.shock.on) parts.push(p.shock.variant === 'cliff' ? 'shock rule on, all-or-nothing' : 'shock rule on, gradual');
  return parts.join(' · ');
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
    return `${r.label || 'income'}, ${moneyCompact(r.amount)} a year from ${r.startAge}${r.endAge === null ? '' : ` to ${r.endAge}`}${r.risesWithInflation ? '' : ', not rising with inflation'}`;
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
