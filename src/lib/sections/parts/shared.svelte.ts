// State shared between the results sections (not part of the plan, never saved):
// the start year shown in the replay (the risk strip picks it), and the comparison rules'
// shared starting rate (the projection's 4% line and the comparison both use it).

import { reveal } from '../../views/views.svelte';

export const results = $state({
  /** Start year in the replay. */
  replayYear: 1966,
  /** Shared starting rate of the fixed, Vanguard and Guyton-Klinger rules (decimal). */
  compareRate: 0.04,
});

/** Selects a start year in the replay and brings it on screen, whichever view is open. */
export function showReplay(year: number): void {
  results.replayYear = year;
  if (typeof document === 'undefined') return;
  void reveal('replay', { smooth: true });
}

/** "4%" or "3.5%". */
export const rateWord = (r: number): string => `${Math.round(r * 1000) / 10}%`;
