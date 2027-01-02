# Interface brief

Written 2026-12-31 for the people (and agents) building the pages. The build plan's interface rules
are the contract; this page says how they are met.

## What the page has to do

1. Answer one question first: **how much can I spend this year?** The number is the largest thing on
   the page, with base and bonus under it.
2. Be useful after two edits (portfolio and age), made by dragging or typing. Everything else is pre-filled and sits in labelled
   groups that are closed by default and show their current value while closed.
3. Recalculate as the reader types. No run button, no results page.
4. Show as few words as possible (D57). Terms and method are explained behind a click, next to the
   thing they explain.
5. One chart per question. Each chart has a heading or one short sentence, and a table with the
   same numbers behind a click.
6. Never overstate. Wherever the page says "never failed", it also says how thin that evidence is.

## Who reads it

People planning an early or ordinary retirement, usually arriving from a forum thread. Many know the
4% rule and nothing else. They read on a phone first and come back on a laptop. They are deciding
whether to trust a money tool from an author they do not know, so the page has to look careful:
exact, calm, nothing that sells.

## Look

A well-made instrument you can handle. One light shines from above, and every surface has a fixed
height under it, so what can be touched is plain before it is tried:

| Surface | What it is for | How it is drawn |
| --- | --- | --- |
| Ground | the page itself; text only | flat |
| Sheet | the setup, the picture, the panels, the other pages | light edge on top, one wide soft shadow |
| Well | anything that holds a typed value or that something slides in | sunk: inner shadow along the top, 3:1 edge |
| Cap | anything to press, pick or drag | raised: light top edge, close shadow, 3:1 edge |
| Floating | the saved-plans menu, help, dialogs | the deepest shadow |

A flat thing cannot be pressed. Notices are tinted blocks without a shadow. A cap lifts 1px on hover,
sinks 1px when pressed, and loses its shadow and gets a dashed edge when disabled. Focus is always a
3px ring.

The answer sits on a full-width **plum field**, the page's one large area of colour. Behind the
figures it carries a faint drawing of how kind the market was to each past start year, the same
heights as the start-year bars below. Nothing else is on that field but the answer and its caveat.

Plum also means "on": the chosen strategy, tab, switch, slider and start year. It never describes a
result. The other colours carry meaning and are used for nothing else:

| Role | Light | Dark |
| --- | --- | --- |
| Ground | `#e7e0e8` | `#161018` |
| Sheet (`--paper`) | `#fdfbfd` | `#241b27` |
| Well (`--surface`) | `#f0eaf1` | `#17111a` |
| Cap | `#ffffff` | `#403244` |
| Ink / muted ink | `#26131f` / `#665563` | `#f4edf4` / `#bcaebd` |
| Rules / control edges | `#e2d8e2` / `#8b7787` | `#3a2e3e` / `#8d7b91` |
| Plum field | `#571444` | `#5a1a48` |
| On, chosen (`--accent`) | plum `#86205f` | `#e48fc4` |
| **Base** (the steadier part; only the floor and the limit on cuts hold) | petrol `#0f6c88` | `#55b6d0` |
| **Bonus** (the part that flexes) | amber `#bf7200` | `#f0a93f` |
| Floor line | ink, dashed | ink, dashed |
| Failures and warnings | crimson `#c41f3a` | `#ff7f85` |
| Strategies with no base and bonus, comparisons | indigo `#5560a8` | `#a3abee` |
| Focus ring | `#0a5fd6` | `#8dbbff` |

Base is always petrol and bonus is always amber: the strategy drawings, the answer bar, the charts,
the legends and the print page. Text passes 4.5:1, control edges and chart marks 3:1, on every
surface they are used on. Nothing rests on colour alone: the floor is dashed, a failed year has a
cross over its bar, and a failed start year has a line cut through it.

Each strategy is chosen by a small drawing of what it does: thirty years of spending from a 1929
start. The heights in `src/lib/bench/shapes.ts` are checked against the engine by
`shapes.test.ts`, so they stay true if the rules change.

