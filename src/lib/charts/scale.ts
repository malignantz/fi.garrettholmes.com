// Pure helpers for the hand-built SVG charts: scales, tick picking, path builders and keyboard
// stepping. No DOM here, so all of it is unit-tested (scale.test.ts).

export const fin = (x: unknown, fallback = 0): number => (typeof x === 'number' && Number.isFinite(x) ? x : fallback);

export interface Linear {
  (v: number): number;
  invert(px: number): number;
}

/** A linear map from [d0, d1] to [r0, r1]. A zero-width domain maps everything to the middle. */
export function linear(d0: number, d1: number, r0: number, r1: number): Linear {
  const span = d1 - d0;
  const f = ((v: number) => (span === 0 ? (r0 + r1) / 2 : r0 + ((fin(v, d0) - d0) / span) * (r1 - r0))) as Linear;
  f.invert = (px: number) => (r1 === r0 ? d0 : d0 + ((px - r0) / (r1 - r0)) * span);
  return f;
}

/** A "nice" step at or above `rough`: 1, 2, 2.5 or 5 times a power of ten. */
export function niceStep(rough: number): number {
  if (!(rough > 0) || !Number.isFinite(rough)) return 1;
  const p = Math.pow(10, Math.floor(Math.log10(rough)));
  for (const m of [1, 2, 2.5, 5, 10]) if (m * p >= rough - 1e-9 * p) return m * p;
  return 10 * p;
}

/** Ticks from 0 to a nice top at or above `max`, at most `maxTicks` intervals. */
export function zeroTicks(max: number, maxTicks = 4): number[] {
  const top = fin(max, 0);
  // Below one unit (a portfolio of $0 leaves balances of a few billionths) the rounded ticks
  // would all be 0, which also breaks keyed lists of ticks.
  if (top < 1) return [0, 1];
  const step = niceStep(top / Math.max(1, maxTicks));
  const n = Math.max(1, Math.ceil(top / step - 1e-9));
  return Array.from({ length: n + 1 }, (_, i) => Math.round(i * step * 1e6) / 1e6);
}

/** Age (or year) ticks: multiples of 5, 10 or 20 inside [first, last], at most `maxTicks`. */
export function wholeTicks(first: number, last: number, maxTicks = 6): number[] {
  const a = Math.ceil(fin(first));
  const b = Math.floor(fin(last, a));
  if (b < a) return [a];
  if (b === a) return [a];
  for (const step of [1, 2, 5, 10, 20, 25, 50, 100]) {
    const start = Math.ceil(a / step) * step;
    const n = Math.floor((b - start) / step) + 1;
    if (n <= maxTicks) {
      const out: number[] = [];
      for (let v = start; v <= b; v += step) out.push(v);
      return out.length ? out : [a];
    }
  }
  return [a, b];
}

/** How many ticks fit along an axis of `px` pixels with labels about `labelPx` wide. */
export const ticksFor = (px: number, labelPx = 56): number => Math.max(2, Math.floor(fin(px) / labelPx));

/** SVG path through the points; a non-finite y breaks the line. */
export function linePath(xs: readonly number[], ys: readonly (number | null | undefined)[]): string {
  let d = '';
  let pen = false;
  const n = Math.min(xs.length, ys.length);
  for (let i = 0; i < n; i++) {
    const y = ys[i];
    if (typeof y !== 'number' || !Number.isFinite(y) || !Number.isFinite(xs[i])) {
      pen = false;
      continue;
    }
    d += `${pen ? 'L' : 'M'}${r2(xs[i])},${r2(y)}`;
    pen = true;
  }
  return d;
}

/** SVG path of the band between lo and hi (both already in pixels). */
export function bandPath(xs: readonly number[], lo: readonly number[], hi: readonly number[]): string {
  const n = Math.min(xs.length, lo.length, hi.length);
  const ok: number[] = [];
  for (let i = 0; i < n; i++) if ([xs[i], lo[i], hi[i]].every(Number.isFinite)) ok.push(i);
  if (ok.length === 0) return '';
  let d = `M${r2(xs[ok[0]])},${r2(hi[ok[0]])}`;
  for (const i of ok.slice(1)) d += `L${r2(xs[i])},${r2(hi[i])}`;
  for (const i of ok.slice().reverse()) d += `L${r2(xs[i])},${r2(lo[i])}`;
  return d + 'Z';
}

