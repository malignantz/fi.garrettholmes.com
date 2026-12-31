# Withdrawal calculator: build plan

Dec 31, 2026 · Garrett Holmes. The plan as written before the build; kept unchanged. What was changed
and why is in `2026-12-31-plan-assessment.md`.

## Summary

Build a free, static, no-login web calculator that takes a portfolio, an age and a few assumptions and returns this year’s spending under the combined rule, a range of projected future spending, and a comparison with the standard rules.

The recommended first version is small: one page, a tested calculation engine that runs in the browser, US-plus-international stock history for backtests, and Social Security calculated from a pasted earnings record or typed as a monthly benefit.

The site is free, ad-free and non-commercial, with open-source code. Version 1 ships the combined rule only, a single tax-rate field and an optional second person. A full sandbox of switchable rules follows as version 2.

On the default return: 5-6% real is too high for a planning default. The rule’s own valuation-based rate is about 4.0% at current readings, and that should be the default, with history shown as a range and not as the expected path.

## Decisions

| Topic | Decision |
| --- | --- |
| Commercial use | None. No ads, affiliate links or paid tier, so the international dataset can be used under its licence |
| Scope | Version 1 ships the combined rule with floor, tilt and shock switches; a full sandbox is planned as version 2 |
| Saved plans | Users can save and reload their inputs without an account |
| Interface | Clearer than FI Calc: one answer first, detail on request |
| Taxes | One effective tax-rate field; results shown before and after tax |
| Couples | Optional second person with their own age and Social Security record |
| Code | Engine and site both open source |
| Social Security | Calculated from a pasted earnings record, with typed entry as the quick path |

Still open, with the default the plan assumes:

- [ ] Shock rule: backtest the refinement first and ship whichever version the numbers support
- [ ] Readers outside the US: US Social Security plus a generic “other income” row
- [ ] Monsoon.fyi budget-to-destination panel: after version 1
- [ ] Name and domain

## Landscape

No free tool combines a valuation-aware annuity formula, a hard floor with a base and bonus split, and a crash rule. The closest in method is TPAW Planner; the closest in format are FI Calc and cFIREsim.

