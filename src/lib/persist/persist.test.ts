import { describe, expect, it } from 'vitest';
import { defaultPlan } from '../../engine/plan';
import type { Plan } from '../../engine/plan';
import { exportPlans, importPlans } from './file';
import { decodeFragment, encodePlan, fragmentValue, linkPayload } from './link';
import { createPlanStore, KEYS, memoryStorage, sanitizeLogEntry, STORAGE_UNAVAILABLE_NOTE } from './storage';
import type { LogEntry, StorageLike } from './storage';
import { cleanRate, cleanStrategy } from './strategy';
import { madeUnderOlderRule, ruleChangeNotice } from './ruleChange';
import { RULE_VERSION } from '../../engine/VERSION';

const YEAR = 2027;
const base = (): Plan => defaultPlan(YEAR);

function entry(year: number, extra: Partial<LogEntry> = {}): LogEntry {
  return {
    year,
    recordedAt: `${year}-01-05T10:00:00.000Z`,
    portfolio: 1_000_000,
    base: 30_000,
    bonus: 16_000,
    spend: 46_000,
    status: 'normal',
    lastYearReturn: 0.08,
    inflation: 0.03,
    ...extra,
  };
}

function clock() {
  let t = Date.parse('2027-01-02T00:00:00Z');
  return () => new Date((t += 1000));
}

