# Interface brief

Written 2026-12-31 for the people (and agents) building the pages. The build plan's interface rules
are the contract; this page says how they are met.

## What the page has to do

1. Answer one question first: **how much can I spend this year?** The number is the largest thing on
   the page, with base and bonus under it.
2. Be useful after two edits (portfolio and age), made by dragging or typing. Everything else is pre-filled and sits in labelled
   groups that are closed by default and show their current value while closed.
3. Recalculate as the reader types. No run button, no results page.
4. Explain every term in one line, next to the term.
5. One chart per question. Each chart has a sentence that says what it shows, and a table with the
   same numbers.
6. Never overstate. Wherever the page says "never failed", it also says how thin that evidence is.

## Who reads it

People planning an early or ordinary retirement, usually arriving from a forum thread. Many know the
4% rule and nothing else. They read on a phone first and come back on a laptop. They are deciding
whether to trust a money tool from an author they do not know, so the page has to look careful:
exact, calm, nothing that sells.

## Look

A worksheet printed on good paper, not a dashboard. Warm paper background, dark ink, thin rules,
generous type, very little chrome. But a worksheet that answers the hand: the controls and the
picture are on the same screen and the picture moves while a slider does. No gradients, no drop-shadow cards, no icons used as decoration.

Colour carries meaning and is used for nothing else:

| Role | Light | Dark |
| --- | --- | --- |
| Paper (page background) | `#f8f5ee` | `#131715` |
| Surface (inputs, tables) | `#fffdf8` | `#1a201d` |
| Ink | `#1c2320` | `#ebe7df` |
| Muted ink | `#5a635e` | `#a3aba5` |
| Rule lines | `#e2dcd0` | `#2c3430` |
| **Base** (the steadier part; only the floor and the limit on cuts hold) | pine `#1f5d4c` | `#5dbb9d` |
| **Bonus** (the part that flexes) | amber `#bc8017` (was `#c2841a`, 2.9:1 on paper; darkened to reach 3:1 for graphics) | `#e4b351` |
| Floor line | ink, dashed | ink, dashed |
| Bad case, warnings, failures | brick `#a5412d` | `#e58a73` |
| Comparison rules (4% rule and others) | slate `#56697f` | `#9db0c7` |
| Focus ring | `#1b6fd0` | `#7db4ff` |

Base is always pine and bonus is always amber, everywhere: the hero bar, the replay bars, the legend
swatches, the print page. A reader who learns the two colours at the top can read every chart.
Every colour pair used for text must pass WCAG AA (4.5:1); never rely on colour alone (the floor is
dashed, failures are marked with a symbol and a word).

Type: two families, both served from this site (bundled with the build; no font service).

- **Fraunces** (variable) for the hero number and headings.
- **A plain humanist sans** with tabular lining figures for everything else. First choice
  Atkinson Hyperlegible Next (variable); if its tabular figures are missing, IBM Plex Sans.
- All numbers in tables, inputs and charts use `font-variant-numeric: tabular-nums lining-nums`.
- Body text 17px on phones and 18px from 720px wide; line length at most about 70 characters.

Light and dark follow the system setting, with a manual switch remembered in local storage.

## Layout

A workbench (D39): what the reader changes, the answer and a picture of it share one screen, and the
detail sits in panels underneath. From the top:

1. **Header strip.** Site name, a two-way switch (Explore / January check-in), the saved-plans menu,
   a link to the methodology page.
2. **The controls** (left column from 960px wide, sticky). Portfolio, age and floor, each a slider
   with a number field. Under them "More assumptions": the closed groups, each a label with its
   current value under it. Open on wide screens, closed on phones.
3. **The answer.** The number, base, bonus, a month and the withdrawal as short facts, and one
   bar split pine/amber in proportion. A status line appears only when something is unusual (a shock
   year, a limited cut, a floor that past start years could not pay). One sentence of caution with a
   link to the limits. What base and bonus mean is one tap away. Rounded to the nearest $100.
4. **The picture.** Yearly spending had the plan started in a past year: base under bonus, the floor
   dashed, failures in brick with a cross. Under it, history as a slider: one small bar per start
   year, as tall as that start year's leanest year. Dragging either a control or the history bar
   moves the bars at once. The count over all full start years, with its caveat, sits below.
5. **Panels**, one open at a time: Ranges, Bad years, Compare strategies, What if, The working, Limits,
   Save and share. Each holds the former page sections, still with a question as heading and their
   own address (`#limits` opens its panel). In a section: the answer, the picture, one line of caveat,
   then closed disclosures for how to read it, detail and the table. Nothing needed to avoid
   misreading a result is only behind a disclosure (D42).
6. **Footer.** Disclaimer, version number with a link to the change log, data credits and licences,
   source code link, "nothing you type leaves this device".

On a phone: the answer, the controls, the picture, the panels. Once the answer scrolls away, a bar
pinned to the top keeps the year's number and a small copy of the picture, so a dragged slider always
has something visible to move.

## Inputs

- Money fields accept `1000000`, `1,000,000`, `$1m`, `1.2m`, `850k`; they format on blur and never
  move the cursor while typing. Percent fields accept `4` or `4%`. Age fields are whole numbers.
- Every field has a visible label, a one-line explanation (always visible on wide screens, behind a
  "?" disclosure on phones), a sensible `inputmode`, and a stated range. Out-of-range values are
  clamped by the plan sanitiser and the field says what happened; nothing ever shows `NaN`.
- Sliders (return override, haircut) always have a number field beside them.
- Pre-filled market values (the two CAPEs, last year's inflation) show their as-of date and source,
  and a warning when the date is more than a year old.
- Switches say what they do in words ("Spend the base only in the year after a 20% fall").

## Charts

Hand-built SVG, no chart library. Shared rules:

- A sentence above each chart says what it shows; a `<details>` under it holds the same data as a
  table. The SVG has `role="img"` and a label that states the main result in words.
- Money on the y-axis in today's dollars, starting at zero. Age on the x-axis, with the calendar
  year shown in the readout.
- Hovering, touching or arrowing along the chart shows a readout for that age. The readout is plain
  text outside the SVG so screen readers get it too.
- Bands are the 10th to 90th percentile of the historical start years, with the median as a line.
  The legend says "10th percentile (9 in 10 start years did better)" in those words.
- The floor is a dashed ink line, labelled on the chart. The "returns equal the assumed rate" path
  is a thin pine line. The 4% rule is a slate line.
- Charts must stay readable at 340px wide.

## Words

Plain English, short sentences, sentence-case headings. Say "after inflation" before saying "real".
Say "start year" and explain it once: "a start year is one past year in which this plan could have
begun". Amounts are "today's dollars" everywhere and the page says so once near the top. Never
"guaranteed", "safe" or "will"; use "would have", "in the past", "could".

## What must never happen

- No request to any other origin: no analytics, no fonts, no scripts, no images from elsewhere.
- Nothing typed is sent anywhere. Plan inputs appear in the address bar only after the reader asks
  for a link, and then only after the `#`. A pasted earnings record never goes into a link.
- No result without its caveat nearby. No green ticks next to "never failed".