const r2 = (x: number): string => String(Math.round(x * 100) / 100);

/** The index of the x position nearest `px` (xs ascending). -1 when xs is empty. */
export function nearestIndex(xs: readonly number[], px: number): number {
  if (xs.length === 0) return -1;
  let best = 0;
  let dist = Infinity;
  for (let i = 0; i < xs.length; i++) {
    const d = Math.abs(xs[i] - px);
    if (d < dist) {
      dist = d;
      best = i;
    }
  }
  return best;
}

/**
 * The index after a key press on a scrubbable chart, or null when the key does nothing.
 * Arrows move one, PageUp/PageDown move `page`, Home/End go to the ends. With no index yet, the
 * first key lands on the start (or the end for End / ArrowLeft).
 */
export function stepIndex(key: string, i: number | null, n: number, page = 5): number | null {
  if (n <= 0) return null;
  const clamp = (v: number) => Math.min(n - 1, Math.max(0, v));
  if (i === null || i < 0 || i >= n) {
    if (key === 'End' || key === 'ArrowLeft' || key === 'ArrowDown') return n - 1;
    if (['Home', 'ArrowRight', 'ArrowUp', 'PageUp', 'PageDown'].includes(key)) return 0;
    return null;
  }
  switch (key) {
    case 'ArrowRight':
    case 'ArrowUp':
      return clamp(i + 1);
    case 'ArrowLeft':
    case 'ArrowDown':
      return clamp(i - 1);
    case 'PageUp':
      return clamp(i + page);
    case 'PageDown':
      return clamp(i - page);
    case 'Home':
      return 0;
    case 'End':
      return n - 1;
    default:
      return null;
  }
}

/** Largest finite value across series (0 when none). */
export function maxOf(...series: readonly (readonly (number | null | undefined)[] | number | null | undefined)[]): number {
  let m = 0;
  for (const s of series) {
    if (Array.isArray(s)) {
      for (const v of s) if (typeof v === 'number' && Number.isFinite(v) && v > m) m = v;
    } else if (typeof s === 'number' && Number.isFinite(s) && s > m) m = s;
  }
  return m;
}

/** Median of a list (0 for an empty list). */
export function median(xs: readonly number[]): number {
  const v = xs.filter(Number.isFinite).slice().sort((a, b) => a - b);
  if (v.length === 0) return 0;
  const m = Math.floor(v.length / 2);
  return v.length % 2 ? v[m] : (v[m - 1] + v[m]) / 2;
}

/** "1906", "1906 and 1907", "1899, 1906 and 1907". */
export function listWords(items: readonly (string | number)[]): string {
  const s = items.map(String);
  if (s.length <= 1) return s.join('');
  return `${s.slice(0, -1).join(', ')} and ${s[s.length - 1]}`;
}

/** Collapses runs of consecutive years: [1906, 1907, 1908, 1912] -> "1906–1908 and 1912". */
export function yearRuns(years: readonly number[]): string {
  const ys = [...new Set(years.filter(Number.isFinite))].sort((a, b) => a - b);
  const parts: string[] = [];
  let i = 0;
  while (i < ys.length) {
    let j = i;
    while (j + 1 < ys.length && ys[j + 1] === ys[j] + 1) j++;
    parts.push(j - i >= 2 ? `${ys[i]}–${ys[j]}` : j === i ? String(ys[i]) : `${ys[i]}, ${ys[j]}`);
    i = j + 1;
  }
  return listWords(parts);
}

/** "1 start year", "81 start years". */
export const plural = (n: number, one: string, many = one + 's'): string => `${n} ${n === 1 ? one : many}`;
