// Spreadsheet (CSV) files for "Take it with you" and the yearly log. RFC 4180: CRLF rows, fields
// with commas, quotes or line breaks quoted. Text cells that a spreadsheet would read as a formula
// (=, +, -, @ first) get a leading apostrophe. Money is in whole cents, rates as decimals.
import type { Plan } from '../../engine/plan';
import type { AgePercentiles, ThisYearResult } from '../../engine/types';
import type { LogEntry } from '../persist/storage';
import type { StartYearSummary } from '../worker/protocol';

export type Cell = string | number | boolean | null | undefined;

export function csvCell(v: Cell): string {
  if (v === null || v === undefined) return '';
  if (typeof v === 'number') return Number.isFinite(v) ? String(Math.round(v * 1e6) / 1e6) : '';
  if (typeof v === 'boolean') return v ? 'yes' : 'no';
  let s = v;
  if (/^[=+\-@\t\r]/.test(s)) s = `'${s}`;
  return /[",\r\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}

export function toCsv(rows: Cell[][]): string {
  return rows.map((r) => r.map(csvCell).join(',')).join('\r\n') + '\r\n';
}

const cents = (x: number) => Math.round(x * 100) / 100;

/** This year's working, one step per row. */
export function workingCsv(plan: Plan, r: ThisYearResult, floor: number): string {
  const rows: Cell[][] = [['step', 'value', 'unit', 'note']];
  const add = (step: string, value: number | null, unit: string, note = '') => rows.push([step, value, unit, note]);
  add('Year', plan.currentYear, 'calendar year');
  add('Portfolio', cents(plan.portfolio), "today's dollars");
  add('US CAPE', plan.capeUS, 'ratio');
  add('Ex-US CAPE', plan.capeEx, 'ratio');
  add('Earnings yield', r.ret.ey, 'decimal', 'weighted by the stock mix');
  add('Valuation term', r.ret.rVal, 'decimal', '1.75% + half the earnings yield, held between 3% and 7%');
  add('Stock return', r.ret.rStock, 'decimal', 'average of 4.5% and the valuation term');
  add('Portfolio return before fees', r.ret.rGross, 'decimal', r.ret.overridden ? 'your own figure' : 'stocks and bonds by their shares');
  add('Fees', r.ret.fee, 'decimal');
  add('Assumed return r', r.r, 'decimal', 'after inflation and fees');
  add('Years left', r.H, 'years');
  for (const s of r.pvByStream ?? []) add(`Present value: ${s.label}`, cents(s.pv), "today's dollars");
  add('Present value of outside money', cents(r.pv), "today's dollars");
  add('Total wealth', cents(r.wealth), "today's dollars");
  add('Payment factor', r.factor, 'decimal of wealth');
  if (r.arrival) {
    add('Years until more money arrives', r.arrival.years, 'years', 'money that has not arrived yet is not spent');
    add('Money there is until then', cents(r.arrival.wealth), "today's dollars");
    add('Payment factor until then', r.arrival.factor, 'decimal of that money');
  }
  add('Tilt', plan.tilt, 'multiplier');
  add('Target', cents(r.target), "today's dollars a year");
  const cl = r.cutLimit;
  add('Limit on cuts', cl.on ? cl.maxCut : null, cl.on ? 'decimal' : '', cl.on ? 'largest cut below last year’s planned spending' : 'off');
  if (cl.on) {
    add("Last year's planned spending", cl.spendPrev === null ? null : cents(cl.spendPrev), "today's dollars a year", cl.spendPrev === null ? 'none: the limit cannot apply this year' : '');
    if (cl.lowest !== null) add('Lowest total the limit allows', cents(Math.min(cl.lowest, cl.available)), "today's dollars a year", cl.available < cl.lowest ? 'stopped at the money available' : '');
  }
  add('Total', cents(r.total), "today's dollars a year", cl.bound ? 'target limited by the limit on cuts' : '');
  add('Floor', cents(floor), "today's dollars a year");
  add('Base', cents(r.base), "today's dollars a year");
  add('Bonus', cents(r.bonus), "today's dollars a year");
  add('Status', null, '', r.status);
  add('Share of bonus paid', r.bonusShare, 'decimal');
  add('Planned spending', cents(r.spend), "today's dollars a year");
  if (cl.held >= 0.005) add('Held up by the limit on cuts', cents(cl.held), "today's dollars a year", `planned spending minus ${cents(cl.spendWithoutLimit)}, the same year with the limit off`);
  add('Outside income this year', cents(r.income), "today's dollars");
  add('One-offs this year', cents(r.oneOff), "today's dollars");
  add('Portfolio withdrawal', cents(r.withdrawal), "today's dollars");
  add('Withdrawal share of portfolio', r.withdrawalShare, 'decimal');
  add('Per month: spending', cents(r.monthly.spend), "today's dollars");
  if (plan.taxRate > 0) add('After tax (rough)', cents(r.spend * (1 - plan.taxRate)), "today's dollars a year", `one rate of ${plan.taxRate}`);
  return toCsv(rows);
}

/** Spending and balance percentiles by age across the historical start years. */
export function percentilesCsv(p: AgePercentiles, currentYear: number): string {
  const rows: Cell[][] = [
    ['age', 'calendar_year', 'spend_p10', 'spend_median', 'spend_p90', 'balance_p10', 'balance_median', 'balance_p90'],
  ];
  p.ages.forEach((age, i) => {
    rows.push([
      age,
      currentYear + p.k[i],
      cents(p.spend.p10[i]),
      cents(p.spend.p50[i]),
      cents(p.spend.p90[i]),
      cents(p.balance.p10[i]),
      cents(p.balance.p50[i]),
      cents(p.balance.p90[i]),
    ]);
  });
  return toCsv(rows);
}

/** One row per historical start year. */
export function startYearsCsv(starts: StartYearSummary[]): string {
  const rows: Cell[][] = [
    [
      'start_year',
      'lowest_spend',
      'lifetime_average_spend',
      'first_decade_average_spend',
      'years_at_floor',
      'years_floor_not_paid',
      'shock_years',
      'recovery_years',
      'end_balance',
    ],
  ];
  for (const s of starts) {
    rows.push([
      s.startYear,
      cents(s.lowestSpend),
      cents(s.lifetimeAverage),
      cents(s.firstDecadeAverage),
      s.floorYears,
      s.failedYears,
      s.shockYears,
      s.recoveryYears,
      cents(s.endBalance),
    ]);
  }
  return toCsv(rows);
}

/** The saved plan's yearly log. Amounts are in each year's own dollars. */
export function logCsv(log: LogEntry[]): string {
  const rows: Cell[][] = [
    ['year', 'portfolio', 'base', 'bonus', 'planned_spend', 'status', 'last_year_return', 'last_year_inflation', 'spent_the_year_before', 'note', 'recorded_at'],
  ];
  for (const e of log) {
    rows.push([e.year, cents(e.portfolio), cents(e.base), cents(e.bonus), cents(e.spend), e.status, e.lastYearReturn, e.inflation, e.lastYearSpent ?? null, e.note ?? '', e.recordedAt]);
  }
  return toCsv(rows);
}
