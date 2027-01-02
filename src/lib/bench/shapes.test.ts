import { describe, expect, it } from 'vitest';
import returns from '../../data/returns.json';
import { defaultPlan, planCompare, resolveFloor } from '../../engine/plan';
import type { ReturnsData } from '../../engine/types';
import { SHAPES, SHAPE_RATE, SHAPE_START } from './shapes';

// The small drawings on the strategy picker are fixed figures, so that they show at once and never
// move. This works them out again from the engine, so they cannot drift from what it does.
describe('strategy shapes', () => {
  const data = returns as unknown as ReturnsData;
  const base = defaultPlan(2027);
  const none = { ...base.socialSecurity.person1, mode: 'none' as const };
  const plan = resolveFloor({ ...base, socialSecurity: { person1: none, person2: none } }, data);
  const entries = planCompare(plan, data, { rate: SHAPE_RATE, keepRuns: true });

  for (const [rule, shape] of Object.entries(SHAPES)) {
    it(`${rule} matches the engine`, () => {
      const rows = entries.find((e) => e.rule === rule)?.run?.paths.find((p) => p.startYear === SHAPE_START)?.rows ?? [];
      const part = (v: number) => Math.round((v / plan.portfolio) * 1000);
      const now = rows.slice(0, shape.spend.length);
      expect(now.map((r) => part(r.spend))).toEqual(shape.spend);
      if (shape.base) expect(now.map((r) => part(r.base))).toEqual(shape.base);
    });
  }
});
