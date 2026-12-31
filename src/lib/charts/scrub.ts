// Pointer, touch and keyboard "scrubbing" along a chart, as a Svelte attachment:
//
//   <svg tabindex="0" {@attach scrub(() => ({ xs, width, index, set: (i) => (index = i) }))}>
//
// `xs` are the x positions (in the SVG's own units) of each point and `width` is the viewBox
// width. The getter is read on every event, so the attachment never needs re-running.
import type { Attachment } from 'svelte/attachments';
import { nearestIndex, stepIndex } from './scale';

export interface ScrubOptions {
  xs: readonly number[];
  /** viewBox width in SVG units. */
  width: number;
  index: number | null;
  set: (i: number | null) => void;
  /** Step for PageUp / PageDown (default 5). */
  page?: number;
}

export function scrub(get: () => ScrubOptions): Attachment<Element> {
  return (node) => {
    const at = (clientX: number): number => {
      const o = get();
      const rect = node.getBoundingClientRect();
      if (rect.width <= 0) return -1;
      return nearestIndex(o.xs, ((clientX - rect.left) * o.width) / rect.width);
    };
    const move = (e: PointerEvent) => {
      const i = at(e.clientX);
      if (i >= 0 && i !== get().index) get().set(i);
    };
    const key = (e: Event) => {
      const ke = e as KeyboardEvent;
      const o = get();
      const next = stepIndex(ke.key, o.index, o.xs.length, o.page ?? 5);
      if (next === null) {
        if (ke.key === 'Escape') o.set(null);
        return;
      }
      ke.preventDefault();
      o.set(next);
    };
    node.addEventListener('pointermove', move as EventListener);
    node.addEventListener('pointerdown', move as EventListener);
    node.addEventListener('keydown', key);
    return () => {
      node.removeEventListener('pointermove', move as EventListener);
      node.removeEventListener('pointerdown', move as EventListener);
      node.removeEventListener('keydown', key);
    };
  };
}
