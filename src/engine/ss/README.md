# Social Security engine (`src/engine/ss`)

Pure TypeScript, no dependencies, no DOM. Nothing here stores or sends anything:
the earnings record lives only in the caller's memory (or local storage, if the
user chooses) and must never go into a shareable link. Only the resulting
monthly benefit may.

Tables come from `src/data/ssa.json` (dated, with source URLs). Every function
takes an optional `tables` argument; the default is that file. Research notes:
`docs/research/social-security.md`.

```ts
import {
  parseEarnings, computeBenefit, benefitAtClaimAge, benefitFromKnownAmount,
  quickEstimate, fullRetirementAge, claimingAdjustment, defaultTables,
} from './engine/ss';
```

## 1. Paste an earnings record

```ts
const { rows, warnings } = parseEarnings(pastedText, { currentYear: 2027 });
// rows: { year, earnings, notRecorded?, fromRange? }[]  sorted by year
```

- Accepts the my Social Security table (any browser's copy: one row per line,
  one cell per line, all on one line), "Not yet recorded", the printed/PDF
  Statement (multi-year rows such as `1981-1990` are split evenly, with a
  warning), two spreadsheet columns (tab or comma, header optional) and plain
  `year amount` lines. The Medicare column is ignored.
- Never throws. Show every string in `warnings` next to the editable table:
  rejected years (before 1951, after next year), duplicate years (last kept),
  negative or unreadable amounts, split ranges, "Not yet recorded" years.
- Let the user edit the table, then pass the rows to `computeBenefit`.

## 2. Compute the benefit

```ts
const r = computeBenefit({
  birthYear: 1987,
  rows,                                   // from parseEarnings, edited by the user
  futureWork: { years: 3, salary: 90000 }, // or [{ fromYear, toYear, salary }]; today's dollars
  currentYear: 2027,
});
r.pia;          // PIA in dollars (0 if fewer than 40 credits)
r.benefitAtFra; // monthly benefit at full retirement age, whole dollars
benefitAtClaimAge(r.pia, 1987, 62);     // 70% at 62 for anyone born 1960+
benefitAtClaimAge(r.pia, 1987, 70);     // 124% at 70
```

`r` also holds the full working for a "show the maths" panel:

| Field | Meaning |
| --- | --- |
| `method` | `'actual'` (already 62 or older: own eligibility year, COLAs applied) or `'shortcut'` (younger: treated as turning 62 in `tables.latestEligibilityYear`, result in today's wage-adjusted dollars) |
| `eligibilityYear`, `indexingYear`, `indexingAwi` | Year of eligibility used, the year indexed to (eligibility − 2) and its wage index |
| `years[]` | Per year: `earnings`, `taxMax`, `capped`, `indexFactor`, `indexed`, `top35`, `source` (`record`/`future`), `credits`, `age` |
| `top35Total`, `aime` | Sum of the highest 35 indexed years; AIME = that / 420, rounded down to the dollar |
| `bendPoints`, `slices[]`, `piaUnrounded`, `piaAtEligibility` | The 90/32/15 formula, each slice's AIME dollars and value, the PIA rounded down to the dime |
| `colas[]` | `{ year, percent, piaAfter }` for each COLA applied (actual path only) |
| `pia`, `formulaPia`, `insured`, `credits` | `pia` is 0 when `insured === 'no'`; `formulaPia` is the formula result regardless |
| `fullRetirementAge` | `{ years, months, totalMonths }` |
| `notes[]` | Plain-language notes to show under the result |

Planned work replaces a recorded amount for the same year (noted). Years after
the latest published taxable maximum use that maximum. Throws `RangeError` for a
birth year before 1930 or after `currentYear`; validate in the form.

## 3. Quick estimate

```ts
const q = quickEstimate({ yearsWorked: 18, salary: 80000, birthYear: 1987, currentYear: 2027 });
q.pia;     // 1874.1 with the 2027 tables (AIME 3,428)
q.record;  // the synthetic record used, if you want to show it
```

Builds the most recent `yearsWorked` years ending last year, each the salary
scaled back by the wage index (so every indexed year equals the salary in
today's dollars), then runs `computeBenefit`. The first note states the
simplification.

## 4. Known benefit

```ts
benefitFromKnownAmount({ amount: 2000, birthYear: 1985, claimAgeYears: 62 }).benefit; // 1400
benefitFromKnownAmount({ amount: 1400, birthYear: 1985, statedAgeYears: 62, claimAgeYears: 70 }).benefit; // 2480
```

`amount` is taken as the full-retirement-age figure unless `statedAgeYears` is
given. Statement figures assume work continues until claiming; say so in the UI.

## Claiming helpers

- `fullRetirementAge(birthYear)` → `{ years, months, totalMonths }` (67 for 1960+).
- `claimingAdjustment(birthYear, years, months?)` → exact factor, months early
  or late, percent change. Valid ages 62y0m–70y0m, otherwise `RangeError`.
- Reduction: 5/9 of 1% a month for 36 months, 5/12 of 1% beyond. Credits: 2/3 of
  1% a month (born 1943+) to 70, shown fully applied (in practice the current
  year's credits arrive the next January).
- People born on 1 January: SSA treats them as born the previous year; pass that
  year.

## Not modelled

Spousal, survivor, disability and family-maximum benefits; the earnings test;
military wage credits; earnings before 1951; the special minimum PIA; pensions
from work not covered by Social Security. The haircut and present value belong
to the rest of the site; the Trustees figures behind the default 80% are in
`defaultTables.trustees`.

## Accuracy

Tests (`npx vitest run src/engine/ss`) reproduce, to the cent or dollar, SSA's
2027 worked examples (cases A and B), all 160 cells of SSA's maximum-earner table
for birth years 1930 on (AIME, initial benefit, 2027 benefit), and SSA's Online
Calculator on 48 generated records (every monthly benefit equal). Arithmetic is
exact integer cents; SSA's Online Calculator uses plain floating point and can be
10 cents low on a PIA that is an exact multiple of 10 cents (fixture case c25),
where SSA's Detailed Calculator agrees with this engine.