describe('plan store', () => {
  it('saves, lists, gets, renames, duplicates and deletes', () => {
    const store = createPlanStore({ currentYear: YEAR, storage: memoryStorage(), now: clock() });
    expect(store.persistent).toBe(true);
    expect(store.list()).toEqual([]);
    const a = store.save({ name: 'Base case', plan: { ...base(), portfolio: 1_500_000 } });
    expect(a.id).toBeTruthy();
    expect(store.get(a.id)?.plan.portfolio).toBe(1_500_000);
    const b = store.duplicate(a.id);
    expect(b?.name).toBe('Base case (copy)');
    expect(store.list().map((x) => x.name)).toEqual(['Base case (copy)', 'Base case']);
    store.rename(a.id, '  Sell the   rental ');
    expect(store.get(a.id)?.name).toBe('Sell the rental');
    expect(store.remove(a.id)).toBe(true);
    expect(store.remove(a.id)).toBe(false);
    expect(store.list().length).toBe(1);
  });

  it('updates an existing plan in place and keeps its log', () => {
    const store = createPlanStore({ currentYear: YEAR, storage: memoryStorage(), now: clock() });
    const a = store.save({ name: 'A', plan: base() });
    store.appendLog(a.id, entry(2026));
    const b = store.save({ id: a.id, name: 'A', plan: { ...base(), portfolio: 2_000_000 } });
    expect(b.id).toBe(a.id);
    expect(b.log.length).toBe(1);
    expect(store.all().length).toBe(1);
  });

  it('appends, replaces and deletes log entries, one per year, in year order', () => {
    const store = createPlanStore({ currentYear: YEAR, storage: memoryStorage(), now: clock() });
    const a = store.save({ name: 'A', plan: base() });
    store.appendLog(a.id, entry(2027));
    store.appendLog(a.id, entry(2026));
    store.appendLog(a.id, entry(2027, { portfolio: 900_000, recordedAt: '2027-01-06T00:00:00.000Z' }));
    let r = store.get(a.id)!;
    expect(r.log.map((e) => e.year)).toEqual([2026, 2027]);
    expect(r.log[1].portfolio).toBe(900_000);
    store.replaceLog(a.id, 2026, entry(2026, { note: 'fixed typo' }));
    r = store.get(a.id)!;
    expect(r.log[0].note).toBe('fixed typo');
    store.deleteLog(a.id, 2026);
    expect(store.get(a.id)!.log.map((e) => e.year)).toEqual([2027]);
    expect(store.appendLog(a.id, { ...entry(2028), portfolio: NaN })).toBeNull();
  });

  it('remembers the last-open plan and a working copy', () => {
    const mem = memoryStorage();
    const store = createPlanStore({ currentYear: YEAR, storage: mem });
    store.setLastOpen('abc');
    expect(store.lastOpenId()).toBe('abc');
    store.saveWorking({ plan: { ...base(), portfolio: 777_000 }, savedId: null, name: 'Your plan', source: 'working', mode: 'january' });
    const again = createPlanStore({ currentYear: YEAR, storage: mem });
    const w = again.loadWorking()!;
    expect(w.plan.portfolio).toBe(777_000);
    expect(w.mode).toBe('january');
    again.clearWorking();
    expect(again.loadWorking()).toBeNull();
  });

  it('keeps the strategy on screen in the working copy, and drops rubbish', () => {
    const mem = memoryStorage();
    const store = createPlanStore({ currentYear: YEAR, storage: mem });
    const copy = { plan: base(), savedId: null, name: 'Your plan', source: 'working' as const, mode: 'explore' as const };
    store.saveWorking({ ...copy, strategy: 'vanguard', rate: 0.045 });
    expect(store.loadWorking()).toMatchObject({ strategy: 'vanguard', rate: 0.045 });
    store.saveWorking({ ...copy, strategy: 'nonsense' as never, rate: 7 });
    const back = store.loadWorking()!;
    expect(back.strategy ?? 'combined').toBe('combined');
    expect(back.rate ?? 0.04).toBeLessThanOrEqual(0.1);
  });

  it('never breaks on corrupted storage', () => {
    const mem = memoryStorage();
    mem.setItem(KEYS.plans, '{not json');
    mem.setItem(KEYS.working, '[1,2,3]');
    const store = createPlanStore({ currentYear: YEAR, storage: mem });
    expect(store.list()).toEqual([]);
    expect(store.problems.length).toBe(1);
    expect(mem.getItem(KEYS.unreadable)).toBe('{not json');
    expect(store.loadWorking()).toBeNull();
    const a = store.save({ name: 'Fresh', plan: base() });
    expect(store.get(a.id)?.name).toBe('Fresh');
    expect(mem.getItem(KEYS.unreadable)).toBe('{not json');
  });

  it('repairs bad records and drops unreadable ones', () => {
    const mem = memoryStorage();
    mem.setItem(
      KEYS.plans,
      JSON.stringify([
        null,
        42,
        { id: 'x', name: 'Odd', plan: { portfolio: 'lots', person1: { age: 300 } }, log: [entry(2026), { year: 'soon' }] },
        { id: 'x', name: '', plan: 'nope', log: 'nope' },
      ]),
    );
    const store = createPlanStore({ currentYear: YEAR, storage: mem });
    const all = store.all();
    expect(all.length).toBe(2);
    expect(all[0].plan.portfolio).toBe(1_000_000);
    expect(all[0].plan.person1.age).toBe(110);
    expect(all[0].log.length).toBe(1);
    expect(all[1].id).not.toBe('x');
    expect(all[1].name).toBe('Untitled plan');
    expect(store.problems.join(' ')).toMatch(/2 saved plans were unreadable/);
  });

  it('degrades to memory with a note when storage is unavailable', () => {
    const store = createPlanStore({ currentYear: YEAR, storage: null });
    expect(store.persistent).toBe(false);
    expect(store.note).toBe(STORAGE_UNAVAILABLE_NOTE);
    const a = store.save({ name: 'Temp', plan: base() });
    expect(store.get(a.id)?.name).toBe('Temp');
  });

  it('moves to memory when a write fails (quota)', () => {
    const mem = memoryStorage();
    let full = false;
    const flaky: StorageLike = {
      getItem: (k) => mem.getItem(k),
      removeItem: (k) => mem.removeItem(k),
      setItem: (k, v) => {
        if (full) throw new Error('QuotaExceededError');
        mem.setItem(k, v);
      },
    };
    const store = createPlanStore({ currentYear: YEAR, storage: flaky });
    const a = store.save({ name: 'One', plan: base() });
    full = true;
    store.save({ name: 'Two', plan: base() });
    expect(store.persistent).toBe(false);
    expect(store.note).toMatch(/full/);
    expect(store.list().map((x) => x.name).sort()).toEqual(['One', 'Two']);
    expect(store.get(a.id)).not.toBeNull();
  });

  it('survives a storage that throws on every call', () => {
    const hostile: StorageLike = {
      getItem: () => {
        throw new Error('SecurityError');
      },
      setItem: () => {
        throw new Error('SecurityError');
      },
      removeItem: () => {
        throw new Error('SecurityError');
      },
    };
    const store = createPlanStore({ currentYear: YEAR, storage: hostile });
    expect(store.list()).toEqual([]);
    expect(store.loadWorking()).toBeNull();
    const a = store.save({ name: 'Still works', plan: base() });
    expect(store.get(a.id)?.name).toBe('Still works');
    expect(store.persistent).toBe(false);
  });

  it('keeps earnings records only as strings and gives imported clashes new ids', () => {
    const store = createPlanStore({ currentYear: YEAR, storage: memoryStorage() });
    const a = store.save({ name: 'A', plan: base(), earnings: { person1: '2020 50000' } });
    expect(store.get(a.id)?.earnings).toEqual({ person1: '2020 50000' });
    const added = store.importRecords([store.get(a.id)!]);
    expect(added[0].id).not.toBe(a.id);
    expect(store.all().length).toBe(2);
  });
});

