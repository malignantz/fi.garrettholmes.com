// Saved plans in the browser's local storage. No account, nothing sent anywhere.
//
// Everything read back goes through sanitizePlan, and a corrupted or hand-edited store never
// throws: unreadable data is set aside under a backup key and the page carries on. When the
// browser refuses storage (private mode, blocked site data, a full quota) the store keeps working
// in memory and `note` says so, for the page to show.
import { RULE_VERSION } from '../../engine/VERSION';
import { sanitizePlan } from '../../engine/plan';
import { rollJanuaryToYear } from './rollover';
import { UNVERSIONED_RULE } from './ruleChange';
import { cleanRate, cleanStrategy } from './strategy';
import type { Plan, PlanWarning } from '../../engine/plan';
import type { RuleName, YearStatus } from '../../engine/types';
import { STORAGE_PREFIX } from '../site';

/** One January check-in, as recorded in a saved plan's yearly log. */
export interface LogEntry {
  /** Calendar year of the check-in. */
  year: number;
  /** When it was recorded (ISO timestamp). */
  recordedAt: string;
  /** Portfolio balance entered, that year's dollars. */
  portfolio: number;
  /** The year's base, bonus and planned spending, that year's dollars. */
  base: number;
  bonus: number;
  spend: number;
  /** Shock status that year. */
  status: YearStatus;
  /** Last calendar year's statement return (decimal), if entered. */
  lastYearReturn: number | null;
  /** Last calendar year's inflation (decimal), if entered. */
  inflation: number | null;
  /** What was actually spent the year before (that year's dollars), if entered. Optional; added 2026-12-31. */
  lastYearSpent?: number;
  /** Free text. */
  note?: string;
}

/** The pasted Social Security earnings records, kept on this device only and never in a link. */
export interface EarningsRecords {
  person1?: string;
  person2?: string;
}

export interface SavedPlan {
  id: string;
  name: string;
  plan: Plan;
  log: LogEntry[];
  earnings?: EarningsRecords;
  /** ISO timestamps. */
  createdAt: string;
  updatedAt: string;
  /** RULE_VERSION when last saved. */
  ruleVersion: string;
}

export type Mode = 'explore' | 'january';

/** The autosaved state of the page, so a reload loses nothing. */
export interface WorkingCopy {
  plan: Plan;
  /** Saved plan it was opened from, if any. */
  savedId: string | null;
  /** Name shown for it. */
  name: string;
  /** How it came to be open. */
  source: PlanSource;
  mode: Mode;
  /** The strategy shown and its starting rate; absent in copies written before there was a choice. */
  strategy?: RuleName;
  rate?: number;
  /** Earnings records typed for an unsaved plan. */
  earnings?: EarningsRecords;
  /** RULE_VERSION when last written; copies written before 1.1.0 have none (read as 1.0.0). */
  ruleVersion?: string;
  updatedAt: string;
}

export type PlanSource = 'defaults' | 'saved' | 'link' | 'file' | 'working';

/** The subset of the Web Storage API the store uses. */
export interface StorageLike {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem(key: string): void;
}

export const KEYS = Object.freeze({
  plans: `${STORAGE_PREFIX}plans`,
  last: `${STORAGE_PREFIX}last`,
  working: `${STORAGE_PREFIX}working`,
  unreadable: `${STORAGE_PREFIX}plans.unreadable`,
});

export const NAME_MAX = 80;
export const NOTE_MAX = 500;
export const EARNINGS_MAX = 20_000;
const LOG_MAX = 200;

export const STORAGE_UNAVAILABLE_NOTE =
  'This browser is not letting the page store anything, so saved plans last only until this tab is closed. Export them to a file to keep them.';
const STORAGE_FULL_NOTE =
  'This browser’s storage for the page is full, so changes now last only until this tab is closed. Export your plans to a file to keep them.';

/** An in-memory stand-in for localStorage. */
export function memoryStorage(): StorageLike {
  const m = new Map<string, string>();
  return {
    getItem: (k) => (m.has(k) ? (m.get(k) as string) : null),
    setItem: (k, v) => void m.set(k, String(v)),
    removeItem: (k) => void m.delete(k),
  };
}

