# Social Security: sources, rules and checks

Research behind `src/engine/ss/` and `src/data/ssa.json`. Every figure below was read from the
primary ssa.gov page on 2026-12-31 (the pages block plain HTTP clients, so they were read in a
headless browser). Nothing was filled from memory.

## Sources and what each one gave

| Table or rule | Primary page | Verified |
| --- | --- | --- |
| National average wage index 1951–2025 | https://www.ssa.gov/OACT/cola/AWI.html | Yes, all 75 years |
| Taxable maximum (contribution and benefit base) 1937–2027 | https://www.ssa.gov/OACT/cola/cbb.html | Yes, all years (ranges such as 1951-54 expanded) |
| Bend points 1979–2027 | https://www.ssa.gov/OACT/cola/bendpoints.html | Yes, all 49 years |
| PIA formula, 2027 bend point derivation, dime rounding | https://www.ssa.gov/OACT/cola/piaformula.html | Yes |
| COLAs 1975–2026 | https://www.ssa.gov/OACT/cola/colaseries.html | Yes, all 52 years |
| Quarter of coverage amounts 1978–2027 | https://www.ssa.gov/OACT/COLA/QC.html | Yes |
| Full retirement age by birth year | https://www.ssa.gov/oact/progdata/nra.html and https://www.ssa.gov/benefits/retirement/planner/agereduction.html | Yes |
| Early reduction, delayed credits by birth year | https://www.ssa.gov/OACT/quickcalc/early_late.html and https://www.ssa.gov/benefits/retirement/planner/delayret.html | Yes |
| Indexing method (factor = 1 from age 60) | https://www.ssa.gov/OACT/cola/awifactors.html and the AWI page | Yes (the factor table on awifactors is an interactive form, so the factors were checked against retirebenefit1 instead) |
| Worked examples, retiring in 2027 | https://www.ssa.gov/OACT/ProgData/retirebenefit1.html and retirebenefit2.html | Yes, reproduced exactly |
| Maximum-earner examples 1987–2027 | https://www.ssa.gov/OACT/COLA/examplemax.html | Yes, reproduced exactly |
| 2026 Trustees Report summary | https://www.ssa.gov/oact/trsum/ | Yes |
| Detailed Calculator (AnyPIA) | https://www.ssa.gov/OACT/anypia/anypia.html, source.html, description.html | Yes, see below |
| Online Calculator | https://www.ssa.gov/benefits/retirement/planner/AnypiaApplet.html | Used as a test oracle, see below |

Consistency check on the tables: every bend point for 1981–2027 equals $180 and $1,085 times
AWI(year − 2) / AWI(1977), rounded, and every taxable maximum from 1995 equals $60,600 times
AWI(year − 2) / AWI(1992) rounded to $300, except the three years it was frozen because no COLA was
paid (2010, 2011, 2016). So the AWI series and the two derived tables agree with each other.

## The figures the plan asked about

