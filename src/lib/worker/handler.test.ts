import { describe, expect, it } from 'vitest';
import { defaultPlan, planSafeFloor, planSimulate, resolveFloor, withFloor } from '../../engine/plan';
import type { ReturnsData } from '../../engine/types';
import { createEngineClient } from './client';
import { createHandler, MIN_PARTIAL_YEARS } from './handler';

import fixture from '../../../tests/fixtures/returns-synthetic.json';

const data = fixture as unknown as ReturnsData;
const plan = { ...defaultPlan(2027), capeUS: 39.8, capeEx: 21.5, bondReturn: 0.02 };
const handle = createHandler(data);

describe('engine worker handler', () => {
  it('simulate returns the aggregates without per-path rows, plus one line per start year', () => {
    const b = handle('simulate', { plan, january: false });
    const full = planSimulate(resolveFloor(plan, data, { january: false }), data);
    expect(b.windows).toBe(full.historical.windows);
    expect(b.percentiles).toEqual(full.percentiles);
    expect(b.risk).toEqual(full.risk);
    expect(b.fixed.rows.length).toBe(full.fixed.rows.length);
    expect(b.starts.length).toBe(b.windows);
    expect(b.starts[0].startYear).toBe(b.firstStartYear);
    for (const s of b.starts) {
      expect(s.lowestSpend).toBeLessThanOrEqual(s.lifetimeAverage + 1e-9);
      expect(Number.isFinite(s.endBalance)).toBe(true);
    }
    expect(b.replayRange).toEqual({ first: 1881, fullLast: b.lastStartYear, partialLast: data.lastYear, dataLastYear: data.lastYear });
    expect(JSON.stringify(b).length).toBeLessThan(80_000);
    expect(JSON.stringify(b)).not.toMatch(/NaN|Infinity/);
  });

  it('works the floor out, and says so, unless the reader typed one', () => {
    const most = planSafeFloor(plan, data).value!;
    const b = handle('simulate', { plan, january: false });
    expect(b.workedOut).toBe(true);
    expect(b.floor).toBe(most);
    expect(b.risk.failed.length).toBe(0);
    expect(handle('paths', { plan, january: false }).floor).toBe(most);
    const own = handle('simulate', { plan: withFloor(plan, most + 2000), january: false });
    expect(own.workedOut).toBe(false);
    expect(own.floor).toBe(most + 2000);
    expect(own.risk.failed.length).toBeGreaterThan(0);
    const fixed = handle('paths', { plan, january: false, rule: 'fixed', rate: 0.04 });
    expect(fixed.workedOut).toBe(false);
    expect(handle('simulate', { plan: { ...plan, floorOn: false }, january: false }).workedOut).toBe(false);
  });

  it('fixedCosts looks again with every return a point lower', () => {
    const f = handle('fixedCosts', { plan, january: false });
    expect(f.margin).toBe(0.01);
    expect(f.withMargin).toBe(planSafeFloor({ ...plan, haircut: 0.01 }, data).value ?? 0);
    expect(f.withMargin).toBeLessThan(planSafeFloor(plan, data).value!);
  });

  it('floor years and failed years agree with the risk summary', () => {
    const b = handle('simulate', { plan, january: false });
    const touched = b.starts.filter((s) => s.floorYears > 0).length;
    expect(touched).toBe(b.risk.floorTouches.filter((t) => t.years > 0).length);
    expect(b.starts.reduce((a, s) => a + s.shockYears, 0)).toBe(b.risk.shockYears);
  });

  it('replay returns one path with rows, partial near the end of the data', () => {
    const full = handle('replay', { plan, january: false, startYear: 1890 })!;
    expect(full.partial).toBe(false);
    expect(full.rows.length).toBe(full.horizon);
    const partial = handle('replay', { plan, january: false, startYear: data.lastYear - 5 })!;
    expect(partial.partial).toBe(true);
    expect(partial.rows.length).toBe(6);
    expect(handle('replay', { plan, january: false, startYear: 1700 })).toBeNull();
  });

  it('paths draws the same figures as the replay and the start-year summaries', () => {
    const d = handle('paths', { plan, january: false });
    const sim = handle('simulate', { plan, january: false });
    const full = d.lines.filter((l) => !l.partial);
    expect(full.map((l) => l.startYear)).toEqual(sim.starts.map((s) => s.startYear));
    full.forEach((l, i) => {
      expect(l.lowestSpend).toBe(sim.starts[i].lowestSpend);
      expect(l.floorYears).toBe(sim.starts[i].floorYears);
      expect(l.failed.length).toBe(sim.starts[i].failedYears);
      expect(l.spend.length).toBe(d.horizon);
    });
    const last = d.lines[d.lines.length - 1];
    expect(last.partial).toBe(true);
    expect(last.spend.length).toBe(MIN_PARTIAL_YEARS);
    const replay = handle('replay', { plan, january: false, startYear: 1890 })!;
    const line = d.lines.find((l) => l.startYear === 1890)!;
    expect(line.spend).toEqual(replay.rows.map((r) => Math.round(r.spendActual)));
    expect(line.balance).toEqual(replay.rows.map((r) => Math.round(r.balance)));
    for (const l of d.lines) l.spend.forEach((s, k) => expect(l.base[k]).toBeLessThanOrEqual(s));
    expect(JSON.stringify(d)).not.toMatch(/NaN|Infinity|null/);
  });

  it('compare returns summaries for every rule and the fixed rule percentiles', () => {
    const c = handle('compare', { plan, january: false, options: { rate: 0.035 } });
    expect(c.rate).toBe(0.035);
    expect(c.entries.map((e) => e.rule)).toEqual(['combined', 'fixed', 'vanguard', 'gk', 'vpw']);
    expect(c.fixedPercentiles?.spend.p50.length).toBeGreaterThan(0);
    expect(c.fixedPercentiles!.spend.p50[0]).toBeCloseTo(0.035 * plan.portfolio + 12 * 1800 * 0 * 0.8, 0);
  });

  it('compare adds first-year spending, the spread of yearly spending and ran-out start years', () => {
    const c = handle('compare', { plan, january: false, options: { rate: 0.04 } });
    const fixed = c.entries.find((e) => e.rule === 'fixed')!;
    expect(fixed.firstYear).toBeCloseTo(0.04 * plan.portfolio, 6);
    const combined = c.entries.find((e) => e.rule === 'combined')!;
    expect(combined.firstYear).toBeCloseTo(planSimulate(plan, data).fixed.rows[0].spendActual, 6);
    for (const e of c.entries) {
      const s = e.spread!;
      expect(s.lowest).toBeLessThanOrEqual(s.p10);
      expect(s.p10).toBeLessThanOrEqual(s.median);
      expect(s.median).toBeLessThanOrEqual(s.p90);
      expect(s.p90).toBeLessThanOrEqual(s.highest);
      expect(s.lowest).toBeCloseTo(e.summary.lowestYear.worst, 6);
      expect(Array.isArray(e.ranOutStartYears)).toBe(true);
    }
    expect(JSON.stringify(c)).not.toMatch(/NaN|Infinity/);
  });

  it('the strategy shown runs the same rule, on the same plan, as the comparison', () => {
    const cmp = handle('compare', { plan, january: false, options: { rate: 0.035 } });
    for (const rule of ['fixed', 'vanguard', 'gk', 'vpw'] as const) {
      const entry = cmp.entries.find((e) => e.rule === rule)!;
      const choice = { plan, january: false, rule, rate: 0.035 };
      const d = handle('paths', choice);
      const sim = handle('simulate', choice);
      expect([d.rule, sim.rule]).toEqual([rule, rule]);
      expect([d.floor, sim.floor]).toEqual([0, 0]);
      expect(d.lines.filter((l) => !l.partial).map((l) => l.spend)).toEqual(entry.spend);
      expect(sim.fixed.rows[0].spendActual).toBeCloseTo(entry.firstYear!, 6);
      const year = d.lines[0].startYear;
      expect(handle('replay', { ...choice, startYear: year })!.rows.map((r) => Math.round(r.spendActual))).toEqual(d.lines[0].spend);
    }
  });

  it('runs base and bonus when no strategy is named', () => {
    expect(handle('paths', { plan, january: false })).toEqual(handle('paths', { plan, january: false, rule: 'combined', rate: 0.07 }));
  });

  it('solvers answer', () => {
    const s = handle('safeFloor', { plan, january: false });
    expect(s.value === null || s.value > 0).toBe(true);
    const p = handle('portfolioForFloor', { plan, january: false, floor: 25_000 });
    expect(p.floor).toBe(25_000);
    expect(p.result.value === null || p.result.value > 0).toBe(true);
  });

  it('sanitises plans it is sent', () => {
    const broken = { ...plan, portfolio: 'a lot' } as unknown as typeof plan;
    const b = handle('simulate', { plan: broken, january: false });
    expect(b.windows).toBeGreaterThan(0);
  });

  it('rejects unknown kinds', () => {
    expect(() => handle('nope' as never, {} as never)).toThrow(/Unknown/);
  });
});

describe('engine client on the main thread', () => {
  it('resolves only the latest request in a slot', async () => {
    const client = createEngineClient({ forceMain: true });
    expect(client.mode).toBe('main');
    const first = client.request('replay', { plan, january: false, startYear: 1950 });
    const second = client.request('replay', { plan, january: false, startYear: 2000 });
    const other = client.request('replay', { plan, january: false, startYear: 1966 }, 'replay-b');
    expect(await first).toBeNull();
    const s = await second;
    expect(s?.startYear).toBe(2000);
    expect((await other)?.startYear).toBe(1966);
  });
});