/** The browser's localStorage if it works (a write and read-back succeed), else null. */
export function browserStorage(): StorageLike | null {
  try {
    const ls = globalThis.localStorage;
    if (!ls) return null;
    const probe = `${STORAGE_PREFIX}probe`;
    ls.setItem(probe, '1');
    const ok = ls.getItem(probe) === '1';
    ls.removeItem(probe);
    return ok ? ls : null;
  } catch {
    return null;
  }
}

type Obj = Record<string, unknown>;
const isObj = (x: unknown): x is Obj => typeof x === 'object' && x !== null && !Array.isArray(x);
const finite = (x: unknown): x is number => typeof x === 'number' && Number.isFinite(x);

function newId(): string {
  try {
    if (typeof globalThis.crypto?.randomUUID === 'function') return globalThis.crypto.randomUUID();
  } catch {
    // fall through
  }
  return 'p-' + Date.now().toString(36) + '-' + Math.random().toString(36).slice(2, 10);
}

function cleanName(raw: unknown, fallback: string): string {
  if (typeof raw !== 'string') return fallback;
  const s = raw.replace(/\s+/g, ' ').trim().slice(0, NAME_MAX);
  return s === '' ? fallback : s;
}

function cleanTime(raw: unknown, fallback: string): string {
  return typeof raw === 'string' && !Number.isNaN(Date.parse(raw)) ? raw : fallback;
}

const STATUSES: readonly YearStatus[] = ['normal', 'shock', 'recovery'];

/** Repairs one log entry; null when it is unusable. */
export function sanitizeLogEntry(raw: unknown): LogEntry | null {
  if (!isObj(raw)) return null;
  const year = raw.year;
  if (!finite(year) || !Number.isInteger(year) || year < 1900 || year > 2300) return null;
  const nums = ['portfolio', 'base', 'bonus', 'spend'] as const;
  for (const k of nums) if (!finite(raw[k])) return null;
  const optional = (x: unknown): number | null => (finite(x) ? x : null);
  const entry: LogEntry = {
    year,
    recordedAt: cleanTime(raw.recordedAt, new Date(0).toISOString()),
    portfolio: raw.portfolio as number,
    base: raw.base as number,
    bonus: raw.bonus as number,
    spend: raw.spend as number,
    status: STATUSES.includes(raw.status as YearStatus) ? (raw.status as YearStatus) : 'normal',
    lastYearReturn: optional(raw.lastYearReturn),
    inflation: optional(raw.inflation),
  };
  if (finite(raw.lastYearSpent) && raw.lastYearSpent >= 0) entry.lastYearSpent = raw.lastYearSpent;
  if (typeof raw.note === 'string' && raw.note.trim() !== '') entry.note = raw.note.slice(0, NOTE_MAX);
  return entry;
}

function sanitizeEarnings(raw: unknown): EarningsRecords | undefined {
  if (!isObj(raw)) return undefined;
  const out: EarningsRecords = {};
  for (const k of ['person1', 'person2'] as const) {
    const v = raw[k];
    if (typeof v === 'string' && v.trim() !== '') out[k] = v.slice(0, EARNINGS_MAX);
  }
  return out.person1 || out.person2 ? out : undefined;
}

function sortLog(log: LogEntry[]): LogEntry[] {
  // One entry per year; the later recording wins.
  const byYear = new Map<number, LogEntry>();
  for (const e of log) {
    const prev = byYear.get(e.year);
    if (!prev || e.recordedAt >= prev.recordedAt) byYear.set(e.year, e);
  }
  return [...byYear.values()].sort((a, b) => a.year - b.year).slice(-LOG_MAX);
}

export interface RecordRepair {
  record: SavedPlan | null;
  /** Plan warnings plus record-level repairs. */
  warnings: PlanWarning[];
}

