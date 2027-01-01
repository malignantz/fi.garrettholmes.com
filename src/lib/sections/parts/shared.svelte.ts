// State shared between the results sections (not part of the plan, never saved):
// the start year shown in the replay (the risk strip picks it), and the comparison rules'
// shared starting rate (the projection's 4% line and the comparison both use it).

import { tick } from 'svelte';

export const results = $state({
  /** Start year shown in the picture at the top and in the replay. */
  replayYear: 1929,
  /** Shared starting rate of the fixed, Vanguard and Guyton-Klinger rules (decimal). */
  compareRate: 0.04,
});

/** The panels under the picture, in tab order, and the sections each one holds (by element id). */
export const PANELS = [
  { id: 'ranges', label: 'Ranges', sections: ['projection', 'balance'] },
  { id: 'bad-years', label: 'Bad years', sections: ['risk', 'replay'] },
  { id: 'rules', label: 'Compare rules', sections: ['compare'] },
  { id: 'what-if', label: 'What if', sections: ['floor-solver', 'sensitivity'] },
  { id: 'the-working', label: 'The working', sections: ['working'] },
  { id: 'blind-spots', label: 'Limits', sections: ['limits'] },
  { id: 'save', label: 'Save and share', sections: ['take-away'] },
] as const;
export type PanelId = (typeof PANELS)[number]['id'];

export const view = $state<{ panel: PanelId }>({ panel: 'ranges' });

/** Opens the panel that holds a section, scrolls to it and moves focus to its heading. */
export async function openSection(section: string): Promise<boolean> {
  const panel = PANELS.find((p) => (p.sections as readonly string[]).includes(section));
  if (!panel || typeof document === 'undefined') return false;
  view.panel = panel.id;
  await tick();
  const reduce = typeof matchMedia !== 'undefined' && matchMedia('(prefers-reduced-motion: reduce)').matches;
  document.getElementById(section)?.scrollIntoView({ behavior: reduce ? 'auto' : 'smooth', block: 'start' });
  const h = document.getElementById(`${section}-title`);
  if (h) {
    h.setAttribute('tabindex', '-1');
    h.focus({ preventScroll: true });
  }
  return true;
}

/** Selects a start year everywhere and opens its year-by-year detail. */
export function showReplay(year: number): void {
  results.replayYear = year;
  void openSection('replay');
}

/** "4%" or "3.5%". */
export const rateWord = (r: number): string => `${Math.round(r * 1000) / 10}%`;
