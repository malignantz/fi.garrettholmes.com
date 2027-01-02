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

A potter's rack of glaze tests. The same recipe (the plan) is fired once for every past start year,
and each firing leaves one test tile. You run along the rack, a tile lifts out, and you see how that
year came out. Everything else on the page is made of the same three things: bare clay, glaze and a
fired white slab.

**One light, from above.** It decides every edge:

- **Raised** (anything you press): a pale rim on top, the thickness of the clay below, a short shadow.
  Pressing it takes the thickness away; nothing around it moves.
- **Sunk** (anything you type in or slide along): dark under the upper edge.
- **Slab** (results and panels): porcelain, lying on the ground. Text sits here, never on a pattern.
- **Glazed means chosen; bare clay means not.** The glaze stops at an uneven drip line above a bare
  foot, so the chosen one is also a different shape and not only a different colour.
- **Flat means not a control.** Lids that open a closed part are a strip with a clay chevron.

Shared pieces are variables and classes in `src/app.css` (`--raised`, `--pressed`, `--sunk`, `--slab`,
`--glazing`, `--drip`). Use them; do not write a new shadow for one control.

Colour carries meaning. The base, bonus, failure and comparison colours are used for nothing else:

| Role | Light (celadon) | Dark (iron brown) |
| --- | --- | --- |
| Ground (page) | `#b9ccc1` | `#17100d` |
| Slab (results, panels) | `#f4f7f2` | `#271c17` |
| Clay (controls at rest) | `#ebe3d8` | `#46362c` |
| Glaze (the chosen control, slider fill) | `#1f6150` | `#a5cdbb` |
| **Base** (the steadier part; only the floor and the limit on cuts hold) | cobalt `#23479a` | `#7ea2ec` |
| **Bonus** (the part that flexes) | honey `#b4741a` | `#e3ab45` |
| The bonus fell to nothing in some year | taupe `#7c7268`, with a mark or a word | `#a5978a` |
| Bad case, warnings, failures | oxblood `#a0321f`, always with a cross or a word | `#f08a6c` |
| Comparison strategies (4% rule and others) | violet `#75567c` | `#c3a0cb` |
| Floor line | ink, dashed | ink, dashed |
| Focus ring | `#0b57c9` | `#8fc0ff` |

The dark theme is its own glaze and not the light one turned down: the ground is nearly black iron,
the slabs are brown, and the glaze on a chosen control is pale instead of deep.

Every colour pair used for text must pass WCAG AA (4.5:1), and the edge or the mark of every control
3:1; never rely on colour alone (the floor is dashed, failures carry a cross and a word).

Type: one family, **Commissioner** (variable), served from this site. Headings use its flare axis
(`'FLAR' 100`), which gives the strokes a cut, tapered end; everything else is the plain cut.

- Numbers in tables, inputs and charts use `font-variant-numeric: tabular-nums lining-nums`. The two
  large answers use proportional figures.
- Line length at most about 70 characters.

Movement is short and only answers the hand: tiles swell under the pointer, the chosen one lifts, and
sorting slides them to their new places. All of it is switched off by `prefers-reduced-motion`.

Light and dark follow the system setting, with a manual switch remembered in local storage.

## Layout

One column in the normal flow of the page (D43). Nothing scrolls on its own beside or inside it. From
the top:

1. **Header strip.** Site name, the three pages, the saved-plans menu, colours.
2. **The setup.** The strategy, as a row of choices with one line about the chosen one, then the two
   or three amounts that matter most to it: portfolio, age, and the floor (VISTA) or the
   starting rate (fixed, Vanguard, Guyton-Klinger). "January check-in" is a link here, for Base &
   Bonus only, and its panel opens directly under the setup.
3. **Assumptions**, closed on every screen, with its main settings on one line. Open, its groups sit
   in two fixed columns.
4. **The answer.** Two figures side by side: the percentage of start years that succeeded, with
   the count, the number that failed and what success means under it (D48, D51), then what could be spent this year and its short facts. Under
   them, one line on when the money ran out or, with no failures, the lowest single year; then the
   balance left and the caveat. A status line appears only when something is unusual. Rounded to the
   nearest $100. Changing a strategy or a slider moves nothing (D49).
5. **The picture.** Yearly spending had the plan started in a past year, and under it history as a
   slider, the rack: one tile per start year, taller for a better market to retire into, coloured by
   how the strategy did. The worst and best start years are named above their tiles and can be clicked.
   A switch puts the tiles in time order or from worst to best; dragging, the arrows and Play follow it.
6. **Panels**, one open at a time: Spending, Portfolio, Bad years, Compare strategies, The working
   (VISTA only), Limits, Save and share. Each has a question as heading and its own address
   (`#limits` opens its panel). In a section: one sentence, the picture, one line of caveat, then
   closed disclosures. Nothing needed to avoid misreading a result is only behind a disclosure (D42).
7. **Footer.** Disclaimer, version number with a link to the change log, data credits and licences,
   source code link, "nothing you type leaves this device".

Base and bonus, and the cobalt and honey split, appear only when that strategy is chosen; the others are
drawn in the comparison violet. What the strategy is and how it compares is on its own page, `/vista/`.

On a phone the order is the same. While the answer is out of sight, a bar pinned to the bottom keeps
the year's number and a small copy of the picture, so a dragged slider always moves something visible.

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
  is a thin line in the base colour. The 4% rule is a violet line.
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