/** Repairs a saved-plan record read from storage or a file. Never throws. */
export function sanitizeRecord(raw: unknown, currentYear: number, now = new Date()): RecordRepair {
  const warnings: PlanWarning[] = [];
  if (!isObj(raw)) return { record: null, warnings: [{ field: '', message: 'not a saved plan; dropped', level: 'repaired' }] };
  const nowIso = now.toISOString();
  const { plan, warnings: pw } = sanitizePlan(rollJanuaryToYear(raw.plan, currentYear), currentYear);
  warnings.push(...pw.map((w) => ({ ...w, field: w.field ? `plan.${w.field}` : 'plan' })));
  let id = raw.id;
  if (typeof id !== 'string' || id.trim() === '' || id.length > 100) {
    warnings.push({ field: 'id', message: 'missing; a new one was made', level: 'repaired' });
    id = newId();
  }
  const name = cleanName(raw.name, 'Untitled plan');
  if (name !== raw.name) warnings.push({ field: 'name', message: 'missing or too long; tidied', level: 'repaired' });
  const log: LogEntry[] = [];
  if (raw.log !== undefined) {
    if (!Array.isArray(raw.log)) warnings.push({ field: 'log', message: 'not a list; cleared', level: 'repaired' });
    else
      raw.log.forEach((e, i) => {
        const entry = sanitizeLogEntry(e);
        if (entry) log.push(entry);
        else warnings.push({ field: `log[${i}]`, message: 'unreadable check-in; dropped', level: 'repaired' });
      });
  }
  const record: SavedPlan = {
    id: id as string,
    name,
    plan,
    log: sortLog(log),
    createdAt: cleanTime(raw.createdAt, nowIso),
    updatedAt: cleanTime(raw.updatedAt, nowIso),
    // A record that does not say predates 1.1.0 (every record saved since 1.0.0 carries the field).
    ruleVersion: typeof raw.ruleVersion === 'string' ? raw.ruleVersion.slice(0, 20) : UNVERSIONED_RULE,
  };
  const earnings = sanitizeEarnings(raw.earnings);
  if (earnings) record.earnings = earnings;
  return { record, warnings };
}

export interface PlanSummary {
  id: string;
  name: string;
  updatedAt: string;
  /** Number of January check-ins logged. */
  checkIns: number;
}

export interface PlanStoreOptions {
  /** The real current year, for sanitizePlan. */
  currentYear: number;
  /** Storage to use; default the browser's, else memory. Pass null to force memory. */
  storage?: StorageLike | null;
  /** Clock, for tests. */
  now?: () => Date;
}

export interface PlanStore {
  /** False when running in memory only. */
  readonly persistent: boolean;
  /** A sentence for the page when storage is not working; null when it is. */
  readonly note: string | null;
  /** Problems met while reading storage (shown once, if at all). */
  readonly problems: string[];
  list(): PlanSummary[];
  get(id: string): SavedPlan | null;
  all(): SavedPlan[];
  /** Saves a new plan (no id) or replaces the one with this id. Returns the stored record. */
  save(input: { id?: string | null; name: string; plan: Plan; log?: LogEntry[]; earnings?: EarningsRecords }): SavedPlan;
  duplicate(id: string, name?: string): SavedPlan | null;
  rename(id: string, name: string): SavedPlan | null;
  remove(id: string): boolean;
  /** Adds a check-in, replacing any entry for the same year. */
  appendLog(id: string, entry: LogEntry): SavedPlan | null;
  replaceLog(id: string, year: number, entry: LogEntry): SavedPlan | null;
  deleteLog(id: string, year: number): SavedPlan | null;
  /** Marks a saved plan as read under this RULE_VERSION (after the page has said what changed); inputs and updatedAt unchanged. */
  markRuleVersion(id: string): SavedPlan | null;
  /** Adds records from a file; ids that clash with existing plans get new ones. */
  importRecords(records: SavedPlan[]): SavedPlan[];
  lastOpenId(): string | null;
  setLastOpen(id: string | null): void;
  loadWorking(): WorkingCopy | null;
  saveWorking(w: Omit<WorkingCopy, 'updatedAt'>): void;
  clearWorking(): void;
}

