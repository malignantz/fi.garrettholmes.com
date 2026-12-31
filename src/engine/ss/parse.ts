// Parse a pasted Social Security earnings record.
//
// Accepts, in any mix of tabs, spaces and line breaks:
//  - the earnings table copied from a my Social Security account
//    ("Work Year / Taxed Social Security Earnings / Taxed Medicare Earnings"),
//    whether the browser copies one row per line, one cell per line, or the
//    whole table on one line; "Not yet recorded" for the latest year;
//  - the table in SSA's printed or PDF Statement, including multi-year rows
//    such as "1981-1990 87,102 87,102" (spread evenly, with a warning);
//  - two spreadsheet columns, tab or comma separated, with or without a header;
//  - plain "year amount" lines.
// The Medicare column, and any further columns, are ignored: the first amount
// after the year is taken as the taxed Social Security earnings.
//
// The function is pure: it never throws, never stores or sends anything, and
// reports everything it skipped in `warnings`.

export interface EarningsRow {
  year: number;
  /** Taxed Social Security earnings for the year, in dollars. */
  earnings: number;
  /** True when the record said "Not yet recorded"; earnings is then 0. */
  notRecorded?: boolean;
  /** Set when the amount came from a multi-year Statement row, e.g. "1981-1990". */
  fromRange?: string;
}

export interface ParseResult {
  rows: EarningsRow[];
  warnings: string[];
}

export interface ParseOptions {
  /** Calendar year "now"; years after currentYear + 1 are rejected. Defaults to the clock. */
  currentYear?: number;
}

/** First year of the national average wage index; earlier earnings are not used. */
export const FIRST_EARNINGS_YEAR = 1951;

type Tok =
  | { kind: 'num'; value: number; formatted: boolean; yearLike: boolean; text: string; line: number }
  | { kind: 'range'; from: number; to: number; text: string; line: number }
  | { kind: 'nyr'; text: string; line: number }
  | { kind: 'word'; text: string; line: number };

type DataTok = Exclude<Tok, { kind: 'word' }>;

interface RawRow {
  yearTok: Extract<Tok, { kind: 'num' } | { kind: 'range' }>;
  amountTok: DataTok;
}

const YEAR_MIN_TOKEN = 1900;
const YEAR_MAX_TOKEN = 2099;

function isYearValue(n: number): boolean {
  return Number.isInteger(n) && n >= YEAR_MIN_TOKEN && n <= YEAR_MAX_TOKEN;
}