Corners belong to the kind of object: sheets 18px, trays 14px, caps 10px, wells 8px. No uppercase
labels, no coloured stripe down the side of a block, no icons used as decoration.

Motion is short and physical: the selected cap glides to its new place, bars settle, a pressed cap
goes down. Numbers do not animate. With reduced motion asked for, nothing moves.

Type: two families, both served from this site (bundled with the build; no font service).

- **Familjen Grotesk** (variable) for the large figures and headings.
- **Atkinson Hyperlegible Next** (variable) for everything else.
- All numbers in tables, inputs and charts use `font-variant-numeric: tabular-nums lining-nums`.
- Body text 17px on phones and 18px from 720px wide; line length at most about 70 characters.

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
   short caveat. The full caveat and the margin are in "What this rests on". A status line appears only when something is unusual. Rounded to the
   nearest $100. Changing a strategy or a slider moves nothing (D49).
5. **Every past retirement, compared** (D57). All five strategies over every start year: success,
   median and average year, lifetime total, lowest year, largest cut and balance left at death, as
   median, poor (1 in 10) or worst. Each row also chooses that strategy.
6. **The picture.** Yearly spending had the plan started in a past year, and under it history as a
   slider: one small bar per start year, taller for a better market to retire into, coloured by
   how the strategy did. The worst and best start years are named above their bars and can be clicked.
   A switch puts the bars in time order or from worst to best; dragging, the arrows and Play follow it.
7. **Panels**, one open at a time: Spending, Portfolio, Bad years, Compare strategies, The working
   (VISTA only), Limits, Save and share. Each has a question as heading and its own address
   (`#limits` opens its panel). In a section: at most one sentence, the picture, one line of caveat, then
   closed disclosures. Nothing needed to avoid misreading a result is only behind a disclosure (D42).
8. **Footer.** One line: nothing typed leaves the device, not advice, and the methodology link.
   Credits, licences, versions and source are in one disclosure.

The methodology page is a list of closed sections. A link to any anchor opens its section, and
printing opens them all.

Base and bonus, and the petrol/amber split, appear only when that strategy is chosen; the others are
drawn in indigo. What the strategy is and how it compares is on its own page, `/vista/`.

On a phone the order is the same. While the answer is out of sight, a bar pinned to the bottom keeps
the year's number and a small copy of the picture, so a dragged slider always moves something visible.

## Inputs

- Money fields accept `1000000`, `1,000,000`, `$1m`, `1.2m`, `850k`; they format on blur and never
  move the cursor while typing. Percent fields accept `4` or `4%`. Age fields are whole numbers.
- Every field has a visible label, an explanation behind a "?" where it needs one, a sensible `inputmode`, and a stated range. Out-of-range values are
  clamped by the plan sanitiser and the field says what happened; nothing ever shows `NaN`.
- Sliders (return override, haircut) always have a number field beside them.
- Pre-filled market values (the two CAPEs, last year's inflation) show their as-of date and source,
  and a warning when the date is more than a year old.
- Switches say what they do in words ("Spend the base only in the year after a 20% fall").

## Charts

Hand-built SVG, no chart library. Shared rules:

- A heading or short sentence above each chart says what it shows; a `<details>` under it holds the same data as a
  table. The SVG has `role="img"` and a label that states the main result in words.
- Money on the y-axis in today's dollars, starting at zero. Age on the x-axis, with the calendar
  year shown in the readout.
- Hovering, touching or arrowing along the chart shows a readout for that age. The readout is plain
  text outside the SVG so screen readers get it too.
- Bands are the 10th to 90th percentile of the historical start years, with the median as a line.
  The legend calls the band "Middle 80% of start years".
- The floor is a dashed ink line, labelled on the chart. The "returns equal the assumed rate" path
  is a thin petrol line. The 4% rule is an indigo line.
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