describe('shareable link', () => {
  it('round-trips the default plan', () => {
    const p = base();
    const hash = encodePlan(p);
    expect(hash.startsWith('#p=')).toBe(true);
    const back = decodeFragment(hash, YEAR)!;
    expect(back.plan).toEqual(p);
    expect(back.warnings).toEqual([]);
    expect(back.name).toBeNull();
  });

  it('round-trips an edited plan with a name', () => {
    const p: Plan = {
      ...base(),
      portfolio: 2_345_678,
      person1: { age: 52, planToAge: 95 },
      person2: { age: 49, planToAge: 100 },
      returnOverride: 0.035,
      floorFollowsPortfolio: false,
      floor: 41_000,
      shock: { ...base().shock, on: false },
      socialSecurity: {
        person1: { mode: 'known', monthlyBenefitAtClaim: 2400, claimAge: 70, countedShare: 0.75, savingsRate: 0.4 },
        person2: { mode: 'known', monthlyBenefitAtClaim: 1500, claimAge: 62, countedShare: 0.8, savingsRate: 0.25 },
      },
      otherIncome: [{ label: 'Rent from the flat — £', amount: 12_000, person: 1, startAge: 52, endAge: 70, countedShare: 1, risesWithInflation: false }],
      assumedInflation: 0.03,
      oneOffs: [{ label: 'New roof', amount: -25_000, year: 2030 }],
      taxRate: 0.15,
    };
    const back = decodeFragment(encodePlan(p, 'Sell the rental'), YEAR)!;
    expect(back.plan).toEqual(p);
    expect(back.name).toBe('Sell the rental');
  });

  it('holds only changed fields plus the dated market values', () => {
    const p = { ...base(), portfolio: 500_000 };
    const payload = linkPayload(p);
    expect(Object.keys(payload.d).sort()).toEqual(['bondReturn', 'capeEx', 'capeUS', 'portfolio']);
    expect(encodePlan(p).length).toBeLessThan(200);
  });

  it('carries the strategy and its starting rate, and reads older links as base and bonus', () => {
    const p = defaultPlan(2027);
    expect(linkPayload(p, undefined, { rule: 'combined', rate: 0.05 })).toEqual(linkPayload(p));
    expect(decodeFragment(encodePlan(p), 2027)).toMatchObject({ strategy: 'combined', rate: null });
    expect(decodeFragment(encodePlan(p, undefined, { rule: 'gk', rate: 0.05 }), 2027)).toMatchObject({ strategy: 'gk', rate: 0.05 });
    expect(linkPayload(p, undefined, { rule: 'vpw', rate: 0.05 }).w).toBeUndefined();
    expect(cleanStrategy('constructor')).toBeNull();
    expect([cleanRate(9), cleanRate('0.04'), cleanRate(NaN)]).toEqual([0.1, null, null]);
  });

  it('never carries earnings or a log', () => {
    const record = { ...base(), earnings: { person1: 'SECRET 123456' }, log: [entry(2026)] };
    // @ts-expect-error: the type forbids passing an object with earnings or a log
    const hash = encodePlan(record);
    const text = atob(hash.slice(3).replace(/-/g, '+').replace(/_/g, '/') + '==='.slice((hash.length - 3 + 3) % 4));
    expect(text).not.toMatch(/SECRET|earnings|log/);
  });

  it('tolerates rubbish', () => {
    for (const h of ['', '#', '#p=', '#p=%%%', '#p=!!!', '#q=abc', '#p=' + btoa('not json'), '#p=' + btoa('[1,2]'), '#p=' + 'A'.repeat(30_000)]) {
      expect(decodeFragment(h, YEAR)).toBeNull();
    }
    expect(decodeFragment(undefined, YEAR)).toBeNull();
  });

  it('sanitises what it reads', () => {
    const json = `{"v":1,"y":${YEAR},"d":{"portfolio":-5,"person1":{"age":"x"},"tilt":9,"__proto__":{"polluted":true}}}`;
    const hash = '#p=' + btoa(json).replace(/=+$/, '');
    const back = decodeFragment(hash, YEAR)!;
    expect(back.plan.portfolio).toBe(0);
    expect(back.plan.person1.age).toBe(40);
    expect(back.plan.tilt).toBe(1.25);
    expect(back.warnings.length).toBeGreaterThanOrEqual(3);
    expect(({} as Record<string, unknown>).polluted).toBeUndefined();
  });

  it('notes a link made in another year and finds p among other parts', () => {
    const old = defaultPlan(2026);
    const hash = encodePlan(old);
    const back = decodeFragment('#x=1&' + hash.slice(1), YEAR)!;
    expect(back.plan.currentYear).toBe(YEAR);
    expect(back.warnings.some((w) => /made in 2026/.test(w.message))).toBe(true);
    expect(fragmentValue('#a=1&p=xyz')).toBe('xyz');
  });
});

