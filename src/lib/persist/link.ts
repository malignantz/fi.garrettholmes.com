// The shareable link: a plan's inputs after the `#`, which browsers never send to a server
// (decision D22). Only the fields that differ from the defaults go in, plus the dated market
// values so the link reproduces the sender's answer after defaults.json is updated.
//
// The earnings record and the January log are not part of a Plan, and encodePlan refuses objects
// that carry them, both in its type and at run time (it copies only Plan fields).
import { defaultPlan, sanitizePlan } from '../../engine/plan';
import { rollJanuaryToYear } from './rollover';
import type { Plan, PlanWarning } from '../../engine/plan';
import { NAME_MAX } from './storage';
import { cleanRate, cleanStrategy } from './strategy';
import type { RuleName } from '../../engine/types';
import { RULE_VERSION } from '../../engine/VERSION';
import { UNVERSIONED_RULE } from './ruleChange';

/** Version of the link format. */
export const LINK_SCHEMA = 1;
/** Fragment key: `#p=<base64url>`. */
export const LINK_KEY = 'p';
/** Links longer than this are refused when decoding (a pasted novel is not a plan). */
export const LINK_MAX_CHARS = 20_000;

/** Fields always written, so a link survives an update of the dated defaults. */
const ALWAYS = ['capeUS', 'capeEx', 'bondReturn'] as const;

/** A Plan that is certainly not a saved record: no earnings, no log. */
export type LinkablePlan = Plan & { earnings?: never; log?: never; plan?: never };

type Obj = Record<string, unknown>;
const isObj = (x: unknown): x is Obj => typeof x === 'object' && x !== null && !Array.isArray(x);

function sameJson(a: unknown, b: unknown): boolean {
  return JSON.stringify(a) === JSON.stringify(b);
}

/** Keys of `value` (shaped like `template`) whose values differ from `template`; nested objects are diffed. */
function diff(value: Obj, template: Obj): Obj {
  const out: Obj = {};
  for (const key of Object.keys(template)) {
    const v = value[key];
    const t = template[key];
    if (v === undefined) continue;
    if (isObj(v) && isObj(t)) {
      const d = diff(v, t);
      if (Object.keys(d).length > 0) out[key] = d;
    } else if (!sameJson(v, t)) {
      out[key] = JSON.parse(JSON.stringify(v));
    }
  }
  return out;
}

/** `template` with `patch` laid over it; nested objects merge, arrays and scalars replace. */
function merge(template: Obj, patch: Obj): Obj {
  const out: Obj = { ...template };
  for (const key of Object.keys(patch)) {
    if (key === '__proto__' || key === 'constructor' || key === 'prototype') continue;
    const p = patch[key];
    const t = template[key];
    out[key] = isObj(p) && isObj(t) ? merge(t, p) : p;
  }
  return out;
}

