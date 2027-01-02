// Export and import of saved plans as a small JSON file, so a plan survives a cleared browser or
// moves between devices. The pasted earnings record goes into the file only when the reader
// ticks the box (decision D23).
import { sanitizePlan } from '../../engine/plan';
import { rollJanuaryToYear } from './rollover';
import { ENGINE_VERSION, RULE_VERSION } from '../../engine/VERSION';
import { sanitizeRecord } from './storage';
import type { SavedPlan } from './storage';

/** The strategy's old name, kept so files saved before January 2027 still open. */
export const FILE_KIND = 'base-and-bonus-plans';
export const FILE_VERSION = 1;
/** Files larger than this are refused (a plans file is a few kilobytes). */
export const FILE_MAX_BYTES = 5_000_000;

export interface PlansFile {
  kind: typeof FILE_KIND;
  version: number;
  exportedAt: string;
  ruleVersion: string;
  engineVersion: string;
  includesEarnings: boolean;
  plans: SavedPlan[];
}

export interface ExportOptions {
  /** Include the pasted Social Security earnings records (default false). */
  includeEarnings?: boolean;
  now?: Date;
}

function slug(name: string): string {
  const s = name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 40);
  return s || 'plan';
}

/** The file for one or more saved plans: its name and its text. */
export function exportPlans(records: SavedPlan[], opts: ExportOptions = {}): { filename: string; text: string } {
  const now = opts.now ?? new Date();
  const includeEarnings = opts.includeEarnings === true;
  const plans = records.map((r) => {
    const copy: SavedPlan = JSON.parse(JSON.stringify(r));
    if (!includeEarnings) delete copy.earnings;
    return copy;
  });
  const file: PlansFile = {
    kind: FILE_KIND,
    version: FILE_VERSION,
    exportedAt: now.toISOString(),
    ruleVersion: RULE_VERSION,
    engineVersion: ENGINE_VERSION,
    includesEarnings: includeEarnings && plans.some((p) => p.earnings !== undefined),
    plans,
  };
  const date = now.toISOString().slice(0, 10);
  const filename = records.length === 1 ? `vista-${slug(records[0].name)}-${date}.json` : `vista-plans-${date}.json`;
  return { filename, text: JSON.stringify(file, null, 2) + '\n' };
}

export interface ImportReport {
  /** Plans read, sanitised and ready to add. */
  records: SavedPlan[];
  /** Per plan: what was repaired (empty list when nothing was). */
  repaired: { name: string; messages: string[] }[];
  /** Entries that could not be read at all. */
  dropped: number;
  /** True when at least one plan carried an earnings record. */
  earningsIncluded: boolean;
  /** Why nothing could be imported, when that is the case. */
  error: string | null;
  /** Plain-English summary for the page. */
  summary: string;
}

function report(partial: Omit<ImportReport, 'summary'>): ImportReport {
  const n = partial.records.length;
  const fixed = partial.repaired.filter((r) => r.messages.length > 0).length;
  let summary: string;
  if (partial.error) summary = partial.error;
  else {
    summary = `Read ${n} ${n === 1 ? 'plan' : 'plans'}.`;
    if (fixed > 0) summary += ` ${fixed} needed repairs; the details are listed.`;
    if (partial.dropped > 0) summary += ` ${partial.dropped} ${partial.dropped === 1 ? 'entry was' : 'entries were'} unreadable and left out.`;
  }
  return { ...partial, summary };
}

type Obj = Record<string, unknown>;
const isObj = (x: unknown): x is Obj => typeof x === 'object' && x !== null && !Array.isArray(x);

/**
 * Reads a plans file. Accepts this site's export, a bare list of saved plans, a single saved plan
 * or a bare plan object. Never throws.
 */
export function importPlans(text: string, currentYear: number, now = new Date()): ImportReport {
  const empty = { records: [], repaired: [], dropped: 0, earningsIncluded: false };
  if (typeof text !== 'string' || text.trim() === '') return report({ ...empty, error: 'The file is empty.' });
  if (text.length > FILE_MAX_BYTES) return report({ ...empty, error: 'The file is too large to be a plans file.' });
  let data: unknown;
  try {
    data = JSON.parse(text.replace(/^﻿/, ''));
  } catch {
    return report({ ...empty, error: 'The file is not a plans file (it is not valid JSON).' });
  }
  let items: unknown[];
  if (isObj(data) && Array.isArray(data.plans)) items = data.plans;
  else if (Array.isArray(data)) items = data;
  else if (isObj(data) && isObj(data.plan)) items = [data];
  else if (isObj(data) && ('portfolio' in data || 'person1' in data)) {
    const { plan, warnings } = sanitizePlan(rollJanuaryToYear(data, currentYear), currentYear);
    const { record } = sanitizeRecord({ name: 'Imported plan', plan }, currentYear, now);
    if (!record) return report({ ...empty, error: 'The file holds no plans this page can read.' });
    return report({
      ...empty,
      records: [record],
      repaired: [{ name: record.name, messages: warnings.map((w) => (w.field ? `${w.field}: ${w.message}` : w.message)) }],
      error: null,
    });
  } else return report({ ...empty, error: 'The file holds no plans this page can read.' });

  const records: SavedPlan[] = [];
  const repaired: ImportReport['repaired'] = [];
  let dropped = 0;
  for (const item of items.slice(0, 500)) {
    const { record, warnings } = sanitizeRecord(item, currentYear, now);
    if (!record) {
      dropped++;
      continue;
    }
    records.push(record);
    repaired.push({ name: record.name, messages: warnings.map((w) => (w.field ? `${w.field}: ${w.message}` : w.message)) });
  }
  dropped += Math.max(0, items.length - 500);
  if (records.length === 0) return report({ ...empty, dropped, error: 'The file holds no plans this page can read.' });
  return report({ records, repaired, dropped, earningsIncluded: records.some((r) => r.earnings !== undefined), error: null });
}

/** Offers text to the reader as a file download. Browser only. */
export function saveTextFile(filename: string, text: string, type = 'application/json'): void {
  const url = URL.createObjectURL(new Blob([text], { type }));
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.rel = 'noopener';
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 10_000);
}

/** Reads a File chosen by the reader as text. */
export function readTextFile(file: File): Promise<string> {
  if (file.size > FILE_MAX_BYTES) return Promise.resolve('');
  return file.text();
}