/** A store of saved plans. Construct one per page; it reads storage lazily on each call. */
export function createPlanStore(opts: PlanStoreOptions): PlanStore {
  const now = opts.now ?? (() => new Date());
  let backend: StorageLike;
  let persistent: boolean;
  let note: string | null = null;
  const problems: string[] = [];
  const problem = (m: string) => {
    if (!problems.includes(m)) problems.push(m);
  };
  if (opts.storage === null) {
    backend = memoryStorage();
    persistent = false;
    note = STORAGE_UNAVAILABLE_NOTE;
  } else if (opts.storage) {
    backend = opts.storage;
    persistent = true;
  } else {
    const b = browserStorage();
    persistent = b !== null;
    backend = b ?? memoryStorage();
    if (!b) note = STORAGE_UNAVAILABLE_NOTE;
  }

  function read(key: string): string | null {
    try {
      return backend.getItem(key);
    } catch {
      return null;
    }
  }

  function write(key: string, value: string): void {
    try {
      backend.setItem(key, value);
    } catch {
      // Quota or a revoked permission: move everything to memory and carry on.
      const mem = memoryStorage();
      for (const k of Object.values(KEYS)) {
        const v = k === key ? value : read(k);
        if (v !== null) mem.setItem(k, v);
      }
      mem.setItem(key, value);
      backend = mem;
      persistent = false;
      note = STORAGE_FULL_NOTE;
    }
  }

  function remove(key: string): void {
    try {
      backend.removeItem(key);
    } catch {
      // nothing to do
    }
  }

  function readAll(): SavedPlan[] {
    const raw = read(KEYS.plans);
    if (raw === null) return [];
    let parsed: unknown;
    try {
      parsed = JSON.parse(raw);
    } catch {
      parsed = undefined;
    }
    if (!Array.isArray(parsed)) {
      // Keep the unreadable text once, so nothing the reader made is destroyed by a later save.
      if (read(KEYS.unreadable) === null) write(KEYS.unreadable, raw);
      remove(KEYS.plans);
      problem('Saved plans in this browser could not be read. A copy was set aside and the page started fresh.');
      return [];
    }
    const out: SavedPlan[] = [];
    const seen = new Set<string>();
    let dropped = 0;
    for (const item of parsed) {
      const { record } = sanitizeRecord(item, opts.currentYear, now());
      if (!record) {
        dropped++;
        continue;
      }
      if (seen.has(record.id)) record.id = newId();
      seen.add(record.id);
      out.push(record);
    }
    if (dropped > 0) problem(`${dropped} saved ${dropped === 1 ? 'plan was' : 'plans were'} unreadable and left out.`);
    return out;
  }

  function writeAll(records: SavedPlan[]): void {
    write(KEYS.plans, JSON.stringify(records));
  }

  function update(id: string, fn: (r: SavedPlan) => SavedPlan): SavedPlan | null {
    const all = readAll();
    const i = all.findIndex((r) => r.id === id);
    if (i < 0) return null;
    const next = { ...fn(all[i]), updatedAt: now().toISOString() };
    all[i] = next;
    writeAll(all);
    return next;
  }

  function uniqueName(base: string, all: SavedPlan[]): string {
    const names = new Set(all.map((r) => r.name));
    if (!names.has(base)) return base;
    for (let n = 2; n < 1000; n++) {
      const candidate = `${base} (${n})`.slice(0, NAME_MAX);
      if (!names.has(candidate)) return candidate;
    }
    return base;
  }

  const store: PlanStore = {
    get persistent() {
      return persistent;
    },
    get note() {
      return note;
    },
    problems,
    list() {
      return readAll()
        .map((r) => ({ id: r.id, name: r.name, updatedAt: r.updatedAt, checkIns: r.log.length }))
        .sort((a, b) => (a.updatedAt < b.updatedAt ? 1 : a.updatedAt > b.updatedAt ? -1 : 0));
    },
    get(id) {
      return readAll().find((r) => r.id === id) ?? null;
    },
    all() {
      return readAll();
    },
    save(input) {
      const all = readAll();
      const t = now().toISOString();
      const { plan } = sanitizePlan(JSON.parse(JSON.stringify(input.plan)), opts.currentYear);
      const i = input.id ? all.findIndex((r) => r.id === input.id) : -1;
      const earnings = sanitizeEarnings(input.earnings);
      if (i >= 0) {
        const prev = all[i];
        const next: SavedPlan = {
          ...prev,
          name: cleanName(input.name, prev.name),
          plan,
          log: input.log ? sortLog(input.log.map(sanitizeLogEntry).filter((e): e is LogEntry => e !== null)) : prev.log,
          updatedAt: t,
          ruleVersion: RULE_VERSION,
        };
        if (input.earnings !== undefined) {
          if (earnings) next.earnings = earnings;
          else delete next.earnings;
        }
        all[i] = next;
        writeAll(all);
        return next;
      }
      const record: SavedPlan = {
        id: input.id && !all.some((r) => r.id === input.id) ? input.id : newId(),
        name: cleanName(input.name, uniqueName('Untitled plan', all)),
        plan,
        log: sortLog((input.log ?? []).map(sanitizeLogEntry).filter((e): e is LogEntry => e !== null)),
        createdAt: t,
        updatedAt: t,
        ruleVersion: RULE_VERSION,
      };
      if (earnings) record.earnings = earnings;
      all.push(record);
      writeAll(all);
      return record;
    },
    duplicate(id, name) {
      const all = readAll();
      const src = all.find((r) => r.id === id);
      if (!src) return null;
      const t = now().toISOString();
      const copy: SavedPlan = {
        ...JSON.parse(JSON.stringify(src)),
        id: newId(),
        name: cleanName(name, uniqueName(`${src.name} (copy)`.slice(0, NAME_MAX), all)),
        createdAt: t,
        updatedAt: t,
      };
      all.push(copy);
      writeAll(all);
      return copy;
    },
    rename(id, name) {
      return update(id, (r) => ({ ...r, name: cleanName(name, r.name) }));
    },
    remove(id) {
      const all = readAll();
      const next = all.filter((r) => r.id !== id);
      if (next.length === all.length) return false;
      writeAll(next);
      if (store.lastOpenId() === id) store.setLastOpen(null);
      return true;
    },
    markRuleVersion(id) {
      const all = readAll();
      const i = all.findIndex((r) => r.id === id);
      if (i < 0) return null;
      all[i] = { ...all[i], ruleVersion: RULE_VERSION };
      writeAll(all);
      return all[i];
    },
    appendLog(id, entry) {
      const e = sanitizeLogEntry(entry);
      if (!e) return null;
      return update(id, (r) => ({ ...r, log: sortLog([...r.log.filter((x) => x.year !== e.year), e]) }));
    },
    replaceLog(id, year, entry) {
      const e = sanitizeLogEntry(entry);
      if (!e) return null;
      return update(id, (r) => ({ ...r, log: sortLog([...r.log.filter((x) => x.year !== year && x.year !== e.year), e]) }));
    },
    deleteLog(id, year) {
      return update(id, (r) => ({ ...r, log: r.log.filter((x) => x.year !== year) }));
    },
    importRecords(records) {
      const all = readAll();
      const ids = new Set(all.map((r) => r.id));
      const added: SavedPlan[] = [];
      for (const rec of records) {
        const { record } = sanitizeRecord(rec, opts.currentYear, now());
        if (!record) continue;
        if (ids.has(record.id)) record.id = newId();
        ids.add(record.id);
        all.push(record);
        added.push(record);
      }
      writeAll(all);
      return added;
    },
    lastOpenId() {
      const v = read(KEYS.last);
      return v && v.length <= 100 ? v : null;
    },
    setLastOpen(id) {
      if (id === null) remove(KEYS.last);
      else write(KEYS.last, id);
    },
    loadWorking() {
      const raw = read(KEYS.working);
      if (raw === null) return null;
      let w: unknown;
      try {
        w = JSON.parse(raw);
      } catch {
        remove(KEYS.working);
        return null;
      }
      if (!isObj(w) || !isObj(w.plan)) {
        remove(KEYS.working);
        return null;
      }
      const { plan } = sanitizePlan(rollJanuaryToYear(w.plan, opts.currentYear), opts.currentYear);
      const sources: PlanSource[] = ['defaults', 'saved', 'link', 'file', 'working'];
      const out: WorkingCopy = {
        plan,
        savedId: typeof w.savedId === 'string' && w.savedId.length <= 100 ? w.savedId : null,
        name: cleanName(w.name, 'Your plan'),
        source: sources.includes(w.source as PlanSource) ? (w.source as PlanSource) : 'working',
        mode: w.mode === 'january' ? 'january' : 'explore',
        updatedAt: cleanTime(w.updatedAt, now().toISOString()),
        ruleVersion: typeof w.ruleVersion === 'string' ? w.ruleVersion.slice(0, 20) : UNVERSIONED_RULE,
      };
      const strategy = cleanStrategy(w.strategy);
      if (strategy) out.strategy = strategy;
      const rate = cleanRate(w.rate);
      if (rate !== null) out.rate = rate;
      const earnings = sanitizeEarnings(w.earnings);
      if (earnings) out.earnings = earnings;
      return out;
    },
    saveWorking(w) {
      write(KEYS.working, JSON.stringify({ ...w, ruleVersion: RULE_VERSION, updatedAt: now().toISOString() }));
    },
    clearWorking() {
      remove(KEYS.working);
    },
  };
  return store;
}
