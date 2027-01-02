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

A long view. The default strategy is called VISTA, and a plan is a long look ahead over ground that
others have crossed before. The place is Trail Ridge in Rocky Mountain National Park, looking west
over Forest Canyon to the Continental Divide. Light mode is nine in the morning in clear haze; dark
mode is blue hour, after the sun has gone. The palette comes from what is there: haze and rock,
lake blue, map lichen, the red leaves of avens, moss campion.

One rule decides how anything new is drawn: **what you look at is far, what you touch is near.**

- **Far:** the sky, and the picture on it. The answer stands straight on the sky. Behind the chosen
  year the range of all start years recedes as hills, paler the further off: the 90th percentile,
  then the median, then the 10th. The hills are the data on the same axes as the bars, with crisp
  crest lines. Never draw a hill, a cloud or a ridge that is not a number.
- **Near:** sheets (`.sheet`) with a lit top edge and a shadow. The setup lies on top, Assumptions
  is tucked under it, and the picker and the open panel are sheets too. A sheet that lies over
  another, such as the plans menu, uses `--surface-over`.

Light always comes from above (`--lift-*` and `--sink` in `src/app.css`). Hover lifts, press sinks.

| Control | Form |
| --- | --- |
| Strategy and other one-of-several choices | raised stone in a hollow; the chosen one is dark and near |
| Button | raised stone; primary is `--near`; disabled lies flat with a dashed edge |
| Number field | hollow, pressed into the sheet, large figures |
| Slider | hollow groove, filled up to a round raised thumb |
| Tick box, switch | hollow that a dark stone fills |
| Tabs | sheets behind one another; the open one comes forward and joins its panel |
| Disclosure | round stone with a chevron that turns |
| Start year | the ridge line of start years, with a marker to drag |

Focus is a solid ring in the focus colour on every control, whatever its form.

Colour carries meaning in every chart and is used for nothing else there:

| Role | Light | Dark |
| --- | --- | --- |
| Sky, overhead to horizon | `#c9dbe6` to `#eaf1f4` | `#0f1c28` to `#1d2f3d` |
| Sheet | `#fbfdfd` | `#283d4c` |
| Ink | `#142833` | `#edf4f6` |
| Muted ink | `#47606d` | `#b0c3cd` |
| Control edges | `#607c8b` | `#839aa7` |
| Chosen controls, slider fill | `#1b3f50` | `#bcd3de` |
| Hills, far to near | `#c8d9e3`, `#aec5d1`, `#8dabba` | `#375365`, `#294252`, `#172733` |
| **Base** (the steadier part; only the base and the limit on cuts hold) | lake blue `#17587a` | `#6cb9dc` |
| **Bonus** (the part that flexes) | lichen `#717f0e` | `#c9cf62` |
| Bad case, warnings, failures | avens red `#a82f27` | `#f5988a` |
| Comparison rules (4% rule and others) | campion `#7a4f82` | `#cbaad6` |
| Focus ring | `#0b62c9` | `#8fc4ff` |

Base is always blue and bonus is always lichen, everywhere: the split bar, the picture, the replay
bars, the legend swatches, the print page. A reader who learns the two colours at the top can read
every chart. Text passes WCAG AA (4.5:1) on whatever it lies on, sky included; control edges and
chart marks pass 3:1. Never rely on colour alone: the base line is dashed, and a year not paid in
full is marked with a cross and a word.

Type: two families, both served from this site (bundled with the build; no font service).

- **Mona Sans** (variable, set wide) for the answers and headings. Its tabular zero is slashed, so
  the large figures use proportional numerals.
- **Atkinson Hyperlegible Next** (variable) for everything else.
- Numbers in tables, inputs and charts use `font-variant-numeric: tabular-nums lining-nums`.
- Body text 17px on phones and 18px from 720px wide; line length at most about 70 characters.

Light and dark follow the system setting, with a manual switch remembered in local storage. Print is
always black on white, without shadows or sky.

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
5. **The picture.** Yearly spending had the plan started in a past year, in front of the hills of
   all start years, with its key below it. The axis makes room for the hills and keeps its top while
   years are compared, so bars can be judged against each other (`sceneTop`). Under it, history as a
   slider: one small bar per start year, taller for a better market to retire into, coloured by
   how the strategy did. The worst and best start years are named above their bars and can be clicked.
   A switch puts the bars in time order or from worst to best; dragging, the arrows and Play follow it.
6. **Panels**, one open at a time: Spending, Portfolio, Bad years, Compare strategies, The working
   (VISTA only), Limits, Save and share. Each has a question as heading and its own address
   (`#limits` opens its panel). In a section: one sentence, the picture, one line of caveat, then
   closed disclosures. Nothing needed to avoid misreading a result is only behind a disclosure (D42).
7. **Footer.** Disclaimer, version number with a link to the change log, data credits and licences,
   source code link, "nothing you type leaves this device".

Base and bonus, and their two colours, appear only when that strategy is chosen; the others are
drawn in campion. What the strategy is and how it compares is on its own page, `/vista/`.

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
- The base is a dashed ink line, labelled on the chart. The "returns equal the assumed rate" path
  is a thin line in the base blue. The 4% rule is a campion line.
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
