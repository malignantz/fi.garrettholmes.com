// State shared between the results sections (not part of the plan, never saved):
// the start year shown in the replay (the risk strip picks it), and the comparison rules'
// shared starting rate (the projection's 4% line and the comparison both use it).

import { reveal } from '../../views/views.svelte';
import type { RuleName } from '../../../engine/types';
import type { YearPick } from './compareYears';

export const results = $state({
  /** Start year in the replay. */
  replayYear: 1966,
  /** Shared starting rate of the fixed, Vanguard and Guyton-Klinger rules (decimal). */
  compareRate: 0.04,
});

/** What the strategy comparison is showing. Kept here so it survives the section being unmounted. */
export const comparison = $state({
  view: 'year' as 'year' | 'strategy' | 'all',
  /** The start year of the "one start year" view. */
  pick: { by: 'stop', q: 0 } as YearPick,
  /** The rule drawn against base and bonus. */
  rival: 'fixed' as RuleName,
  measure: 'spend' as 'spend' | 'balance',
  /** The rule of the "one strategy" view, and how its start years are ordered. */
  focus: 'combined' as RuleName,
  order: 'calendar' as 'calendar' | 'rank',
});

/** Selects a start year in the replay and brings it on screen, whichever view is open. */
export function showReplay(year: number): void {
  results.replayYear = year;
  if (typeof document === 'undefined') return;
  // In the address too, so the back button returns to the chart the year was picked from.
  if (location.hash !== '#replay') history.pushState(null, '', '#replay');
  void reveal('replay', { smooth: true });
}

/** "4%" or "3.5%". */
export const rateWord = (r: number): string => `${Math.round(r * 1000) / 10}%`;
