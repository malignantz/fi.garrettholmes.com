// State shared between the results sections (not part of the plan, never saved):
// the start year shown in the replay (the risk strip picks it), and the comparison rules'
// shared starting rate (the projection's 4% line and the comparison both use it).

export const results = $state({
  /** Start year in the replay. */
  replayYear: 1966,
  /** Shared starting rate of the fixed, Vanguard and Guyton-Klinger rules (decimal). */
  compareRate: 0.04,
});

/** Selects a start year in the replay and scrolls to it. */
export function showReplay(year: number): void {
  results.replayYear = year;
  if (typeof document === 'undefined') return;
  const el = document.getElementById('replay');
  if (!el) return;
  const reduce = typeof matchMedia !== 'undefined' && matchMedia('(prefers-reduced-motion: reduce)').matches;
  el.scrollIntoView({ behavior: reduce ? 'auto' : 'smooth', block: 'start' });
  // Move focus to the replay heading so keyboard and screen-reader users land there too.
  const h = document.getElementById('replay-title');
  if (h) {
    h.setAttribute('tabindex', '-1');
    h.focus({ preventScroll: true });
  }
}

/** "4%" or "3.5%". */
export const rateWord = (r: number): string => `${Math.round(r * 1000) / 10}%`;