function normalize(text: string): string {
  let t = text;
  t = t.replace(/\r\n?/g, '\n');
  t = t.replace(/[​-‍﻿]/g, '');
  t = t.replace(/[      ]/g, ' ');
  t = t.replace(/[‐-―−]/g, '-');
  // Header fragments that contain a year but are not data.
  t = t.replace(/medicare\s+began\s+in\s+1966/gi, ' ');
  t = t.replace(/\(\s*began\s+1966\s*\)/gi, ' ');
  t = t.replace(/not\s+yet\s+recorded/gi, ' NYR ');
  // "Earnings2018" (Firefox run-on copy) and "$100,000garbage".
  // A single letter between digits ("5,O00") is a typo, not a boundary.
  t = t.replace(/(?<=[A-Za-z]{2}|\))(?=\d)/g, ' ');
  t = t.replace(/(\d)([A-Za-z]{2,}|\()/g, '$1 $2');
  // "$ 2,142" (PDF statement) -> "$2,142"; "- $500" -> "-$500".
  t = t.replace(/\$\s+(?=[\d(])/g, '$');
  // "1971 - 1980" -> "1971-1980" when both sides look like years in order.
  t = t.replace(/\b(\d{4})\s*-\s*(\d{4})\b/g, (m, a: string, b: string) => {
    const x = Number(a);
    const y = Number(b);
    return isYearValue(x) && isYearValue(y) && y >= x ? `${a}-${b}` : m;
  });
  return t;
}

/** Split one line into fields, treating commas as column separators when the line is CSV-like. */
function splitLine(line: string): string[] {
  if (line.includes('"')) {
    // Quoted CSV: commas inside quotes belong to the value.
    const fields: string[] = [];
    let cur = '';
    let inQ = false;
    for (const ch of line) {
      if (ch === '"') inQ = !inQ;
      else if (ch === ',' && !inQ) {
        fields.push(cur);
        cur = '';
      } else cur += ch;
    }
    fields.push(cur);
    return fields.flatMap((f) => f.trim().split(/\s+/)).filter(Boolean);
  }
  if (/^\s*\d{4}(-\d{4})?\s*,/.test(line) || /^\s*[A-Za-z][A-Za-z ]*,/.test(line)) {
    // Unquoted CSV. A comma followed by exactly three digits after a number
    // (other than the leading year) is a thousands separator, not a column break.
    const pieces = line.split(',');
    const fields: string[] = [];
    for (const p of pieces) {
      const prev = fields.length > 1 ? fields[fields.length - 1] : undefined;
      if (prev !== undefined && /^\s*-?\$?\d{1,3}(,\d{3})*$/.test(prev) && /^\d{3}(\.\d+)?\s*$/.test(p)) {
        fields[fields.length - 1] = `${prev.trim()},${p.trim()}`;
      } else fields.push(p);
    }
    return fields.flatMap((f) => f.trim().split(/\s+/)).filter(Boolean);
  }
  return line.split(/\s+/).filter(Boolean);
}

const MONEY_RE = /^(-)?\$?(-)?(\d{1,3}(?:,\d{3})+|\d+)(\.\d+)?$/;
const PAREN_NEG_RE = /^\(\$?(\d{1,3}(?:,\d{3})+|\d+)(\.\d+)?\)$/;

function classify(raw: string, line: number): Tok {
  const text = raw.replace(/^["'`]+|["'`:;]+$/g, '');
  if (text === 'NYR') return { kind: 'nyr', text, line };
  const r = /^(\d{4})-(\d{4})$/.exec(text);
  if (r) {
    const from = Number(r[1]);
    const to = Number(r[2]);
    if (isYearValue(from) && isYearValue(to) && to >= from) return { kind: 'range', from, to, text, line };
    return { kind: 'word', text, line };
  }
  const m = MONEY_RE.exec(text);
  if (m) {
    const neg = Boolean(m[1] || m[2]);
    const value = Number(m[3].replace(/,/g, '') + (m[4] ?? '')) * (neg ? -1 : 1);
    const formatted = text.includes('$') || text.includes(',') || m[4] !== undefined || neg;
    const yearLike = !formatted && /^\d{4}$/.test(text) && isYearValue(value);
    return { kind: 'num', value, formatted, yearLike, text, line };
  }
  const p = PAREN_NEG_RE.exec(text);
  if (p) {
    const value = -Number(p[1].replace(/,/g, '') + (p[2] ?? ''));
    return { kind: 'num', value, formatted: true, yearLike: false, text, line };
  }
  return { kind: 'word', text, line };
}

function isYearTok(t: Tok): t is RawRow['yearTok'] {
  return t.kind === 'range' || (t.kind === 'num' && t.yearLike);
}

function isAmountTok(t: Tok): boolean {
  return t.kind === 'nyr' || t.kind === 'num';
}

function startYear(t: RawRow['yearTok']): number {
  return t.kind === 'range' ? t.from : t.value;
}
function endYear(t: RawRow['yearTok']): number {
  return t.kind === 'range' ? t.to : t.value;
}

/** A row that needs its amount to look like money (not a bare small number). */
function needsFormattedAmount(row: RawRow): boolean {
  return row.yearTok.kind === 'range' || row.yearTok.line !== row.amountTok.line;
}

function amountLooksLikeMoney(t: DataTok): boolean {
  return t.kind === 'nyr' || (t.kind === 'num' && t.formatted);
}

interface Interp {
  rows: RawRow[];
  penalty: number;
}

/** One row per line: year first, then 1-3 amounts (Medicare and other columns ignored). */
function lineMode(run: DataTok[]): Interp | null {
  const groups: DataTok[][] = [];
  for (const t of run) {
    const g = groups[groups.length - 1];
    if (g && g[0].line === t.line) g.push(t);
    else groups.push([t]);
  }
  const rows: RawRow[] = [];
  for (const g of groups) {
    if (g.length < 2 || g.length > 4) return null;
    const y = g[0];
    if (!isYearTok(y)) return null;
    let a = g[1];
    // "Year / Age / Earnings" layouts: skip a small bare age column.
    if (g.length >= 3 && a.kind === 'num' && !a.formatted && a.value >= 0 && a.value < 130 && amountLooksLikeMoney(g[2])) {
      a = g[2];
    }
    if (!isAmountTok(a)) return null;
    const row = { yearTok: y, amountTok: a };
    if (needsFormattedAmount(row) && !amountLooksLikeMoney(a) && groups.length === 1) return null;
    rows.push(row);
  }
  return { rows, penalty: 0 };
}

/** Fixed stride through a run that ignores line breaks (one cell per line, or a run-on line). */
function strideMode(run: DataTok[], stride: 2 | 3, offset: number): Interp | null {
  const rows: RawRow[] = [];
  let penalty = offset * 3;
  let i = offset;
  const n = run.length;
  while (i < n) {
    const left = n - i;
    if (left === 1) {
      if (!isYearTok(run[i])) return null;
      penalty += 3; // stray trailing year
      break;
    }
    const y = run[i];
    const a = run[i + 1];
    if (!isYearTok(y) || !isAmountTok(a)) return null;
    if (stride === 3 && left >= 3) {
      const med = run[i + 2];
      if (!isAmountTok(med)) return null;
      if (med.kind === 'num' && a.kind === 'num' && med.value < a.value) penalty += 5;
    } else if (stride === 3 && left === 2) {
      penalty += 1; // short last row
    }
    rows.push({ yearTok: y, amountTok: a });
    i += stride;
  }
  if (rows.length === 0) return null;
  // Years must run one way (up or down) without repeats.
  if (rows.length > 1) {
    const up = startYear(rows[1].yearTok) > startYear(rows[0].yearTok);
    for (let k = 1; k < rows.length; k++) {
      const prev = rows[k - 1].yearTok;
      const cur = rows[k].yearTok;
      const gap = up ? startYear(cur) - endYear(prev) : startYear(prev) - endYear(cur);
      if (gap < 1) return null;
      penalty += gap - 1;
    }
  }
  if (rows.length === 1 && needsFormattedAmount(rows[0]) && !amountLooksLikeMoney(rows[0].amountTok)) return null;
  return { rows, penalty };
}

function interpretRun(run: DataTok[]): RawRow[] {
  const line = lineMode(run);
  if (line) return line.rows;
  let best: Interp | null = null;
  for (const stride of [2, 3] as const) {
    for (let offset = 0; offset <= 2; offset++) {
      const it = strideMode(run, stride, offset);
      if (it && (!best || it.penalty < best.penalty)) best = it;
    }
  }
  return best ? best.rows : [];
}

function fmt(n: number): string {
  return '$' + n.toLocaleString('en-US', { maximumFractionDigits: 2 });
}

export function parseEarnings(text: string, options: ParseOptions = {}): ParseResult {
  const warnings: string[] = [];
  const currentYear = options.currentYear ?? new Date().getFullYear();
  const lastYear = currentYear + 1;
  if (typeof text !== 'string' || text.trim() === '') {
    return { rows: [], warnings: ['Nothing to read: paste the earnings table from your my Social Security account.'] };
  }

  const lines = normalize(text).split('\n');
  const toks: Tok[] = [];
  lines.forEach((l, i) => {
    for (const piece of splitLine(l)) toks.push(classify(piece, i));
  });

  // Unreadable amounts right after a year, e.g. "1981 5,O00".
  for (let k = 0; k + 1 < toks.length; k++) {
    const a = toks[k];
    const b = toks[k + 1];
    if (isYearTok(a) && b.kind === 'word' && b.line === a.line && /\d/.test(b.text) && (k === 0 || toks[k - 1].line !== a.line)) {
      warnings.push(`Could not read the amount for ${a.text} ("${b.text}"); that year was left out. Add it by hand.`);
    }
  }

  // Runs of data tokens, broken by words.
  const runs: DataTok[][] = [];
  let cur: DataTok[] = [];
  for (const t of toks) {
    if (t.kind === 'word') {
      if (cur.length) runs.push(cur);
      cur = [];
    } else cur.push(t);
  }
  if (cur.length) runs.push(cur);

  const raw: RawRow[] = runs.flatMap(interpretRun);

  // Expand to single years, validate, de-duplicate (keep the last).
  const byYear = new Map<number, EarningsRow>();
  const sameDupes: number[] = [];
  const changedDupes: string[] = [];
  const rangesSpread: string[] = [];
  const tooEarly = new Set<string>();
  const tooLate = new Set<string>();
  for (const r of raw) {
    const a = r.amountTok;
    const yt = r.yearTok;
    if (a.kind === 'num' && a.value < 0) {
      warnings.push(`${yt.text}: negative amount ${a.text} ignored.`);
      continue;
    }
    if (a.kind === 'range') continue;
    const years: number[] = [];
    for (let y = startYear(yt); y <= endYear(yt); y++) years.push(y);
    const total = a.kind === 'num' ? a.value : 0;
    const per = yt.kind === 'range' ? Math.round((total / years.length) * 100) / 100 : total;
    if (yt.kind === 'range') rangesSpread.push(yt.text);
    for (const y of years) {
      if (y < FIRST_EARNINGS_YEAR) {
        tooEarly.add(String(y));
        continue;
      }
      if (y > lastYear) {
        tooLate.add(String(y));
        continue;
      }
      const row: EarningsRow = { year: y, earnings: per };
      if (a.kind === 'nyr') row.notRecorded = true;
      if (yt.kind === 'range') row.fromRange = yt.text;
      const prev = byYear.get(y);
      if (prev) {
        if (prev.earnings === row.earnings && Boolean(prev.notRecorded) === Boolean(row.notRecorded)) sameDupes.push(y);
        else changedDupes.push(`${y} (${prev.notRecorded ? 'not yet recorded' : fmt(prev.earnings)}, then ${row.notRecorded ? 'not yet recorded' : fmt(row.earnings)})`);
      }
      byYear.set(y, row);
    }
  }

  if (tooEarly.size) {
    warnings.push(`Earnings before ${FIRST_EARNINGS_YEAR} were left out (${[...tooEarly].sort()[0]}-${FIRST_EARNINGS_YEAR - 1}); the wage index starts in ${FIRST_EARNINGS_YEAR}.`);
  }
  if (tooLate.size) {
    warnings.push(`Years after ${lastYear} were left out (${[...tooLate].sort().join(', ')}); add future work as planned working years instead.`);
  }
  if (sameDupes.length) {
    const ys = [...new Set(sameDupes)].sort((x, y) => x - y);
    warnings.push(
      ys.length > 3
        ? `${ys.length} years appeared twice with the same amount (was the table pasted twice?); each was counted once.`
        : `${ys.join(', ')} appeared twice with the same amount; counted once.`,
    );
  }
  for (const d of changedDupes) {
    warnings.push(`Year ${d} appeared more than once; kept the last amount. If these were two jobs, add them together.`);
  }
  if (rangesSpread.length) {
    warnings.push(
      `The record combines several years in one row (${rangesSpread.join(', ')}); each total was split evenly across its years. ` +
        `That can shift the estimate a little. For an exact figure, copy the year-by-year table from your my Social Security account.`,
    );
  }

  const rows = [...byYear.values()].sort((x, y) => x.year - y.year);
  for (const r of rows) {
    if (r.notRecorded) warnings.push(`${r.year} is "Not yet recorded"; it counts as $0 until you enter what you earned.`);
  }
  if (rows.length === 0) {
    warnings.push('No years with amounts were found. Paste the table that lists each work year and its taxed Social Security earnings.');
  }
  return { rows, warnings };
}
