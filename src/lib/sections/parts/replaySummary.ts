// The two-sentence plain-language summary of one replayed start year.
import type { PathResult } from '../../../engine/types';
import { money, percentShort } from '../../format';
import { plural, yearRuns } from '../../charts/scale';

const m = (x: number) => money(x, 100);

type Row = PathResult['rows'][number];

/**
 * What the shock rule did in row i, from the row's own data: "paid 40% of the bonus after a 22% fall
 * in 1973". The fall is the previous row's return on the shock basis; year 0 has no previous row.
 */
export function shockWords(rows: readonly Row[], i: number, basis: 'nominal' | 'real' = 'nominal'): string {
  const r = rows[i];
  if (!r || r.status === 'normal') return '';
  const share = r.bonusShare <= 0.0005 ? 'none of the bonus' : `${percentShort(r.bonusShare, 0)} of the bonus`;
  const prev = i > 0 ? rows[i - 1] : null;
  const ret = prev ? (basis === 'real' ? prev.realReturn : prev.nominalReturn) : null;
  if (r.status === 'shock') {
    const after = ret !== null && ret < 0 ? ` after a ${percentShort(-ret, 0)} fall${prev?.year != null ? ` in ${prev.year}` : ''}` : '';
    return `paid ${share}${after}`;
  }
  const prev2 = i > 1 ? rows[i - 2] : null;
  return `paid ${share}, a recovery year${prev2?.year != null ? ` after the fall in ${prev2.year}` : ''}`;
}

/**
 * True when the limit on cuts held this year's planned spending up: it raised the total above the
 * year's target and planned spending is above both the target and the floor (spec section 6).
 */
export function limitHeld(r: Row, floor: number): boolean {
  return r.total > r.target + 0.005 && r.spend > Math.max(r.target, floor) + 0.005;
}

export function replaySummary(p: PathResult, floor: number, split = true): string {
  const rows = p.rows;
  if (rows.length === 0) return '';
  const first = rows[0];
  const last = rows[rows.length - 1];
  let low = rows[0];
  for (const r of rows) if (r.spendActual < low.spendActual - 0.005) low = r;
  const label = p.startYear ?? first.year ?? '';
  const when = (r: (typeof rows)[number]) => (r.year !== null ? `by ${r.year} (age ${r.age})` : `by age ${r.age}`);

  let s1 = `Starting in ${label}, spending began at ${m(first.spendActual)}`;
  if (low === first || low.spendActual >= first.spendActual - 0.5) s1 += `, never fell below that`;
  else if (low === last) s1 += `, and fell to ${m(low.spendActual)} ${when(low)}, the last year shown`;
  else s1 += `, fell to ${m(low.spendActual)} ${when(low)}`;
  if (low !== last) s1 += `, and was ${m(last.spendActual)} ${last.year !== null ? `in ${last.year}` : 'in the last year'} at age ${last.age}`;
  s1 += '.';

  const failed = rows.filter((r) => r.failed);
  const atFloor = floor > 0 ? rows.filter((r) => !r.failed && r.spendActual <= floor + 0.005).length : 0;
  const bits: string[] = [];
  if (failed.length > 0) {
    const ys = failed.map((r) => r.year).filter((y): y is number => y !== null);
    bits.push(`${floor > 0 ? 'the floor' : 'the full amount'} could not be paid in ${plural(failed.length, 'year')}${ys.length ? ` (${yearRuns(ys)})` : ''}`);
  }
  if (atFloor > 0) bits.push(`spending sat at the floor in ${plural(atFloor, 'year')}`);
  const held = split ? rows.filter((r) => limitHeld(r, floor)) : [];
  if (held.length > 0) {
    const ys = held.map((r) => r.year).filter((y): y is number => y !== null);
    bits.push(`the limit on cuts held spending up in ${plural(held.length, 'year')}${ys.length ? ` (${yearRuns(ys)})` : ''}`);
  }
  const shocks = rows.filter((r) => r.status === 'shock').length;
  if (shocks > 0) bits.push(`${plural(shocks, 'shock year')} paid less of the bonus after a fall`);
  const end = last.endBalance;
  let s2 = `The portfolio went from ${money(first.balance, 1000)} to ${money(end, 1000)}${p.partial ? ' when the data end' : ' at the end of the plan'}`;
  s2 += bits.length ? `; ${bits.join('; ')}.` : '.';
  return `${s1} ${s2}`;
}
