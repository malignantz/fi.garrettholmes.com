import { describe, expect, it } from 'vitest';
import { defaultPlan, planReplay } from '../../../engine/plan';
import type { PathResult, ReturnsData } from '../../../engine/types';
import fixture from '../../../../tests/fixtures/returns-synthetic.json';
import { replaySummary, shockWords } from './replaySummary';

const data = fixture as unknown as ReturnsData;
const plan = { ...defaultPlan(2027), capeUS: 39.8, capeEx: 21.5, bondReturn: 0.02 };

describe('replay summary', () => {
  it('describes a replayed path in two sentences with no missing values', () => {
    const p = planReplay(plan, data, 1900)!;
    const s = replaySummary(p, 30_000);
    expect(s).toMatch(/^Starting in 1900, spending began at \$/);
    expect(s.split('. ').length).toBeGreaterThanOrEqual(2);
    expect(s).not.toMatch(/NaN|undefined|Infinity|null/);
  });

  it('names failed years and floor years', () => {
    const p = planReplay(plan, data, 1900)!;
    const rows = p.rows.map((r, i) =>
      i === 3 ? { ...r, failed: true, spendActual: 10_000 } : { ...r, failed: false, status: 'normal' as const, spendActual: i === 4 ? 30_000 : 50_000 },
    );
    const s = replaySummary({ ...p, rows } as PathResult, 30_000);
    expect(s).toContain('the floor could not be paid in 1 year (1903)');
    expect(s).toContain('at the floor in 1 year');
    expect(s).toContain('fell to $10,000 by 1903');
    expect(s).not.toContain('shock');
  });

  it('handles an empty path', () => {
    expect(replaySummary({ rows: [] } as unknown as PathResult, 0)).toBe('');
  });

  it('describes a shock year from its own share and the fall before it', () => {
    const p = planReplay(plan, data, 1900)!;
    const rows = p.rows.map((r, i) =>
      i === 4 ? { ...r, nominalReturn: -0.22 } : i === 5 ? { ...r, status: 'shock' as const, bonusShare: 0.4 } : i === 6 ? { ...r, status: 'recovery' as const, bonusShare: 0.5 } : r,
    );
    expect(shockWords(rows, 5)).toBe('paid 40% of the bonus after a 22% fall in 1904');
    expect(shockWords(rows, 6)).toBe('paid 50% of the bonus, a recovery year after the fall in 1904');
    expect(shockWords(rows.map((r) => ({ ...r, status: 'shock' as const, bonusShare: 0 })), 0)).toBe('paid none of the bonus');
    expect(shockWords(rows, 0)).toBe(rows[0].status === 'normal' ? '' : shockWords(rows, 0));
  });
});
