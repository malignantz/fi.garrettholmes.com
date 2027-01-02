// The sensitivity strip: this year's figure under small changes to one input at a time, in pairs.
// CAPE, plan-to age and Social Security share come from the engine's `sensitivity()`; the return,
// fee, floor and portfolio tweaks are worked out here the same way (planThisYear on a copy).
import { planThisYear, PLAN_LIMITS, sensitivity, ssMonthly, withSsFixed } from '../../../engine/plan';
import type { Plan } from '../../../engine/plan';
import { money, percentShort } from '../../format';

export interface SensSide {
  label: string;
  /** Planned spending this year under the change, real $. */
  spend: number;
  /** spend minus the plan's own. */
  delta: number;
  /** Base under the change (for the floor tweak, which moves the base and not the total). */
  base: number;
}

export interface SensPair {
  key: string;
  label: string;
  sides: SensSide[];
  /** Largest absolute change in the pair. */
  size: number;
  /** A sentence on what changes. */
  words: string;
}

const clamp = (x: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, x));

export function sensitivityStrip(plan: Plan, january: boolean): { spend: number; base: number; pairs: SensPair[] } {
  const opts = { january };
  const own = planThisYear(plan, opts).result;
  const run = (label: string, p: Plan): SensSide => {
    const r = planThisYear(p, opts).result;
    return { label, spend: r.spend, delta: r.spend - own.spend, base: r.base, };
  };
  const pairs: SensPair[] = [];
  const add = (key: string, label: string, sides: SensSide[], words?: (s: SensSide[]) => string) => {
    const ok = sides.filter((s) => Number.isFinite(s.spend));
    if (ok.length === 0) return;
    const size = Math.max(...ok.map((s) => Math.abs(s.delta)));
    pairs.push({ key, label, sides: ok, size, words: words ? words(ok) : defaultWords(ok) });
  };

  // From the engine's own list (explore mode); in January mode the same variants with that year's fields.
  const eng = sensitivity(plan).items;
  const pick = (prefix: string) => eng.filter((i) => i.key.startsWith(prefix));
  const sideFromEngine = (key: string, label: string, mut: (p: Plan) => Plan): SensSide => {
    const item = eng.find((i) => i.key === key);
    if (!january && item) return { label, spend: item.spend, delta: item.spend - own.spend, base: planThisYear(mut(plan)).result.base };
    return run(label, mut(plan));
  };

  if (pick('capeUS-').length) {
    add('cape', 'US valuation (CAPE)', [
      sideFromEngine('capeUS-25', 'CAPE 25', (p) => ({ ...p, capeUS: 25 })),
      sideFromEngine('capeUS-45', 'CAPE 45', (p) => ({ ...p, capeUS: 45 })),
    ]);
  }

  const rGross = own.ret.rGross;
  const [rLo, rHi] = PLAN_LIMITS.returnOverride;
  const lower = clamp(rGross - 0.005, rLo, rHi);
  const higher = clamp(rGross + 0.005, rLo, rHi);
  add('return', 'Assumed return', [
    run(lower < rGross - 0.0049 ? 'Half a point lower' : 'At its lowest', { ...plan, returnOverride: lower }),
    run(higher > rGross + 0.0049 ? 'Half a point higher' : 'At its highest', { ...plan, returnOverride: higher }),
  ]);

  const planTo = (age: number) => (p: Plan): Plan => ({
    ...p,
    person1: { ...p.person1, planToAge: age },
    person2: p.person2 ? { ...p.person2, planToAge: age } : null,
  });
  add('planTo', 'Plan-to age', [sideFromEngine('planTo-95', 'To 95', planTo(95)), sideFromEngine('planTo-105', 'To 105', planTo(105))]);

  const hasSS = ssMonthly(plan, 'person1') > 0 || ssMonthly(plan, 'person2') > 0;
  if (hasSS) {
    const share = (s: number) => (p: Plan): Plan => ({
      ...p,
      socialSecurity: {
        person1: { ...p.socialSecurity.person1, countedShare: s },
        person2: { ...p.socialSecurity.person2, countedShare: s },
      },
    });
    add('ss', 'Share of Social Security counted', [sideFromEngine('ssCounted-0', 'None of it', share(0)), sideFromEngine('ssCounted-100', 'All of it', share(1))]);
  }

  const [fLo, fHi] = PLAN_LIMITS.fee;
  add('fee', 'Fee', [
    run('No fee', { ...plan, fee: fLo }),
    run(`Fee ${percentShort(clamp(plan.fee + 0.005, fLo, fHi), 2)}`, { ...plan, fee: clamp(plan.fee + 0.005, fLo, fHi) }),
  ]);

  if (plan.floorOn) {
    const f = plan.floorFollowsPortfolio ? plan.floorShare * plan.portfolio : plan.floor;
    const set = (v: number) => (p: Plan): Plan => ({ ...p, floorFollowsPortfolio: false, floor: Math.max(0, v) });
    add(
      'floor',
      'Base',
      [run(money(Math.max(0, f - 5000)), set(f - 5000)(plan)), run(money(f + 5000), set(f + 5000)(plan))],
      (s) => {
        const moved = s.some((x) => Math.abs(x.delta) >= 0.5);
        const base = s.map((x) => money(x.base, 100)).join(' or ');
        return moved
          ? `${defaultWords(s)} The base becomes ${base}.`
          : `The total does not change: the base only sets how much of it is fixed. The base becomes ${base}.`;
      },
    );
  }

  const fixed = withSsFixed(plan);
  add('portfolio', 'Portfolio', [run('20% lower', { ...fixed, portfolio: plan.portfolio * 0.8 }), run('20% higher', { ...fixed, portfolio: plan.portfolio * 1.2 })]);

  pairs.sort((a, b) => b.size - a.size);
  return { spend: own.spend, base: own.base, pairs };
}

function signed(d: number): string {
  if (Math.abs(d) < 50) return 'no change';
  return `${d > 0 ? '+' : '−'}${money(Math.abs(d), 100)}`;
}

export function defaultWords(sides: SensSide[]): string {
  return sides.map((s) => `${s.label}: ${money(s.spend, 100)} (${signed(s.delta)}).`).join(' ');
}

export { signed as signedMoney };
