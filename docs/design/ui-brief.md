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

The page is the faceplate of one well-made instrument: an enamelled case in pale blue-green, with
keys, faders, a tuning scale and recessed windows set into it. It is flat and calm until you operate
it, and then every part answers the hand.

**One light, from above, and one rule: raised things can be pressed, recessed things show a value.**
Nothing else may have a shadow. Headings, sentences and captions are printed straight on the case.
No wood, leather, screws, chrome, glass blur or texture, and no raised card that cannot be pressed
(the plates that hold the assumptions, the January check-in and the menu are the lid of something
that opens).

| Part | How it is made |
| --- | --- |
| Key (buttons, strategies, tabs) | Pale cap with a lit top edge and a 3px side wall. Hover: brighter, and it gives 1px. Pressed: down 3px, in shade. Disabled: flush with the case, outline only. |
| The strategy chosen | Its key stays down and turns dark (in the dark theme, pale and lit). Weight never changes, so widths never move. |
| Fader (sliders) | A cap with a centre line, in a dark groove, over engraved graduations at real values (`steps.ts`). |
| Start-year history | A tuning scale: graduations under the bars, a clear cursor with a hairline, and a grip that carries the year. Worst and Best are small flag keys above it. |
| Window (answers, charts, inputs, tables) | Cut into the case: shade along the inner top edge, light on the lower lip. |
| Tabs | The window of the open panel runs up into its tab; the other tabs stay raised. |
| Two- or three-way choice | One cap in a slot, over the option chosen. |
| Colours switch | A small three-position knob. |
| Tick box | A small window; ticked, it is filled like a key that is on. |

Keyboard focus is a 3px blue ring on every control. Movement takes 0.2s at most and is switched off for
`prefers-reduced-motion`. Shadows are built only from the tokens `--raised`, `--raised-hover`,
`--raised-low`, `--down` and `--recess` in `src/app.css`; do not write new ones in a component.

Dark is the same instrument with the lights down, not an inversion: the case goes deep green, the
windows go nearly black, the light from above dims, and a key that is on is lit.

Colour carries meaning in everything that shows a figure:

| Role | Light | Dark |
| --- | --- | --- |
| Case (page background) | `#b3cbbe` | `#24372f` |
| Plate (assumptions, check-in, menu) | `#c6d9ce` | `#2c4239` |
| Window | `#f2f6f1` | `#111c18` |
| Key cap | `#e0ebe4` | `#3b5449` |
| Key that is on | `#17382d` | `#cfe6da` |
| Ink | `#11241c` | `#eaf3ee` |
| Muted ink | `#384d43` | `#b3c6bc` |
| Edges of controls | `#54695f` | `#7f978b` |
| **Base** (the steadier part; only the floor and the limit on cuts hold) | petrol blue `#14597f` | `#64b0d8` |
| **Bonus** (the part that flexes) | orange `#c86a10` | `#f0a14c` |
| Floor line | ink, dashed | ink, dashed |
| Bad case, warnings, failures | crimson `#9e1434` | `#ff8d9c` |
| Comparison rules (4% rule and others) | graphite `#69766f` | `#a3b0aa` |
| Focus ring | `#0a4fc4` | `#9ccbff` |

Base is always blue and bonus is always orange, everywhere: the split meter, the replay bars, the
legend swatches, the print page. A reader who learns the two colours at the top can read every chart.
Text passes 4.5:1 and control edges and chart marks 3:1, in both themes. Never rely on colour alone:
the floor is dashed, and failures carry a cross and a word.

Type: **Barlow** (400, 500, 600) for everything, bundled with the build; no font service. Its plain
engineered figures suit a scale and a readout. Size and weight make the order; there is no second
family and no capitals with wide tracking. Numbers in tables, inputs and charts use
`font-variant-numeric: tabular-nums lining-nums`. Line length is at most about 70 characters.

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
   slider: one small bar per start year, taller for a better market to retire into, coloured by
   how the strategy did. The worst and best start years are named above their bars and can be clicked.
   A switch puts the bars in time order or from worst to best; dragging, the arrows and Play follow it.
6. **Panels**, one open at a time: Spending, Portfolio, Bad years, Compare strategies, The working
   (VISTA only), Limits, Save and share. Each has a question as heading and its own address
   (`#limits` opens its panel). In a section: one sentence, the picture, one line of caveat, then
   closed disclosures. Nothing needed to avoid misreading a result is only behind a disclosure (D42).
7. **Footer.** Disclaimer, version number with a link to the change log, data credits and licences,
   source code link, "nothing you type leaves this device".

Base and bonus, and the blue/orange split, appear only when that strategy is chosen; the others are
drawn in graphite. What the strategy is and how it compares is on its own page, `/vista/`.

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
  is a thin blue line. The 4% rule is a graphite line.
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
