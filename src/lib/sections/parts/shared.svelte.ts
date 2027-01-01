// State shared between the results sections (not part of the plan, never saved):
// the start year shown in the replay (the risk strip picks it), and the panel that is open.

import { tick } from 'svelte';
import { app } from '../../state/app.svelte';
import type { RuleName } from '../../../engine/types';
import type { YearPick } from './compareYears';

export const results = $state({
  /** Start year shown in the picture at the top and in the replay. */
  replayYear: 1929,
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

/** The panels under the picture, in tab order, and the sections each one holds (by element id). */
export const PANELS = [
  { id: 'ranges', label: 'Spending', sections: ['projection'] },
  { id: 'portfolio', label: 'Portfolio', sections: ['balance'] },
  { id: 'bad-years', label: 'Bad years', sections: ['risk', 'replay'] },
  { id: 'rules', label: 'Compare strategies', sections: ['compare'] },
  { id: 'the-working', label: 'The working', sections: ['working', 'floor-solver', 'sensitivity'] },
  { id: 'blind-spots', label: 'Limits', sections: ['limits'] },
  { id: 'save', label: 'Save and share', sections: ['take-away'] },
] as const;
export type PanelId = (typeof PANELS)[number]['id'];

export const view = $state<{ panel: PanelId }>({ panel: 'ranges' });

/** The working, the floor solver and the sensitivity table describe base and bonus only. */
export const shownPanels = () => PANELS.filter((p) => app.combined || p.id !== 'the-working');

/** The open panel, falling back to the first when the strategy shown does not have the chosen one. */
export const openPanel = (): PanelId => (shownPanels().some((p) => p.id === view.panel) ? view.panel : PANELS[0].id);

/** Opens the panel that holds a section, scrolls to it and moves focus to its heading. */
export async function openSection(section: string): Promise<boolean> {
  const panel = shownPanels().find((p) => (p.sections as readonly string[]).includes(section));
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
