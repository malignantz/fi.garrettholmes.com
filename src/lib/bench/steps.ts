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

/** Floor stops: none to 7% of the portfolio, a tenth of a percent at a time. */
export function floorStops(portfolio: number): number[] {
  const p = Number.isFinite(portfolio) ? Math.max(0, portfolio) : 0;
  return Array.from({ length: 71 }, (_, i) => Math.round((p * i) / 1000));
}

/** Starting rates: 2% to 10%, a tenth of a percent at a time. */
export const RATE_STOPS: readonly number[] = Array.from({ length: 81 }, (_, i) => (20 + i) / 1000);

/** The stop nearest a value: where the thumb sits for a typed amount. */
export function nearestStop(stops: readonly number[], value: number): number {
  let best = 0;
  for (let i = 1; i < stops.length; i++) if (Math.abs(stops[i] - value) < Math.abs(stops[best] - value)) best = i;
  return best;
}