| Item | Value | Plan said |
| --- | --- | --- |
| 2026 bend points | $1,286 and $7,749 | Correct |
| 2027 bend points | $1,340 and $8,077 | "Reported as" these: confirmed on bendpoints.html and piaformula.html |
| 2026 taxable maximum | $184,500 | — |
| 2027 taxable maximum | $192,300 | — |
| Latest AWI | 2025: 72,800.33 (4.23% above 2024's 69,846.57) | — |
| Latest COLA | 3.6% for December 2026 (payable January 2027); 2.8% for December 2025 | — |
| Quarter of coverage 2027 | $1,970 | — |
| `latestEligibilityYear` | 2027 | Expected 2027: confirmed |

## Trustees Report 2026 (assumptions set February 2026)

- OASI alone: full scheduled benefits payable until the fourth quarter of 2032, then 78%, declining
  to 62% by 2100.
- OASI and DI combined (OASDI, hypothetical): full benefits until the third quarter of 2034, then
  83%, declining to 65% by 2100.
- DI alone: full benefits through at least 2100.
- OASDI 75-year actuarial deficit: 4.42% of taxable payroll (3.82% in the 2025 report).

The plan's "83% from 2034 for the combined funds and 78% for OASI alone from late 2032" is correct.
The default of counting 80% sits between the two depletion figures and above both 2100 figures.

## Calculation rules as implemented

1. Cap each year at that year's taxable maximum.
2. Year of eligibility E = year of turning 62. Indexing year I = E − 2 (the year of turning 60).
   Earnings before I are multiplied by AWI(I) / AWI(year); earnings in I and later are taken at face
   value (AWI.html: "we would take earnings in 2025 or later at face value"; retirebenefit1: "A factor
   will always equal one for the year in which the person attains age 60 and all later years").
   Indexed amounts are rounded to the nearest cent (SSA's Online Calculator code: "round to nearest
   penny"; AnyPIA `WageIndGeneral.cpp` does the same).
3. Highest 35 indexed years (born 1929 or later), missing years zero. AIME = total / 420, rounded
   down to the dollar.
4. PIA = 90% / 32% / 15% at E's bend points, rounded down to the dime (piaformula.html).
5. COLAs from E onward, each applied to the PIA and rounded down to the dime (retirebenefit2: case B,
   eligible 2022, gets the 2022–2026 COLAs, $3,419.61 becomes $4,187.40).
6. Claiming: 5/9 of 1% a month for the first 36 months early, 5/12 of 1% beyond; delayed credits of
   2/3 of 1% a month (born 1943 or later) up to 70; benefit rounded down to the dollar
   (retirebenefit2: $2,720.20 at 62 becomes $1,904.00). Credits are shown fully applied; SSA notes
   that credits for the year of claiming are paid from the next January.
7. Insured status: 40 credits. Credits per year from 1978 are earnings / that year's QC amount, at
   most 4; before 1978 only a range can be known from annual totals (SSA's calculator does the same).

The engine uses exact integer arithmetic (cents, and the factors as fractions over 3,600 or 2,400).

The shortcut for people under 62: they are treated as turning 62 in 2027 (the latest year with
published bend points), indexed to the 2025 AWI. Earnings from 2025 on and planned future work, in
today's dollars, count at face value. No COLAs are added. The result is in today's wage-adjusted
dollars.

## Test results

- retirebenefit1/2, cases A (born 1965, 62 in 2027) and B (born 1960, 67 in 2027, max earner): every
  indexing factor (to SSA's 4 decimals), every indexed amount (to SSA's dollar), the highest-35 totals
  (2,550,252 and 4,974,097), AIMEs (6,072 and 11,843), PIAs ($2,720.20 and $4,187.40) and monthly
  benefits ($1,904 and $4,187) match exactly. Both also match when pasted as ssa.gov text.
- examplemax.html: all 160 cells for birth years 1930 on (retirement 1992–2027 at 62, 65, 66, 67 and
  70) match exactly on AIME, initial benefit and 2027 benefit. Older birth years are out of scope
  (fewer than 35 computation years and older rules).
- SSA's Online Calculator, run in a browser on 48 generated records (birth years 1950–1964, claiming
  ages 62 to 70, steady, rising, maximum, gappy, low, early-retiree and too-short careers): all 48
  monthly benefits match to the dollar, and every AIME and insured status matches. One PIA differs
  by 10 cents (case c25): the formula gives exactly $1,374.20, while the calculator's floating point
  gives $1,374.10. SSA's Detailed Calculator source rounds with a tolerance
  (`floor(10 * x + 0.0005) / 10` in `BenefitAmount.cpp`) and agrees with this engine, as does the
  statutory rule. The fixture (`tests/fixtures/ss/ssa-online-calculator-cases.json`) records the
  inputs and SSA's outputs; the harness used the calculator's own `calculate()` function.
  That calculator (page says updated August 2026) holds the AWI through 2024 and COLAs through
  December 2025, so the tests cut the tables back to match. It cannot test eligibility in 2027.
- The plan's check: 18 years at $80,000 in today's dollars gives an AIME of $3,428. Under the 2026
  formula the PIA is $1,842.80 ($1,842 a month at 67); under the 2027 formula it is $1,874.10
  ($1,874 a month at 67, $1,311 at 62, $2,323 at 70). "Roughly $1,800" is about $40–75 low; $1,850
  would be a closer round default.

## AnyPIA (SSA's Detailed Calculator)

- Current version 2026.2, released 13 July 2026, with data through 2025.
- The C++ source is published on https://www.ssa.gov/OACT/anypia/source.html (oactobjs32.zip with the
  calculation libraries, source32.zip with the Windows interface and the `anypiab` batch program; a
  Fortran version too). The page says it has been compiled on Linux with GNU C++ using a `linux`
  library in place of the `windows` one, and needs Boost.
- Copyright: the web pages do not say "not copyrighted". The Windows program's version resource
  (`anypia32/Anypia32.rc`) sets `LegalCopyright` to "Not Copyrighted", and as a work of the US
  government it has no US copyright (17 U.S.C. 105). A few bundled helper files are third-party
  (GNU getopt and strcasecmp from the Free Software Foundation, `erf.c` from Sun) and carry their own
  notices. The plan's statement is right in substance; the evidence is in the source, not on the
  page.
- SSA's description says it "is not the same calculator as is used for official Social Security
  calculations" but "matches the official calculations very well".
- The download links refuse plain HTTP clients; they work by clicking in a browser.

## ssa.tools

- Source: https://github.com/Gregable/social-security-tools (last commit 2026-12-30).
- Licence: MIT, "Copyright (c) 2017 Greg Grothaus". Reuse is allowed with the copyright and
  permission notice kept. We copy none of its code, so no notice is required; link to it for
  claiming-age and spousal analysis, and credit it on the methodology page, for example: "The paste
  formats we accept were informed by the public test cases of ssa.tools (MIT licence)."
- Its parser tests (`src/test/ssa-parse.test.ts`) show these real-world shapes, all handled by our
  own parser:
  - ssa.gov account table, Chrome: `2018\t$100,000\t$100,000`, one row per line, with or without
    the header lines "Work Year", "Taxed Social Security Earnings", "Taxed Medicare Earnings" and the
    rest of the page around it.
  - Firefox: `2018 \t$100,000 \t$100,000`, header lines separated by `\n\t\n`.
  - Edge: one cell per line with trailing spaces (`2018 \n$100,000 \n$100,000 \n`).
  - Firefox 2026: the whole table on one line with the header glued to the first year
    (`...Taxed Medicare Earnings2018 $100,000 $100,000 2017 ...`).
  - "Not Yet Recorded" (any case) in both columns for the latest year.
  - Pre-1966 rows with only one amount or "Medicare Began in 1966" in the Medicare column.
  - The PDF Statement: multi-year rows (`1971-1980 $ 2,142 $ 2,142`, `1981-1990 87,102 87,102`),
    only the first row with dollar signs, a space after `$`, en dashes or spaced dashes, one cell per
    line, `\r\n`, non-breaking spaces, `pdftotext -layout` output with text beside the table, the
    table pasted twice.
  - Amounts that look like years (`1984 1500 1500`, `1987 1995 2100`).
  - Text that is not a row: phone numbers, addresses, "35 years of earnings" after a year range.
- Note the multi-year PDF rows: splitting them evenly is an approximation; the parser warns and
  points the user to the year-by-year table in their account.

## Not verified or not done

- The awifactors.html factor table is an interactive form; factors were checked against
  retirebenefit1's published factors and the AWI series instead.
- AnyPIA itself was not run (Windows program; building the batch version needs Boost). The Online
  Calculator, a JavaScript port of the same method, was used as the oracle instead.
- The 2027 tables cannot be checked against any SSA calculator yet (the Online Calculator predates
  the October 2026 announcements); they are checked against SSA's published 2027 worked examples.
- Spousal, survivor, disability, family maximum, the earnings test, military credits and the
  special minimum are not modelled (version 2 per the plan).

## Yearly update (every October/November)

Add the new AWI year, taxable maximum, bend points, COLA and QC amount to `src/data/ssa.json`,
raise `latestEligibilityYear`, `latestAwiYear` and `latestColaYear`, update `asOf`, and run
`npx vitest run src/engine/ss`. After the spring Trustees Report, update `trustees`.