describe('plans file', () => {
  const store = () => createPlanStore({ currentYear: YEAR, storage: memoryStorage(), now: clock() });

  it('exports and imports, leaving earnings out unless asked', () => {
    const s = store();
    const a = s.save({ name: 'Base case', plan: base(), earnings: { person1: '2020 50000' }, log: [entry(2026)] });
    const plain = exportPlans([a], { now: new Date('2027-01-03T00:00:00Z') });
    expect(plain.filename).toBe('vista-base-case-2027-01-03.json');
    expect(plain.text).not.toMatch(/50000/);
    const withE = exportPlans([a], { includeEarnings: true });
    expect(withE.text).toMatch(/2020 50000/);
    const back = importPlans(withE.text, YEAR);
    expect(back.error).toBeNull();
    expect(back.records.length).toBe(1);
    expect(back.records[0].plan).toEqual(a.plan);
    expect(back.records[0].log.length).toBe(1);
    expect(back.earningsIncluded).toBe(true);
    expect(back.summary).toBe('Read 1 plan.');
  });

  it('reports repairs and refuses rubbish', () => {
    expect(importPlans('', YEAR).error).toBeTruthy();
    expect(importPlans('hello', YEAR).error).toMatch(/not valid JSON/);
    expect(importPlans('{"a":1}', YEAR).error).toBeTruthy();
    const r = importPlans(JSON.stringify({ plans: [{ name: 'Odd', plan: { portfolio: 'x' } }, 'junk'] }), YEAR);
    expect(r.records.length).toBe(1);
    expect(r.dropped).toBe(1);
    expect(r.repaired[0].messages.some((m) => m.includes('plan.portfolio'))).toBe(true);
    expect(r.summary).toMatch(/needed repairs/);
  });

  it('accepts a bare plan object', () => {
    const r = importPlans(JSON.stringify({ ...base(), portfolio: 321_000 }), YEAR);
    expect(r.records[0].plan.portfolio).toBe(321_000);
    expect(r.records[0].name).toBe('Imported plan');
  });
});

describe('log entry: what was spent the year before', () => {
  const base = { year: 2027, recordedAt: '2027-01-05T00:00:00.000Z', portfolio: 1e6, base: 30000, bonus: 16000, spend: 46000, status: 'normal' };
  it('keeps a usable amount and drops anything else', () => {
    expect(sanitizeLogEntry({ ...base, lastYearSpent: 44000 })?.lastYearSpent).toBe(44000);
    expect(sanitizeLogEntry({ ...base, lastYearSpent: -5 })?.lastYearSpent).toBeUndefined();
    expect(sanitizeLogEntry({ ...base, lastYearSpent: 'lots' })?.lastYearSpent).toBeUndefined();
    expect(sanitizeLogEntry(base)).not.toHaveProperty('lastYearSpent');
  });
});

