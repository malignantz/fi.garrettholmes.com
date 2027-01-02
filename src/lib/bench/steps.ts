// The stops of the three main sliders. A slider moves between stops, never to odd amounts, and its
// number field takes anything the plan accepts, including amounts off either end of the track.

/** Portfolio stops: finer where a few thousand dollars matter, coarser higher up. */
export const PORTFOLIO_STOPS: readonly number[] = (() => {
  const out: number[] = [];
  for (const [to, step] of [
    [500_000, 10_000],
    [2_000_000, 25_000],
    [5_000_000, 100_000],
    [10_000_000, 250_000],
  ]) {
    for (let v = out.length ? out[out.length - 1] + step : 50_000; v <= to; v += step) out.push(v);
  }
  return out;
})();

export const AGE_STOPS: readonly number[] = Array.from({ length: 73 }, (_, i) => 18 + i);

/** Starting rates: 2% to 10%, a tenth of a percent at a time. */
export const RATE_STOPS: readonly number[] = Array.from({ length: 81 }, (_, i) => (20 + i) / 1000);

/** The stop nearest a value: where the thumb sits for a typed amount. */
export function nearestStop(stops: readonly number[], value: number): number {
  let best = 0;
  for (let i = 1; i < stops.length; i++) if (Math.abs(stops[i] - value) < Math.abs(stops[best] - value)) best = i;
  return best;
}

/** What is engraved under each groove: a labelled line, or a short line with no text. */
export interface Scale {
  marks: readonly { at: number; text: string }[];
  lines: readonly number[];
}
const scale = (marks: readonly { at: number; text: string }[], lines: readonly number[]): Scale => ({ marks, lines: lines.filter((v) => !marks.some((m) => Math.abs(m.at - v) < 1e-9)) });

export const PORTFOLIO_SCALE: Scale = scale(
  [
    { at: 100_000, text: '$100k' },
    { at: 500_000, text: '$500k' },
    { at: 1_000_000, text: '$1M' },
    { at: 2_000_000, text: '$2M' },
    { at: 5_000_000, text: '$5M' },
    { at: 10_000_000, text: '$10M' },
  ],
  PORTFOLIO_STOPS.filter((v) => v % (v <= 500_000 ? 50_000 : v <= 2_000_000 ? 100_000 : 500_000) === 0),
);
export const AGE_SCALE: Scale = scale(
  [20, 30, 40, 50, 60, 70, 80, 90].map((v) => ({ at: v, text: String(v) })),
  AGE_STOPS.filter((v) => v % 2 === 0),
);
export const RATE_SCALE: Scale = scale(
  [2, 3, 4, 5, 6, 7, 8, 9, 10].map((v) => ({ at: v / 100, text: `${v}%` })),
  RATE_STOPS.filter((_, i) => i % 2 === 0),
);
