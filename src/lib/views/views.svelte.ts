// The results are grouped into views, one on screen at a time, each answering one question.
// Everything stays mounted: a view that is not chosen is only hidden, so its figures keep up with
// the inputs, and find-in-page can still reach its text (hidden="until-found").
//
// A view is chosen by the address's hash, which is the id of a section ("#replay") or of anything
// inside one. Old links to a section therefore still work, and so does the back button. Plan links
// ("#p=…") are read by the app's state and never reach this file.
import { tick } from 'svelte';

export const VIEWS = [
  { id: 'ahead', first: 'projection', label: 'Years ahead', next: 'what the years ahead could look like' },
  { id: 'record', first: 'risk', label: 'Past record', next: 'how this would have gone in the past' },
  { id: 'rules', first: 'compare', label: 'Compare strategies', next: 'the same money under other strategies' },
  { id: 'levers', first: 'sensitivity', label: 'What moves it', next: 'which inputs move the figure most' },
  { id: 'working', first: 'working', label: 'Working and limits', next: 'the working, and what this page does not see' },
] as const;

export type ViewId = (typeof VIEWS)[number]['id'];

export const view = $state<{ current: ViewId }>({ current: VIEWS[0].id });

const isView = (id: string | undefined): id is ViewId => VIEWS.some((v) => v.id === id);
const calm = (): boolean => typeof matchMedia !== 'undefined' && matchMedia('(prefers-reduced-motion: reduce)').matches;
const navEl = (): HTMLElement | null => document.getElementById('views');

function hashId(hash: string): string {
  try {
    return decodeURIComponent(hash.replace(/^#/, ''));
  } catch {
    return '';
  }
}

/** Chooses a view from the row of links. The row stays where it is, unless the page is scrolled past it. */
export async function chooseView(id: ViewId): Promise<void> {
  const nav = navEl();
  const start = nav?.parentElement;
  const past = start ? start.getBoundingClientRect().top < 0 : false;
  view.current = id;
  await tick();
  if (past) start?.scrollIntoView({ block: 'start' });
}

/**
 * Brings an element on screen whatever it is inside: chooses its view, opens the disclosures
 * around it, scrolls to it and moves focus to its heading. Returns false when there is no such element.
 */
export async function reveal(id: string, opts: { smooth?: boolean } = {}): Promise<boolean> {
  const el = id ? document.getElementById(id) : null;
  if (!el) return false;
  const inView = el.closest<HTMLElement>('[data-view]')?.dataset.view;
  const moved = isView(inView) && view.current !== inView;
  if (isView(inView)) view.current = inView;
  for (let d = el.closest('details'); d; d = d.parentElement?.closest('details') ?? null) d.open = true;
  await tick();
  // The first section of a view sits right under the row of links: keep the row in sight with it.
  const first = VIEWS.some((v) => v.first === id);
  const target = first ? (navEl()?.parentElement ?? el) : el;
  target.scrollIntoView({ behavior: opts.smooth && !moved && !calm() ? 'smooth' : 'auto', block: 'start' });
  const h = document.getElementById(`${id}-title`) ?? el;
  if (!h.matches('a[href], button, input, select, textarea, summary, [tabindex]')) h.setAttribute('tabindex', '-1');
  h.focus({ preventScroll: true });
  return true;
}

/**
 * Arriving with a section in the address: the charts above it are drawn only once the past record
 * is worked out, which pushes the section down. So it is put back in place while the page grows,
 * until the reader does anything, or for six seconds.
 */
function land(id: string): () => void {
  void reveal(id);
  const results = navEl()?.parentElement;
  if (!results || !document.getElementById(id) || typeof ResizeObserver === 'undefined') return () => {};
  const signs = ['wheel', 'touchstart', 'pointerdown', 'keydown'] as const;
  let frame = 0;
  const grow = new ResizeObserver(() => {
    cancelAnimationFrame(frame);
    frame = requestAnimationFrame(() => void reveal(id));
  });
  const stop = (): void => {
    grow.disconnect();
    cancelAnimationFrame(frame);
    clearTimeout(timer);
    signs.forEach((s) => window.removeEventListener(s, stop));
  };
  const timer = setTimeout(stop, 6000);
  signs.forEach((s) => window.addEventListener(s, stop, { passive: true }));
  grow.observe(results);
  return stop;
}

/** Follows the address: on load, on the back and forward buttons, and on clicks on in-page links. */
export function watchLinks(): () => void {
  const follow = (): void => {
    const id = hashId(location.hash);
    if (id) void reveal(id);
    else view.current = VIEWS[0].id;
  };
  const click = (e: MouseEvent): void => {
    if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    const a = e.target instanceof Element ? e.target.closest<HTMLAnchorElement>('a[href^="#"]') : null;
    if (!a) return;
    const id = hashId(a.hash);
    if (!document.getElementById(id)) return;
    e.preventDefault();
    if (location.hash !== a.hash) history.pushState(null, '', a.hash);
    const tab = a.dataset.viewTab;
    if (isView(tab)) void chooseView(tab);
    else void reveal(id, { smooth: true });
  };
  const settle = location.hash ? land(hashId(location.hash)) : () => {};
  window.addEventListener('popstate', follow);
  document.addEventListener('click', click);
  return () => {
    settle();
    window.removeEventListener('popstate', follow);
    document.removeEventListener('click', click);
  };
}
