# Interface brief

Written 2026-12-31 for the people (and agents) building the pages. The build plan's interface rules
are the contract; this page says how they are met.

## What the page has to do

1. Answer one question first: **how much can I spend this year?** The number is the largest thing on
   the page, with base and bonus under it.
2. Be useful after two edits (portfolio and age). Everything else is pre-filled and sits in labelled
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
generous type, very little chrome. No gradients, no drop-shadow cards, no icons used as decoration.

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

One page, with one group of results on screen at a time (D40). From the top:

1. **Header strip.** Site name, a two-way switch (Explore / January check-in), the saved-plans menu,
   a link to the methodology page.
2. **The answer.** A sentence with the two inputs inside it, then the number:

   > With **[$1,000,000]** at age **[40]**, you could spend
   > **$46,400** this year.
   > $30,000 base + $16,400 bonus · $3,870 a month · withdraw $46,400, which is 4.6% of the portfolio

   Under it: a single horizontal bar split pine/amber in proportion, with one line that names the two
   parts. Beside it (under it on phones): the status line (normal year, shock year, recovery year),
   the after-tax figure when a tax rate is set, one sentence of caution with a link to the limits,
   and one line on units. What could change the figure, and how to type into the sentence, are
   behind one disclosure. The hero figure is rounded to the nearest $100; exact dollars are in the
   working.
3. **January check-in**, in that mode only: the fields that change this year's figure first, then
   the yearly log, whose fields only record.
4. **Assumptions** (left column from 960px wide, sticky; a stack under the answer on phones): the
   closed groups. Each closed group is a label with its current value on the line under it, for
   example "Social Security" and "$1,800 a month from 67, counted at 80%".
5. **Results** (right column): a row of five links, and under it the chosen group. Each group answers
   one thing a reader asks; each section in it has a question as its heading.

   | Link | Sections | Ids |
   | --- | --- | --- |
   | Years ahead (shown first) | What might spending look like over the years? What happens to the portfolio? | `projection`, `balance` |
   | Past record | How bad did it get in the past? Replay one start year | `risk`, `replay` |
   | Compare strategies | How do the strategies compare? (one start year, one strategy, or a summary) | `compare` |
   | What moves it | What moves the answer? What floor can this plan carry? | `sensitivity`, `floor-solver` |
   | Working and limits | How was this worked out? What this page does not see. Take it with you | `working`, `limits`, `take-away` |

6. **Footer.** Disclaimer, version number with a link to the change log, data credits and licences,
   source code link, "nothing you type leaves this device".

On a phone the answer comes first, then the assumptions (closed, so about eight lines), then the
results. A compact bar with the year's number stays pinned to the top once the answer scrolls away.

Rules for the results:

- **The address chooses the group.** The links are real links to a section's id. A link to any id
  brings up the group it is in, opens the disclosures around it and lands on its heading, so links
  from other pages, the back button and "replay this year" all work. To move a section, move its tag
  in `src/App.svelte`; the list of groups is in `src/lib/views/views.svelte.ts`.
- **Every group stays in the page** (`hidden="until-found"`), so find-in-page reaches it in browsers
  that support that. Printing uses its own one-page summary.
- **In a section, in this order:** the question, a sentence with the answer, the picture or figures,
  one line of caveat, then closed disclosures for how to read it, detail and the table of the same
  numbers. Anything a reader needs to avoid misreading a result stays outside the disclosures.
- **The caveat is said in full once per group** that shows a past-record figure and in short beside
  each "none of 81". It is never only behind a disclosure.

## Inputs

- Money fields accept `1000000`, `1,000,000`, `$1m`, `1.2m`, `850k`; they format on blur and never
  move the cursor while typing. Percent fields accept `4` or `4%`. Age fields are whole numbers.
- Every field has a visible label, a one-line explanation behind a "?" disclosure, a sensible `inputmode`, and a stated range. Out-of-range values are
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
