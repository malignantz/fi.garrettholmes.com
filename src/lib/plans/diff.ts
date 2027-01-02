// The inputs that differ between two plans, labelled in words, for "compare two plans".
import { DEFAULT_SHOCK } from '../../engine/defaults';
import { effectiveFloor } from '../../engine/plan';
import type { Plan } from '../../engine/plan';
import { decimal, money, percentShort } from '../format';

export interface InputDifference {
  /** Stable key. */
  key: string;
  /** What the input is, in words. */
  label: string;
  /** How it reads in each plan. */
  a: string;
  b: string;
}

interface Field {
  key: string;
  label: string;
  read: (p: Plan) => string;
}

const pct = (x: number) => percentShort(x, 2);
const opt = (x: number | null, f: (v: number) => string) => (x === null ? 'not entered' : f(x));
const onOff = (b: boolean) => (b ? 'on' : 'off');

/** The shock rule's setting in words, right for each variant. */
export function shockWords(p: Plan): string {
  const s = p.shock;
  if (!s.on) return 'off';
  const from = percentShort(DEFAULT_SHOCK.gradStart ?? 0.1, 0);
  const deep = percentShort(s.deep, 0);
  const rec = `${percentShort(s.recoveryShare, 0)} of the bonus the year after a fall of ${deep} or more`;
  switch (s.variant) {
    case 'graduated':
      return `on: the bonus paid shrinks from all to none as last year’s fall goes from ${from} to ${deep}; ${rec}`;
    case 'cliff':
      return `on: no bonus the year after a fall of ${percentShort(s.bunker, 0)} or more; ${rec}`;
    case 'half':
      return `on: half the bonus after a fall of ${percentShort(s.bunker, 0)}, none after ${deep}`;
    case 'cliff-drawdown':
      return `on: no bonus after a fall of ${percentShort(s.bunker, 0)} while the balance is well below its peak`;
    default:
      return 'off';
  }
}

function ss(p: Plan, who: 'person1' | 'person2'): string {
  if (who === 'person2' && !p.person2) return 'no second person';
  const s = p.socialSecurity[who];
  if (s.mode !== 'known') return 'none';
  return `${money(s.monthlyBenefitAtClaim)} a month from ${s.claimAge}, counted at ${percentShort(s.countedShare, 0)}`;
}

function incomeRows(p: Plan): string {
  if (p.otherIncome.length === 0) return 'none';
  return p.otherIncome
    .map((r) => `${r.label || 'unnamed'} ${money(r.amount)} a year from ${r.startAge}${r.endAge === null ? '' : ` to ${r.endAge}`}${r.risesWithInflation ? '' : ', not rising with inflation'}`)
    .join('; ');
}

function oneOffRows(p: Plan): string {
  if (p.oneOffs.length === 0) return 'none';
  return p.oneOffs.map((r) => `${r.label || 'unnamed'} ${money(r.amount)} in ${r.year}`).join('; ');
}

const FIELDS: Field[] = [
  { key: 'portfolio', label: 'Portfolio', read: (p) => money(p.portfolio) },
  { key: 'age1', label: 'Your age', read: (p) => String(p.person1.age) },
  { key: 'planTo1', label: 'Plan to age', read: (p) => String(p.person1.planToAge) },
  { key: 'person2', label: 'Second person', read: (p) => (p.person2 ? `age ${p.person2.age}, plan to ${p.person2.planToAge}` : 'none') },
  { key: 'stockShare', label: 'Share in stocks', read: (p) => pct(p.stockShare) },
  { key: 'usShare', label: 'US share of the stocks', read: (p) => pct(p.usShare) },
  { key: 'capeUS', label: 'US CAPE', read: (p) => decimal(p.capeUS, 2) },
  { key: 'capeEx', label: 'Ex-US CAPE', read: (p) => decimal(p.capeEx, 2) },
  { key: 'returnOverride', label: 'Assumed return', read: (p) => (p.returnOverride === null ? 'calculated' : `your own: ${pct(p.returnOverride)}`) },
  { key: 'bondReturn', label: 'Bond return after inflation', read: (p) => pct(p.bondReturn) },
  { key: 'fee', label: 'Fees a year', read: (p) => pct(p.fee) },
  { key: 'floor', label: 'Floor', read: (p) => (p.floorOn ? `${money(effectiveFloor(p))} a year` : 'off') },
  { key: 'tilt', label: 'Lifetime tilt', read: (p) => percentShort(p.tilt, 0) },
  { key: 'baseGrowth', label: 'Base growth a year', read: (p) => pct(p.baseGrowth) },
  { key: 'cutLimit', label: 'Limit on cuts', read: (p) => (p.cutLimit.on ? `at most ${percentShort(p.cutLimit.maxCut, 0)} a year below last year’s planned spending` : 'off') },
  { key: 'shock', label: 'Shock rule (less bonus after a bad year)', read: shockWords },
  { key: 'shockBasis', label: 'Bad-year test reads', read: (p) => (!p.shock.on ? 'off' : p.shock.basis === 'nominal' ? 'the statement return' : 'the return after inflation') },
  { key: 'haircut', label: 'Return haircut in the tests', read: (p) => pct(p.haircut) },
  { key: 'taxRate', label: 'Tax rate', read: (p) => pct(p.taxRate) },
  { key: 'ss1', label: 'Social Security', read: (p) => ss(p, 'person1') },
  { key: 'ss2', label: 'Partner’s Social Security', read: (p) => ss(p, 'person2') },
  { key: 'otherIncome', label: 'Other income', read: incomeRows },
  // Read by the rule only when some income does not rise with inflation.
  { key: 'assumedInflation', label: 'Inflation assumed ahead', read: (p) => (p.otherIncome.some((r) => !r.risesWithInflation) ? pct(p.assumedInflation) : 'not used') },
  { key: 'oneOffs', label: 'One-offs', read: oneOffRows },
  { key: 'jBase', label: 'Last year’s base', read: (p) => opt(p.january.lastYearBase, (v) => money(v)) },
  { key: 'jInfl', label: 'Last year’s inflation', read: (p) => opt(p.january.lastYearInflation, pct) },
  { key: 'jPlanned', label: 'Last year’s planned spending', read: (p) => opt(p.january.lastYearPlanned, (v) => money(v)) },
  { key: 'jRet', label: 'Last year’s return', read: (p) => opt(p.january.lastYearReturn, pct) },
  { key: 'jRet2', label: 'Return the year before', read: (p) => opt(p.january.returnYearBefore, pct) },
  { key: 'jInfl2', label: 'Inflation the year before', read: (p) => opt(p.january.inflationYearBefore, pct) },
];

/** The inputs whose shown values differ, in a fixed order. */
export function planDifferences(a: Plan, b: Plan, opts: { january?: boolean } = {}): InputDifference[] {
  const out: InputDifference[] = [];
  for (const f of FIELDS) {
    if (!opts.january && f.key.startsWith('j')) continue;
    if (f.key === 'ss2' && !a.person2 && !b.person2) continue;
    const va = f.read(a);
    const vb = f.read(b);
    if (va !== vb) out.push({ key: f.key, label: f.label, a: va, b: vb });
  }
  return out;
}
