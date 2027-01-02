import type { RiskSummary } from '../engine/types';

/** The lowest year came once the money had run out: it is what was left, not a cut the strategy made. */
export function lowestIsAfterRunningOut(risk: RiskSummary | null | undefined): boolean {
  const low = risk?.lowestSpend;
  return !!low && [...risk.failed, ...risk.ranOut].some((f) => f.startYear === low.startYear && low.age >= f.firstAge);
}