function toBase64Url(text: string): string {
  const bytes = new TextEncoder().encode(text);
  let bin = '';
  for (const b of bytes) bin += String.fromCharCode(b);
  return btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function fromBase64Url(s: string): string | null {
  if (!/^[A-Za-z0-9_-]*$/.test(s)) return null;
  try {
    const b64 = s.replace(/-/g, '+').replace(/_/g, '/') + '==='.slice((s.length + 3) % 4);
    const bin = atob(b64);
    const bytes = Uint8Array.from(bin, (c) => c.charCodeAt(0));
    return new TextDecoder('utf-8', { fatal: true }).decode(bytes);
  } catch {
    return null;
  }
}

/** The compact object stored in a link. */
export interface LinkPayload {
  /** LINK_SCHEMA. */
  v: number;
  /** Calendar year the link was made. */
  y: number;
  /** Rule version the link was made under (added in 1.1.0; links without it were made under 1.0.0). */
  r?: string;
  /** Plan name, if given. */
  n?: string;
  /** Strategy shown, and its starting rate; links without them show base and bonus. */
  s?: RuleName;
  w?: number;
  /** Plan fields that differ from defaultPlan(y), plus ALWAYS. */
  d: Obj;
}

/** The payload for a plan (exported for tests and for showing link size). */
export function linkPayload(plan: LinkablePlan, name?: string, strategy?: { rule: RuleName; rate: number }): LinkPayload {
  const template = defaultPlan(plan.currentYear) as unknown as Obj;
  const source = plan as unknown as Obj;
  const d = diff(source, template);
  for (const k of ALWAYS) d[k] = source[k];
  delete d.version;
  delete d.currentYear;
  const payload: LinkPayload = { v: LINK_SCHEMA, y: plan.currentYear, r: RULE_VERSION, d };
  const n = typeof name === 'string' ? name.trim().slice(0, NAME_MAX) : '';
  if (n) payload.n = n;
  if (strategy && strategy.rule !== 'combined') {
    payload.s = strategy.rule;
    if (strategy.rule !== 'vpw') payload.w = strategy.rate;
  }
  return payload;
}

/** `#p=<base64url>` for the plan. Nothing is written to the address bar here. */
export function encodePlan(plan: LinkablePlan, name?: string, strategy?: { rule: RuleName; rate: number }): string {
  return `#${LINK_KEY}=${toBase64Url(JSON.stringify(linkPayload(plan, name, strategy)))}`;
}

/** The value of a key (default `p`) in a fragment such as "#p=abc" or "#x=1&p=abc"; null when absent. */
export function fragmentValue(hash: string, key: string = LINK_KEY): string | null {
  const h = hash.startsWith('#') ? hash.slice(1) : hash;
  for (const part of h.split('&')) {
    const i = part.indexOf('=');
    if (i > 0 && part.slice(0, i) === key) return part.slice(i + 1);
  }
  return null;
}

export interface DecodedLink {
  plan: Plan;
  /** The name carried by the link, or null. */
  name: string | null;
  /** Everything repaired or worth telling the reader. */
  warnings: PlanWarning[];
  /** Rule version the link was made under ('1.0.0' when it does not say). */
  ruleVersion: string;
  /** Strategy the link shows, and its starting rate when it carries one. */
  strategy: RuleName;
  rate: number | null;
}

/**
 * Reads a link fragment. Returns null when there is no `p=` part or it cannot be read at all;
 * otherwise a sanitised plan for `currentYear` and what was repaired.
 */
export function decodeFragment(hash: string | null | undefined, currentYear: number): DecodedLink | null {
  if (typeof hash !== 'string' || hash.length > LINK_MAX_CHARS) return null;
  const raw = fragmentValue(hash);
  if (raw === null || raw === '') return null;
  let value = raw;
  try {
    value = decodeURIComponent(raw);
  } catch {
    // keep raw
  }
  const text = fromBase64Url(value);
  if (text === null) return null;
  let payload: unknown;
  try {
    payload = JSON.parse(text);
  } catch {
    return null;
  }
  if (!isObj(payload) || !isObj(payload.d)) return null;
  const warnings: PlanWarning[] = [];
  const v = typeof payload.v === 'number' ? payload.v : null;
  if (v === null || v > LINK_SCHEMA) {
    warnings.push({ field: '', message: 'This link was made by a newer version of the page; anything this version does not know was left out.', level: 'note' });
  }
  const madeIn = typeof payload.y === 'number' && Number.isInteger(payload.y) ? payload.y : currentYear;
  if (madeIn !== currentYear) {
    warnings.push({
      field: 'currentYear',
      message: madeIn < currentYear ? `This link was made in ${madeIn}. Ages have been moved on to ${currentYear}; balances and dates are as the sender entered them then.` : `This link was made in ${madeIn}. Ages, balances and dates are as the sender entered them then.`,
      level: 'note',
    });
  }
  const template = defaultPlan(currentYear) as unknown as Obj;
  const merged = merge(template, payload.d);
  merged.version = template.version;
  merged.currentYear = madeIn;
  const { plan, warnings: pw } = sanitizePlan(rollJanuaryToYear(merged, currentYear), currentYear);
  warnings.push(...pw);
  const name = typeof payload.n === 'string' && payload.n.trim() !== '' ? payload.n.trim().slice(0, NAME_MAX) : null;
  const ruleVersion = typeof payload.r === 'string' && payload.r.length <= 20 ? payload.r : UNVERSIONED_RULE;
  return { plan, name, warnings, ruleVersion, strategy: cleanStrategy(payload.s) ?? 'combined', rate: cleanRate(payload.w) };
}