describe('plans made under an older rule (rule 1.1.0 added the limit on cuts)', () => {
  const b64 = (o: unknown) => btoa(JSON.stringify(o)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');

  it('links carry the rule version, and a link without one reads as 1.0.0 with the limit on', () => {
    expect(linkPayload(base()).r).toBe(RULE_VERSION);
    const now = decodeFragment(encodePlan(base()), YEAR)!;
    expect(now.ruleVersion).toBe(RULE_VERSION);
    expect(ruleChangeNotice(now.ruleVersion)).toBeNull();
    // A link in the 1.0.0 format: no `r`, no cutLimit field.
    const old = decodeFragment(`#p=${b64({ v: 1, y: YEAR, d: { portfolio: 1_200_000, capeUS: 38.33, capeEx: 19.12, bondReturn: 0.025 } })}`, YEAR)!;
    expect(old.ruleVersion).toBe('1.0.0');
    expect(old.plan.cutLimit).toEqual({ on: true, maxCut: 0.25 });
    expect(old.plan.portfolio).toBe(1_200_000);
    expect(ruleChangeNotice(old.ruleVersion, 'link')).toMatch(/made under rule 1\.0\.0.*limit on cuts.*25%.*fixed costs/);
    expect(ruleChangeNotice('1.1.0')).toMatch(/made under rule 1\.1\.0.*fixed costs/);
    expect(ruleChangeNotice('1.1.0')).not.toMatch(/limit on cuts/);
    expect(ruleChangeNotice('1.2.0')).toMatch(/made under rule 1\.2\.0.*not arrived yet/);
    expect(ruleChangeNotice('1.2.0')).not.toMatch(/fixed costs/);
  });

  it('a link stays compact: the limit at its default adds nothing but the version', () => {
    const d = linkPayload(base()).d;
    expect(d).not.toHaveProperty('cutLimit');
    const off = linkPayload({ ...base(), cutLimit: { on: false, maxCut: 0.25 } }).d;
    expect(off.cutLimit).toEqual({ on: false });
    expect(decodeFragment(encodePlan({ ...base(), cutLimit: { on: false, maxCut: 0.25 } }), YEAR)!.plan.cutLimit.on).toBe(false);
  });

  it('compares versions', () => {
    expect(madeUnderOlderRule('1.0.0', '1.1.0')).toBe(true);
    expect(madeUnderOlderRule(undefined, '1.1.0')).toBe(true);
    expect(madeUnderOlderRule('1.1.0', '1.1.0')).toBe(false);
    expect(madeUnderOlderRule('1.2.0', '1.1.0')).toBe(false);
    expect(madeUnderOlderRule('1.10.0', '1.9.0')).toBe(false);
  });

  it('saved records and the working copy keep the version; marking changes only the version', () => {
    const storage = memoryStorage();
    const store = createPlanStore({ currentYear: YEAR, storage, now: clock() });
    const rec = store.save({ name: 'Old', plan: base() });
    expect(rec.ruleVersion).toBe(RULE_VERSION);
    // Rewrite it as a 1.0.0 record: no cutLimit in the plan, ruleVersion 1.0.0.
    const raw = JSON.parse(storage.getItem(KEYS.plans)!);
    const list = Array.isArray(raw) ? raw : raw.plans;
    delete list[0].plan.cutLimit;
    list[0].ruleVersion = '1.0.0';
    storage.setItem(KEYS.plans, JSON.stringify(raw));
    const old = store.get(rec.id)!;
    expect(old.ruleVersion).toBe('1.0.0');
    expect(old.plan.cutLimit).toEqual({ on: true, maxCut: 0.25 });
    const marked = store.markRuleVersion(rec.id)!;
    expect(marked.ruleVersion).toBe(RULE_VERSION);
    expect(marked.updatedAt).toBe(old.updatedAt);
    // Working copies written before 1.1.0 have no version.
    storage.setItem(KEYS.working, JSON.stringify({ plan: base(), savedId: null, name: 'x', source: 'working', mode: 'explore' }));
    expect(store.loadWorking()!.ruleVersion).toBe('1.0.0');
    store.saveWorking({ plan: base(), savedId: null, name: 'x', source: 'working', mode: 'explore' });
    expect(store.loadWorking()!.ruleVersion).toBe(RULE_VERSION);
  });
});
