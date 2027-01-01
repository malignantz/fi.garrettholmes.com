// A plan's January fields describe "last year" as seen from the year the plan was last edited in
// (`currentYear`). Opened in a later year they would be read as the new last year: a base typed in
// January 2026 (in 2025 dollars) would be carried forward again in 2027 with 2025's inflation. So,
// before a stored or shared plan is sanitised for this year, the January fields move back by the
// number of years that have passed: one year on, last year's return and inflation become "the year
// before" and the rest is cleared, ready to be filled from the yearly log and the published figure.
// Two or more years on, everything is cleared. Ages are "age this year", so they count up too.

const isObj = (x: unknown): x is Record<string, unknown> => typeof x === 'object' && x !== null && !Array.isArray(x);

export function rollJanuaryToYear(raw: unknown, year: number): unknown {
  if (!isObj(raw)) return raw;
  const from = raw.currentYear;
  if (typeof from !== 'number' || !Number.isInteger(from) || from >= year) return raw;
  const j = isObj(raw.january) ? raw.january : {};
  const passed = year - from;
  const oneYear = passed === 1;
  const older = (p: unknown) => (isObj(p) && typeof p.age === 'number' ? { ...p, age: p.age + passed } : p);
  return {
    ...raw,
    currentYear: year,
    person1: older(raw.person1),
    person2: raw.person2 === null || raw.person2 === undefined ? raw.person2 : older(raw.person2),
    january: {
      lastYearBase: null,
      lastYearInflation: null,
      lastYearReturn: null,
      returnYearBefore: oneYear ? (j.lastYearReturn ?? null) : null,
      inflationYearBefore: oneYear ? (j.lastYearInflation ?? null) : null,
      peakBalance: j.peakBalance ?? null,
      lastYearSpend: null,
      lastYearPlanned: null,
    },
  };
}
