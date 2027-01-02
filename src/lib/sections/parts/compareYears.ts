// Picking start years and reading outcomes for the strategy comparison. No DOM, so it is
// unit-tested (compareYears.test.ts).
import type { RuleName } from '../../../engine/types';
import { mean, percentile } from '../../../engine/aggregates';
import type { CompareBundle, CompareBundleEntry } from '../../worker/protocol';

/** The stops of the start-year picker: percentiles of how kind the market was. */
export const STOPS = [
  { q: 0, label: 'Worst' },
  { q: 10, label: '10th' },
  { q: 25, label: '25th' },
  { q: 50, label: '50th' },
  { q: 75, label: '75th' },
  { q: 90, label: '90th' },
  { q: 100, label: 'Best' },
] as const;

/** A start year chosen by its place in the ranking, which follows plan edits, or by its calendar year. */
export type YearPick = { by: 'stop'; q: number } | { by: 'year'; year: number };

/** Positions in `startYears` from the hardest market to the kindest (ties: the earlier year first). */
export function rankOrder(levelRates: readonly number[]): number[] {
  return levelRates.map((_, i) => i).sort((a, b) => levelRates[a] - levelRates[b] || a - b);
}

/** The place in a ranking of `n` nearest to percentile q (an actual start year, never a blend). */
export const stopRank = (q: number, n: number): number => Math.max(0, Math.min(n - 1, Math.round((q / 100) * (n - 1))));

/** Where the pick stands in the ranking; a year outside the start years falls back to the worst. */
export function pickRank(pick: YearPick, startYears: readonly number[], order: readonly number[]): number {
  if (pick.by === 'stop') return stopRank(pick.q, order.length);
  return Math.max(0, order.findIndex((i) => startYears[i] === pick.year));
}

export const ordinal = (n: number): string => {
  const t = n % 100;
  const s = t >= 11 && t <= 13 ? 'th' : (['th', 'st', 'nd', 'rd'][n % 10] ?? 'th');
  return `${n}${s}`;
};

/** "the hardest of 81", "4th hardest of 81", "the middle one of 81", "2nd kindest of 81". */
export function rankWords(rank: number, n: number): string {
  if (n <= 1) return 'the only full one';
  if (rank <= 0) return `the hardest of ${n}`;
  if (rank >= n - 1) return `the kindest of ${n}`;
  if (rank * 2 === n - 1) return `the middle one of ${n}`;
  return rank * 2 < n - 1 ? `${ordinal(rank + 1)} hardest of ${n}` : `${ordinal(n - rank)} kindest of ${n}`;
}

/** How one rule did from one start year, real $. */
export interface Outcome {
  rule: RuleName;
  average: number;
  lowest: number;
  lowestAge: number;
  highest: number;
  /** Largest one-year fall as a share of the year before; 0 if spending never fell. */
  cut: number;
  end: number;
  /** Age at which the rule first could not pay what it set out to, or null. */
  shortAge: number | null;
}

export function outcome(e: CompareBundleEntry, i: number, ages: readonly number[]): Outcome | null {
  const spend = e.spend?.[i];
  if (!spend || spend.length === 0) return null;
  let low = 0;
  let cut = 0;
  for (let k = 1; k < spend.length; k++) {
    if (spend[k] < spend[low]) low = k;
    // Spending is in whole dollars here, so a $1 change is rounding and not a cut.
    if (spend[k - 1] - spend[k] > 1) cut = Math.max(cut, 1 - spend[k] / spend[k - 1]);
  }
  const short = e.shortAt?.[i] ?? -1;
  return {
    rule: e.rule,
    average: mean(spend),
    lowest: spend[low],
    lowestAge: ages[low],
    highest: Math.max(...spend),
    cut,
    end: e.end?.[i] ?? 0,
    shortAge: short >= 0 ? ages[short] : null,
  };
}

export const outcomesFor = (c: CompareBundle, i: number): Outcome[] =>
  c.entries.map((e) => outcome(e, i, c.ages)).filter((o): o is Outcome => o !== null);

/** The rules tied for the highest `pick`, within half a percent of the best. */
export function leaders(os: readonly Outcome[], pick: (o: Outcome) => number): Outcome[] {
  const top = Math.max(...os.map(pick));
  return os.filter((o) => pick(o) >= top - Math.abs(top) * 0.005);
}

/** Which start year a scoreboard figure is read from: the middle one, one that 1 in 10 did worse than, or the worst. */
export type ScoreView = 'median' | 'poor' | 'worst';

/** Activity of every kind falls faster from about this age (docs/research/b8-strategy-utility.md). */
export const ACTIVE_UNTIL = 70;

/** One strategy over every start year, real $. Each figure is ranked on its own, so together they are not one retirement. */
export interface Score {
  rule: RuleName;
  windows: number;
  /** Start years in which the rule could not pay what it set out to. */
  failed: number;
  medianYear: number;
  averageYear: number;
  total: number;
  /** Everything spent before ACTIVE_UNTIL; 0 when the plan starts later. */
  early: number;
  end: number;
  lowest: number;
  cut: number;
}

const SCORE_Q: Record<ScoreView, number> = { median: 50, poor: 10, worst: 0 };

export function scores(c: CompareBundle, view: ScoreView): Score[] {
  const q = SCORE_Q[view];
  return c.entries.flatMap((e): Score[] => {
    const all = c.startYears.map((_, i) => ({ o: outcome(e, i, c.ages), spend: e.spend?.[i] ?? [] })).filter((x): x is { o: Outcome; spend: number[] } => x.o !== null);
    if (all.length === 0) return [];
    const at = (pick: (x: (typeof all)[number]) => number, p = q) => percentile(all.map(pick), p);
    return [
      {
        rule: e.rule,
        windows: all.length,
        failed: all.filter((x) => x.o.shortAge !== null).length,
        medianYear: at((x) => percentile(x.spend, 50)),
        averageYear: at((x) => x.o.average),
        total: at((x) => x.spend.reduce((a, b) => a + b, 0)),
        early: at((x) => x.spend.reduce((a, b, k) => (c.ages[k] < ACTIVE_UNTIL ? a + b : a), 0)),
        end: at((x) => x.o.end),
        lowest: at((x) => x.o.lowest),
        // A large cut is the poor end of this one.
        cut: at((x) => x.o.cut, 100 - q),
      },
    ];
  });
}
