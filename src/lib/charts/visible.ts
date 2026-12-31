// Calls `onvisible` once, the first time the element comes near the viewport. Used to start the
// slower calculations (the solvers) only when their section is about to be read.
//
//   <div {@attach visible(() => app.ensureSolver())}>
import type { Attachment } from 'svelte/attachments';

export function visible(onvisible: () => void, rootMargin = '200px 0px'): Attachment<Element> {
  return (node) => {
    if (typeof IntersectionObserver === 'undefined') {
      onvisible();
      return;
    }
    let done = false;
    const io = new IntersectionObserver(
      (entries) => {
        if (done) return;
        if (entries.some((e) => e.isIntersecting)) {
          done = true;
          io.disconnect();
          onvisible();
        }
      },
      { rootMargin },
    );
    io.observe(node);
    return () => io.disconnect();
  };
}