| Tool | Method | What it covers | Gap this site fills |
| --- | --- | --- | --- |
| [TPAW Planner](https://tpawplanner.com/) | Amortisation of total wealth, including future income | Variable spending that cannot run out; essential and discretionary spending | No valuation-based return blend, no shock rule; asset allocation advice is part of the method |
| [FI Calc](https://ficalc.app) | Historical cohorts, US data from 1871 | Many withdrawal strategies, CSV export | No Monte Carlo, no taxes, US only, no floor-plus-bonus view |
| [cFIREsim](https://www.cfiresim.com/) | Historical cohorts, US data from 1871 | Social Security phases, strategy comparison, open source | Dated interface, US only |
| Bogleheads VPW sheet | Age-based percentage table | Simple annual percentage | Spreadsheet only; no floor, no valuation input |
| [ProjectionLab](https://projectionlab.com/) | Monte Carlo and historical | Full plan, taxes, flex-spending rules; premium $129 a year | Paid for full use; rules are user-built, not a tested package |
| [Boldin](https://www.boldin.com/) | Monte Carlo, full plan | Taxes, Roth conversions, Social Security; PlannerPlus $144 a year | Account required; withdrawal rule is secondary |

TPAW details are from general knowledge; its page would not load for checking. Prices and features for the others are from 2026 reviews listed under Sources.

Positioning: a single-purpose rule calculator, not a full planner. People who need tax and account modelling should be pointed to ProjectionLab or Boldin.

## Inputs and defaults

The page should load with a complete, sensible answer and need only two edits (portfolio and age) to be useful. With the defaults below, a 40-year-old with $1,000,000 gets about $47,000 a year in total: $30,000 base plus $17,000 bonus.

| Input | Default | Reason |
| --- | --- | --- |
| Portfolio | $1,000,000 | Round number; everything scales with it |
| Age | 40 | Target audience is early retirees |
| Plan-to age | 100 | Gives a 60-year horizon; minimum 10 years remaining |
| Stock mix | 60% US, 40% ex-US, 100% stocks | The mix that was backtested |
| US CAPE and ex-US CAPE | Latest values, pre-filled and dated | About 39.8 (US, Feb 2026) and 21.5 (ex-US, Aug 2026); the site must show the as-of date |
| Assumed real return | Calculated: about 4.0% | Average of 4.5% and a valuation-based figure; user can override |
| Floor (base) | 3% of starting portfolio, shown in dollars | Highest floor with no failures in the 81 tested start years |
| Lifetime tilt | 100%, with 105% as an option | 100/105/110% all passed at a 3% floor |
| Base growth | 4% a year while base is under two-thirds of total | As tested |
| Shock rule | On | Bunker year after a 20% calendar-year fall |
| Social Security | $1,800 a month at 67, 80% counted | See the Social Security section |
| Other income | None; add rows with amount, start age, end age | Rental, pension, part-time work |
| Fees | 0.10% a year | Deducted from returns |
| Last year’s return and peak balance | Blank in first year | Needed for the shock rule and buffer check in later years |

### The return default

A 5-6% real default is too high. Three reference points:

- US stocks returned 6.6% real from 1900 to 2025 ([UBS Yearbook 2026 coverage](https://www.familywealthreport.com/archive/207071/equities-top-performing-liquid-asset-ubs-yearbook)). The US was the century’s standout, so this is an upper bound for planning.
- The 60/40 US and ex-US stock series used in the backtests returned 6.7% real from 1880 to 2020, from surviving developed countries only.
- AQR’s medium-term estimate for a global stock and bond portfolio is 3.4% real, against a long-run US average near 5% ([AQR, January 2026](https://www.aqr.com/insights/research/alternative-thinking/2026-capital-market-assumptions-for-major-asset-classes?aqrPDF=1)).

The rule’s blended figure of about 4.0% sits between today’s valuations and history. Because the rule recalculates every year, a low assumption costs little: if returns come in higher, spending rises later. A high assumption front-loads spending that cannot be taken back.

Show the override as a slider from 2% to 6% with the calculated value marked. At a 4.0% assumed return, the first-year rate is 4.2% of total wealth with 60 years remaining and 5.5% with 30.

## Outputs

The first screen answers one question: how much to spend this year. Everything else sits below it.

**This year**

- Total spending, split into base and bonus, per year and per month
- Portfolio withdrawal after outside income, and that withdrawal as a percentage of the portfolio
- Assumed return and how it was built from the two CAPE inputs
- Status line: normal year, shock year (base only), or recovery year
- Buffer check: whether stocks are more than 10% below peak, so the T-bill buffer should be spent

**Projected spending**

- A chart of spending by age in today’s dollars: 10th, 50th and 90th percentile bands from the historical start years, with the floor drawn as a line
- A second line for “returns equal the assumed rate”, because the historical median (6.7% real) is rosier than the planning rate (4.0%)
- Decade averages for the 40s, 50s, 60s and later, in the bad case and the median case
- Portfolio balance by age on the same percentiles, and the balance left at the plan-to age

**Risk**

- Start years in which spending would have fallen to the floor, and for how long
- Start years in which the floor could not be paid (the definition of failure for this rule)
- Largest one-year cut and number of shock years
- A named-year picker: replay 1929, 1966, 2000 or any start year, year by year

**Comparison**

- The same inputs run through fixed 4%, Vanguard Dynamic, Guyton-Klinger and VPW: first-decade spending, lowest year, worst cut, balance at the end

**Take-away**

- A one-page printable summary for the year, a CSV of the year-by-year paths, and a link that reproduces the inputs

## Saved plans and interface

Saving works without accounts: plans are stored in the browser and can be exported as a file.

- Named plans (“Base case”, “Sell the rental”) kept in browser storage, with duplicate, rename and delete
- Export and import as a small JSON file, so a plan survives a cleared browser or moves between devices
- A shareable link that carries the inputs in the URL fragment; the pasted earnings record is excluded
- Each saved plan keeps a yearly log (balance, return, base, total), which is what January mode reads the next year
- A plain notice that data lives only on the user’s device

Interface rules, set against what makes FI Calc hard to read:

- One number first. The top of the page is this year’s spending in large type, with base and bonus beneath it.
- Two inputs visible by default (portfolio, age). Everything else sits in labelled groups that open on demand and show their current value when closed.
- Results update as inputs change. No “run” button, no separate results page.
- Every term has a one-line explanation beside it; no jargon without one.
- One chart per question, each with a sentence stating what it shows.
- Compare two saved plans side by side.

### Version 2 sandbox

The engine should be built for this from the start: each rule is a function with the same inputs and outputs, and the combined rule is a set of components (return estimate, horizon, floor, base and bonus, shock, collar, guardrails) that can be switched individually. Version 1 exposes three switches; version 2 exposes all of them and lets users add any standard rule to the comparison.

## Calculation engine

The engine is a small set of pure functions with no user interface, so the same code drives the page, the tests and any later spreadsheet export.

### The rule

1. Assumed return r = average of 4.5% and (1.75% + half the earnings yield), with the second term held between 3% and 7%. Earnings yield is 1 divided by CAPE, weighted by the stock mix.
2. Years left N = plan-to age minus age, minimum 10.
3. Total wealth = portfolio + present value of future income at rate r.
4. Annual total = wealth × payment factor × tilt, where the factor is the start-of-year annuity payment below.
5. Base starts at the floor and grows 4% a year while it stays under two-thirds of the total. Bonus = total minus base.
6. If the total falls below the base, the base is cut, never below the floor.
7. After a calendar-year fall of 20% or more, spend base only for 12 months. After 30% or more, base for 12 months and halfway back the year after.
8. Portfolio withdrawal = total minus that year’s outside income.

```
factor = r / ((1 - (1 + r)^-N) × (1 + r))
```

### Simulation methods

| Method | Version | Purpose | Limit |
| --- | --- | --- | --- |
| Historical start years | 1 | Replays every start year from 1881; matches the backtests already run | 81 sixty-year windows overlap heavily, so they hold only two or three independent histories |
| Return haircut slider | 1 | Subtracts 0-2 points from every year’s return | Crude, but answers “what if the future is worse” |
| Fixed-return path | 1 | Shows spending if returns equal r every year | No volatility |
| Block bootstrap | 2 | Thousands of paths from 5-10 year blocks of history | CAPE must be rebuilt along each path |

The rule reads CAPE every year, so random paths need a valuation model, which ordinary Monte Carlo tools lack. The workable approach is to resample real return and real earnings growth together and rebuild CAPE from the simulated price and a ten-year earnings average. That is version 2 work.

### Data and licensing

| Data | Source | Terms | Consequence |
| --- | --- | --- | --- |
| US returns, CPI, CAPE from 1871 | Robert Shiller’s online data | Freely published; cite the source | Safe for any version of the site |
| 16-country returns, CPI, exchange rates, 1870-2020 | [JST Macrohistory Database, release 6](https://www.macrohistory.net/database/) | CC BY-NC-SA 4.0: non-commercial, attribution, share-alike | Fits this site, which is free and non-commercial; attribution and the same licence on derived data are required |
| Current ex-US CAPE | [Siblis Research free pages](https://siblisresearch.com/data/global-markets-ex-us/) | Reusable with attribution and a link | Pre-fill by hand each quarter; link to the source |
| Current US CAPE | Shiller’s monthly file | As above | Refresh with a small script |

The JST series ends in 2020 and uses US CAPE as the valuation signal for the whole mix. Both limits belong on the methodology page.

Ship the data as one static JSON file of annual rows. About 150 years of five or six series is well under 50 KB.

## Social Security

The site should calculate the benefit from a pasted earnings record, the way [ssa.tools](https://ssa.tools/) does, and convert it to a present value inside the rule. Typing a known monthly benefit stays available as the quick path.

### Three ways in

| Entry | What the user does | Accuracy |
| --- | --- | --- |
| Paste earnings record | Copies the earnings table from their ssa.gov account and pastes it | Best; uses actual history with zero earnings after the retirement age entered |
| Quick estimate | Enters years worked and typical salary | Rough; fine for a first look |
| Known benefit | Types the monthly amount at full retirement age | Exact if the figure already assumes no further work |

The statement figure on ssa.gov assumes work continues to full retirement age. For someone stopping at 40 it overstates the benefit, which is the main reason to calculate it here.

### The calculation

1. Parse the pasted text into year and taxed Social Security earnings. Accept the ssa.gov table, two spreadsheet columns, and plain “year amount” lines.
2. Show the parsed table for the user to confirm and edit. Add future working years if any, at a salary they enter.
3. Cap each year at that year’s taxable maximum, then index it by the national average wage index.
4. Take the highest 35 years, counting missing years as zero. Divide the total by 420 months to get average indexed monthly earnings.
5. Apply the benefit formula: 90% up to the first bend point, 32% between the two, 15% above. For 2026 the bend points are $1,286 and $7,749 ([SSA](https://www.ssa.gov/OACT/cola/piaformula.html)); 2027 figures are reported as $1,340 and $8,077.
6. Adjust for claiming age: reduced before full retirement age (67 for anyone born in 1960 or later), increased up to age 70.
7. Apply the haircut, then discount each year’s benefit at rate r to get the present value added to total wealth.

For a 40-year-old the real bend points will be set in the year they turn 62. The standard shortcut, which this site should use and state, is to treat the person as turning 62 today. That gives an answer in today’s wage-adjusted dollars.

### Defaults

- $1,800 a month at 67. This is roughly what 18 years at $80,000 produces under the 2026 formula.
- 80% counted. The 2026 Trustees report projects 83% of scheduled benefits payable once the combined trust funds run down in 2034, and 78% for the retirement fund alone from late 2032 ([SSA summary](https://www.ssa.gov/oact/trsum/)).
- Effect at the defaults: present value of about $114,000, which lifts first-year spending on $1,000,000 from $42,300 to $47,100.

### Build notes

- All parsing and arithmetic run in the browser. The earnings record is never sent anywhere and never placed in the shareable link; only the resulting monthly benefit is.
- The wage index, taxable maximum and bend point tables are public SSA data and change every October. Keep them in one dated file with a yearly update task.
- SSA publishes the source of its own detailed calculator and states it is not copyrighted, so it can serve as the reference. Test the site against SSA’s published worked examples and against ssa.tools for the same records.
- ssa.tools publishes its code; check its licence before reusing any of it, or link to it for people who want claiming-age analysis.
- Version 2: spousal benefit (up to half the higher earner’s amount), survivor benefit, and a claiming-age comparison at 62, 67 and 70.

## Things that are easy to miss

**Money the rule does not see**

- Taxes. Output is pre-tax spending. A $47,000 total is not $47,000 of groceries and rent. Version 1 needs at least one effective-rate field and a clear label.
- Health insurance before 65. ACA subsidies depend on taxable income, so the withdrawal mix changes the real cost. Out of scope for the engine, but the page should say so.
- Access before 59½. The rule treats the portfolio as one pot. Penalty-free access to retirement accounts is a separate plan.
- Fund fees and any adviser fee. A 0.5% fee is one-eighth of a 4% return.
- Home equity, mortgage payoff dates and one-off costs (car, roof, wedding). Offer dated one-off rows, positive or negative.
- Long-term care late in life. The rule spends down to zero at the plan-to age; some people will want a reserve.

**People**

- Couples: two ages, two benefit records, and the plan should run to the younger person’s plan-to age.
- Lower spending by a survivor, and the smaller Social Security cheque after the first death.
- Readers outside the US: currency, no Social Security, different inflation.

**Model honesty**

- The backtest is 100% stocks. Anyone holding bonds needs either a bond series in the engine or a plain warning that results do not apply.
- The data covers countries that stayed investable. Russia in 1917 and China in 1949 are absent.
- No fees, taxes or trading costs in the historical runs.
- The shock rule produced one-year cuts of up to 65% in rich start years. The tool must show that number, not hide it.
- The year-two problem: the rule needs last year’s base, last year’s return and the peak balance. The page needs a “returning user” path, not only a first-year path.
- Stale defaults. CAPE moves; a pre-filled value from six months ago changes the answer. Date it on screen.

**Site basics**

- Privacy: no accounts, no server storage, no analytics that record URLs. FI Calc’s own notes say its analytics can receive URLs containing saved inputs; keep inputs in the URL fragment so they never reach a server.
- Works on a phone, with keyboard and screen reader access to every input and a table alternative for each chart.
- A methodology page with the formula, data sources, licence notices and every limit listed above.
- A plain disclaimer: educational tool, not personal advice.

## Suggestions

Ranked by value for effort.

1. **Two modes.** “Explore” for someone testing the idea, and “January” for a returning user: enter the new balance, last year’s return and last year’s base, get this year’s numbers. The second mode is what makes people come back each year.
2. **Floor solver.** Instead of asking for a floor, offer “find the highest floor that never failed” and its reverse, “portfolio needed for a floor of $X”. This is the question most people arrive with.
3. **Replay a bad start.** One click to walk through a 1929, 1966 or 10th-percentile start year by year, showing base, bonus and balance. A worked bad case teaches the rule faster than any chart of percentiles.
4. **Side-by-side with the 4% rule.** Most visitors know only that rule. Show both on the same chart by default.
5. **Plain-language year summary.** One generated paragraph: “Spend $47,100 this year: $30,000 base, $17,100 bonus. Withdraw $47,100, or 4.7% of the portfolio.”
6. **Calendar reminder.** A downloadable calendar file for the first week of January. It needs no server and no email address.
7. **Sensitivity strip.** Small readouts of how the answer moves with CAPE at 25 or 45, plan-to age 95 or 105, and Social Security counted at 0%, 80% or 100%.
8. **Published test suite.** Post the engine’s test cases and the Python backtest they were checked against. For a money tool from an unknown author, this is the credibility.
9. **Budget-to-destination panel.** Feed the monthly figure into Monsoon.fyi’s cost data to show where the base and the full budget each cover living costs. No other calculator has this.
10. **Embeddable widget and spreadsheet export.** A small embed for forum posts and an export of the January worksheet with live formulas.

Before launch, finish the open research items, because the site will present them as tested: the shock-rule refinement, a late-life bond glide, and a blended global CAPE in place of US CAPE.

## Tech stack

A static site with all calculation in the browser. No server, database or login, so hosting is free and there is no personal data to protect.

| Layer | Choice | Reason |
| --- | --- | --- |
| Engine | TypeScript package of pure functions, no dependencies | Testable alone; reusable in a spreadsheet export or command-line check |
| Simulation | Runs in a Web Worker | 81 start years is instant; thousands of bootstrap paths should not freeze the page |
| Interface | Svelte or Preact with Vite | Small bundle; form-heavy page with live recalculation |
| Charts | Hand-built SVG or a light library such as uPlot or Observable Plot | Percentile bands and a floor line are simple shapes |
| State | URL fragment plus optional local storage | Shareable links; nothing sent to a server |
| Data | One static JSON file for returns, one for Social Security tables | Updated by script once a year |
| Hosting | Cloudflare static hosting | Already in use; free at this size |
| Tests | Vitest, with expected values exported from the Python backtest | Guards against drift between the two implementations |
| Build and deploy | GitHub Actions on push | Tests must pass before deploy |

The Python scripts (gen.py, cmp.py) stay as the reference implementation. A third script exports year-by-year paths for a dozen start years and settings; the TypeScript engine must reproduce them to the dollar.

## Build phases

Each phase ends with something usable. Effort figures are rough estimates for one developer working with an AI coding assistant.

1. **Research close-out (2-3 days).** Backtest the shock-rule refinement, a bond allocation and the blended CAPE signal. Freeze the rule as version 1.0 and write it down.
2. **Engine (3-4 days).** Port the rule and the four comparison rules to TypeScript. Export reference paths from Python. Reach an exact match in tests.
3. **Minimum page (3-4 days).** Inputs, this-year result, projected spending chart, methodology page, disclaimer. Deploy privately.
4. **Social Security (3-4 days).** Earnings paste parser, benefit calculation, claiming-age adjustment, present value, optional second person. Test against SSA’s worked examples.
5. **Risk and comparison views (3-4 days).** Start-year replay, comparison table, floor solver, CSV export, shareable link, saved plans with file export.
6. **Review and launch (2-3 days).** Phone and accessibility pass, a second person checking the numbers, then post to the forum thread with the write-up.
7. **Later.** January mode built on the saved yearly log, the version 2 sandbox, survivor benefits, block bootstrap, Monsoon panel.

Phases 1-6 come to roughly four weeks of part-time work.

### Acceptance tests

- Default inputs (CAPE 39.8 and 21.5) return $42,273 before Social Security and $47,109 with it at 80%.
- A 3% floor never fails across the 81 sixty-year start years; fixed 4% fails in 6.
- The January worksheet, once updated to the final rule, and the site give the same answer for the same inputs.
- A pasted sample earnings record returns the benefit SSA’s own calculator gives, within $1 a month.

## Risks and legal

| Risk | Why it matters | Response |
| --- | --- | --- |
| Data licence | The international data is non-commercial and share-alike | Keep the site free; publish the derived data under the same licence; write to the authors before any monetisation |
| Looking like personal advice | US law separates impersonal publishing from tailored investment advice; calculators sit near that line | Same formula for everyone, no product or fund recommendations, clear disclaimer, no paid one-to-one help attached |
| A calculation error | People may set real spending from the output | Reference tests, public test suite, second reviewer, visible version number and change log |
| Overconfidence in “never failed” | 81 overlapping windows from surviving markets is thin evidence | Say so beside every result; ship the return haircut slider in version 1 |
| Stale inputs | CAPE and Social Security tables age | Dated defaults, yearly update task, warning when data is over a year old |
| Scope creep into a full planner | Taxes and accounts could absorb months | Hold the line at one effective tax rate; link to full planners |

This section is general information, not legal advice. If the site grows or earns money, an hour with a securities lawyer on the adviser question is worth the cost.

## Sources

- [JST Macrohistory Database](https://www.macrohistory.net/database/): licence and coverage, read 31 Dec 2026
- [AQR 2026 capital market assumptions](https://www.aqr.com/insights/research/alternative-thinking/2026-capital-market-assumptions-for-major-asset-classes?aqrPDF=1): expected real returns
- [UBS Global Investment Returns Yearbook 2026, press coverage](https://www.familywealthreport.com/archive/207071/equities-top-performing-liquid-asset-ubs-yearbook): long-run equity returns
- [SSA benefit formula and bend points](https://www.ssa.gov/OACT/cola/piaformula.html)
- [SSA Trustees summary 2026](https://www.ssa.gov/oact/trsum/): payable percentages
- [SSA detailed calculator](https://www.ssa.gov/OACT/anypia/anypia.html): public source code
- [ssa.tools](https://ssa.tools/): earnings paste approach
- [Siblis Research ex-US valuations](https://siblisresearch.com/data/global-markets-ex-us/): current ex-US CAPE
- [SwitchWize calculator comparison](https://www.switchwize.com/learn/best-retirement-calculators-compared-2026) and [Boldin’s review of planners](https://www.boldin.com/retirement/newretirement-vs-best-retirement-planning/): features and prices of existing tools
- [WSGR on calculators and the Advisers Act](https://www.wsgr.com/en/insights/informationor-advice-sec-regulation-of-information-providers-may-expand-to-include-providers-of-innovative-investment-analytics.html): publisher’s exclusion

Only the first two pages were read in full; the rest are from search extracts. Backtest figures come from this project’s own Python runs on Shiller and JST data.
