# Decisions

Numbered, dated, newest at the bottom. A decision that is later reversed stays here and gets a line
saying what replaced it. Reasons for the first batch are in
`docs/plans/2026-12-31-plan-assessment.md`.

## 2026-12-31: scope and process

- **D1. The rule is written down before it is coded.** `docs/spec/rule-v1.md` is the definition.
  Python (`research/`) and TypeScript (`src/engine/`) are written from it separately and must agree to
  the cent on the reference paths in `tests/reference/`.
- **D2. The plan's figures are claims, not facts.** The original scripts were not available. Each
  figure is reproduced or corrected in `docs/research/claims-check.md`.
- **D3. January mode, the floor solver, the replay, the sensitivity strip, the calendar reminder and
  the plain-language summary are in version 1.** The plan listed them as suggestions.
- **D4. The backtest data ends in 2020**, the last year of JST release 6. It is not extended with
  another source.
- **D5. Working name "Base & Bonus"**, held in one constant (`src/lib/site.ts`). The address is
  fi.garrettholmes.com. Garrett may rename it.

## 2026-12-31: the rule

- **D6. Fees come off the assumed return as well as the simulated returns.** The plan took them off
  the simulated returns only.
- **D7. The base grows 4% a year, capped at two-thirds of the year's total, and does not fall unless
  the total falls below it.** If the total falls below the base, the base becomes the larger of the
  total and the floor.
- **D8. A new shock in a recovery year wins.**
- **D9. Spending is withdrawn at the start of the year.** Income that arrives in the current year is
  not discounted.
- **D10. Social Security and other income are simulated at the share that is counted** (80% by
  default), so the replay matches the plan.
- **D11. One-off amounts** count in total wealth and move in or out of the portfolio in their year.
  They are not "spending".
- **D12. A failed year is one in which the floor could not be paid.** "Ran out of money" is reported
  separately, because a plan with no floor cannot fail by the first test.
- **D13. The horizon never drops below 10 years.** So the plan does not empty the portfolio at the
  plan-to age, and the page shows what is left.
- **D14. Two people: the horizon is the longer of the two remaining spans.**
- **D15. The floor default is 3% of the starting portfolio and follows the portfolio field until the
  reader edits the floor.**
- **D16. After-tax spending is the total times (1 − rate).** One effective rate, labelled as a rough
  figure.

## 2026-12-31: comparison rules

- **D17. The rate-based rules (fixed, Vanguard dynamic, Guyton-Klinger) start from one shared rate,**
  4% by default, which the reader can change. Their customary rates differ, and comparing those would
  mostly compare starting rates.
- **D18. Guyton-Klinger follows the 2006 paper:** no cap on the inflation adjustment, the withdrawal
  follows inflation down as well as up, the freeze applies after a losing year, and the cut is
  skipped in the last 15 years. The first draft had the 2004 paper's 6% cap.
- **D19. VPW follows the Bogleheads worksheet (v2.9):** worked out to age 100 whatever the plan-to
  age, and never more than 10% a year. The first draft emptied the portfolio at the plan-to age.
- **D20. Vanguard dynamic spending uses a 5% ceiling and a 2.5% floor** in real terms, from
  "From assets to income" (2016).
- Sources for D17 to D20: `docs/research/comparison-rules.md`.

## 2026-12-31: privacy, hosting, licence

- **D21. No analytics at all, and no request to any other site.** Fonts are served from this site. A
  content security policy in `public/_headers` enforces it. Garrett's other sites have self-hosted
  visitor counts; this one does not.
- **D22. A link holds the inputs only when the reader asks for one,** and only after the `#`, which
  browsers do not send to servers. The address bar is not rewritten as the reader types. A plan
  opened from a link is unsaved until the reader saves it.
- **D23. The pasted earnings record never goes into a link.** It goes into an exported file only when
  the reader ticks a box.
- **D24. Hosting: Cloudflare Workers static assets** on fi.garrettholmes.com (`wrangler.jsonc`), two
  static pages (the calculator and `/methodology/`).
- **D25. Deploy from the build machine** with `npm run deploy`, which runs the checks and tests
  first. GitHub Actions runs the same tests on every push but does not deploy, because that would need
  a Cloudflare API token made by hand.
- **D26. Code: MIT. The returns file: CC BY-NC-SA 4.0,** as the JST licence requires of adapted
  material. Shiller's and Siblis's figures are credited, not relicensed. See `src/data/README.md`.
  AGPL was the alternative for the code; MIT was chosen so the engine is easy to check, port and
  reuse. The data licence is what keeps the whole non-commercial.
- **D27. The hero figure is rounded to the nearest $100.** Exact dollars are in the working below it.

## 2026-12-31: rule version 1.0.0 frozen after the research

The research is in `docs/research/` (B1 to B4 and the claims check); the summary is the last section
of `docs/plans/2026-12-31-plan-assessment.md`. The spec is `docs/spec/rule-v1.md` 1.0.0 and the
changes are in `CHANGELOG.md`.

- **D28. The shock rule is off by default.** On the shipped data it acts after five calendar years
  (1920, 1930, 1931, 1937, 2008). In the default plan it raised the highest floor that never failed
  by $0 (`cliff`) or $100 (`graduated`) and made the largest one-year cut 65.3% or 48.9% instead of
  39.0%. Across 36 situations it never added or, at haircut 0, removed a failing start year, and its
  small gains came from the rebounds after 1931 and 2008. The plan had it on (`cliff`). B1.
- **D29. When the reader switches it on, it is `graduated` on the nominal basis.** The share of the
  bonus paid falls in a straight line from all of it after a 10% fall to none after a 30% fall
  (`1 - (fall - 0.10) / 0.20`); after a fall of 30% or more, half the bonus is paid the year after.
  The brief's decision rule, read literally, picks it, and it has the smallest worst cut of the
  variants that protect as much. `cliff` stays as "All-or-nothing". `half` and `cliff-drawdown` stay
  in the engine for the version 2 sandbox and are not offered; the drawdown gate almost never bites
  (one year of one start year in the default plan). Nominal, because it is what a statement shows
  and the real basis triggered more often without protecting more. D8 still holds: the smaller
  share wins. B1.
- **D30. The valuation signal is kept as it is:** two CAPEs (US and ex-US) for this year's figure,
  the January US CAPE for both halves in the backtest, constants unchanged. An ex-US dividend-yield
  proxy (`blended`) moved the highest floor by $300 at most and forecast worse. A constant estimate
  at the same level did as well on the bad cases but less smoothly, so the page may not say the
  valuation term protects the plan. With December 2026 values the live estimate is 4.04% before
  fees against 3.78% for the tested US-only form. B3.
- **D31. The stock share is a constant, default 100%, with no glide in version 1.** Holding 10-40%
  US bonds made the largest cuts smaller but lowered median lifetime spending by 10-25% and did not
  make the floor more secure; spending a little less in stocks protected the floor better in every
  equal-cost comparison. The two late-life glides did worse than staying in stocks. The engine keeps
  the glide array for the sandbox. B2.
- **D32. No cash buffer, and no buffer check on the page.** Two years of the floor in bills, spent
  when the balance was more than 10% below its peak, moved the highest floor by $300 or less, because
  a retiree's balance is below its peak most of the time. Cash held unspent lowered it by a median of
  $3,100. `bufferCheck` and the January peak balance stay in the engine for compatibility. B4.
- **D33. Guardrails with the collar off compare last year's spending with the target**
  (`c = spendPrev`). The draft compared the target with itself, which made guardrails on their own do
  nothing. Both stay off and unoffered in version 1. Spec question 1.
- **D34. An unpaid cost is not spending.** The shortfall is capped at the year's planned spending,
  so a one-off cost larger than the portfolio cannot make spending negative. A plan with no floor
  therefore cannot fail (D12 holds), and such a year is reported as having run out of money. Spec
  question 16.
- **D35. The ex-US stock series stays GDP-weighted.** It is the usual stand-in for market size when
  capitalisation is missing, and closer to published world ex-US figures (4.85% real for 1900-2020
  against 4.3% from Dimson, Marsh and Staunton, whose sample keeps the failed markets). It makes the
  backtest harsher than the plan's figures: the 60/40 mix returned 6.47% real a year over 1880-2020
  instead of the plan's 6.7%; fixed 4% fails in 13 start years instead of 6; the highest floor that
  never failed (fee 0, the plan's set-up with the `cliff` shock rule) is $31,900 against $36,300 with
  equal weights. `data-construction.md`,
  `claims-check.md`.
- **D36. What the page may say about "never failed".** Only "would have" and "in the past", always
  with its conditions next to it: in the default plan a $30,000 floor on $1,000,000 never failed in
  the 81 overlapping sixty-year start years from 1881 to 1961 with Social Security counted at 80%,
  and would have failed in the 1906 and 1907 start years without it. The highest such floor is
  $31,500, a thin margin; a haircut of 1 point takes it to $26,100. The 81 windows hold only two or
  three independent histories, and the ex-US data keep only markets that survived. The page may not
  say "safe", "guaranteed" or "3% never fails", may not say tilts of 105% or 110% passed (with the
  frozen defaults they fail in 1 and 5 start years), and must show the largest one-year cut (39% in
  the default plan, 65% with the all-or-nothing shock rule). *Updated by D38: 25% in the default plan
  under rule 1.1.0; 39% only when describing the rule without the limit on cuts. The tilt figures
  are unchanged.*
- **D37. The base is never below the floor in a later year either** (refines D7). Found in January
  mode: a base carried from last year below this year's floor (for example after raising the floor,
  or a $2,500,000 portfolio with a $75,000 floor and last year's base of $30,000) stayed below it,
  and the year failed. The later-year base is now at least `F`, as in the first year. Simulated
  paths do not change, because their base starts at `F`. Spec section 7; version stays 1.0.0.

## 2026-12-31: rule version 1.1.0

- **D38. A limit on cuts of 25% a year, on by default, with no cap on rises** (research B5, spec
  section 6). Planned spending may not fall more than 25% below last year's planned spending after
  inflation; the floor still wins upward, the limit never holds spending above the money available
  that year, and the first year pays the plain target. The page lets the reader switch it off or set
  5% to 50%, with a warning below 10%; it never offers a cap on rises. Evidence: in 16 situations a
  25% limit left every failing start year and highest floor unchanged and cut the default plan's
  largest one-year cut from 39.0% to 25.0%; with this rule tighter limits fail (5%: 12 of 81 start
  years; the spec's old 3%/5% collar: 34), and a 5% cap on rises withheld spending in 57% of years for
  about $100 of floor. With the shock rule on the order is unchanged: the limit acts first and does not
  stop the shock rule's cut (48.9% with `graduated`). Plans and links made under 1.0.0 open with the
  limit on and a one-time notice.

## 2026-12-31: workbench layout

- **D39. The page is a workbench, not an article** (changes the brief's "one long page"). On the
  first version only two text boxes and three closed or plain controls were on the first screen, the
  first chart was 2,270px down on a laptop (3,926px on a phone), and choosing a start year scrolled
  the grid off the screen, so a change and its effect were never seen together. Now the three main
  inputs are sliders, every past start year is worked out in the worker and drawn live, and the ten
  sections sit in seven panels. Paper, palette and type are unchanged, and no rule or figure changes.
  Cost: fewer readers will meet the later sections by scrolling, so the main caution, the limits link
  and the count of failed start years stay outside the panels.
- **D40. The strategy comparison shows one start year, one strategy, or a summary**. "How do the
  standard rules compare?" pooled every year of every start year, which hid what a single retiree
  would have lived through. It is now "How do the strategies compare?" with three views, one at a
  time: every strategy from one start year, one strategy from every start year, and the old pooled
  chart and table. Start years are ranked hardest to kindest by the level withdrawal their market
  could have carried with hindsight (`levelWithdrawalRate`): it depends on returns, fees, haircut
  and plan length only, so "worst" means the same year for every strategy. Ranking by one rule's own
  result would have favoured or punished that rule. Percentile stops follow the plan when it
  changes; a year picked directly stays. No change to any rule, so `RULE_VERSION` stays 1.1.0.
- **D41. Spending charts name what moves a level line.** Garrett asked how a fixed 4% could go up and
  down. The withdrawal is level; the line is withdrawal plus outside income. The charts now mark the
  year income starts and the year the drawn strategy runs out, and a sentence under the chart says
  what the steps are. The total stays the thing plotted, because it is what a reader would live on.
  Above the top picture and the charts in Ranges, Compare strategies and the replay, a line says how much Social Security (or other
  income) is inside the spending figures, and links to the input.
- **D42. Inside a section, explanation is folded and caveats are not.** "How to read this", secondary
  charts and field hints are behind disclosures; the caveat on a past-record claim stays in view beside
  it. This came from a second answer to "the page is busy" that grouped the sections into five linked
  views; the workbench (D39) was chosen for the page itself, so only the changes inside the sections
  were kept.

## 2027-01-01: strategy first

- **D43. One column, one scroll** (replaces the layout in D39). The sticky left column held 1,120px of
  controls in an 868px box, so the page had two scrolls, and the lower controls could be reached only
  after the main column ran out. Garrett found that and the amount of text overwhelming. The setup now
  sits above the answer, the other assumptions are closed on every screen, and each caveat is said
  once in full beside the past record, with one short line in each panel. Cost: on a laptop the
  picture starts at the bottom of the first screen, so it is not in view beside the sliders.
- **D44. The reader picks a strategy, and every result follows it.** The page used to show Base &
  Bonus only, with the others in a comparison panel. All five now drive the answer, picture and
  panels. Base & Bonus stays first and is the default. The strategy and its rate travel in shared
  links (`#strategy=vpw` also works) but are not part of a saved plan, whose format is unchanged. No
  rule or figure changes, so `RULE_VERSION` stays 1.1.0.
- **D45. Base & Bonus has its own page**, `/base-and-bonus/`, with the idea, a worked example, one
  hard start year, the comparison and its weak points. The engine works out its figures on the
  default plan when it loads, and tests hold the claims made in words. It says plainly that three of
  the other strategies spent more in a typical start year.
- **D46. The site is called "Withdrawal Calculator"** (replaces the working name in D5). "Base & Bonus"
  names the strategy only. Storage keys and reminder identifiers keep the old prefix so that saved
  plans still open.
- **D47. The start-year strip shows how good each market was, in time order or from worst to best.**
  Its bars used to show each start year's leanest year, which the floor and steady strategies hold at
  the same height for many years, so the strip said little and its label confused. Height is now the
  level withdrawal that would have used the portfolio up exactly at the end (the ranking in D40): it
  counts both the returns and their order, and is the same for every strategy. Colour still shows how
  the chosen strategy did. Start years whose data end early are not ranked, so they are short stubs in
  time order and absent from the other. The worst and best start years are labels to click, in place
  of the 1929, 1966 and worst buttons.
- **D48. How often the plan would have worked comes first**, as "X of Y start years succeeded" with the
  share that failed and what counts as success; this year's amount is beside it. Garrett named it the
  most important number. "Leanest single year" is gone from the answer: when a start year had failed,
  it showed what was left after the money ran out (mostly Social Security and other income), far under
  the floor, and read like a bad year before the failure. The page now says when the money ran out, and
  what the worst year after that had. Only a plan with no failures shows its lowest year. A strategy
  that spends a share of what is left cannot fail by this test, so the page says to judge it by its
  lowest year.
- **D49. A click does not move the page.** An audit clicked every control at 1440px and 390px wide and
  measured the scroll and the height of everything above and below it. Text that depends on the
  strategy, the floor or the start year now has its full space reserved, the assumption groups stay in
  their own column, a start year picked in "Bad years" no longer scrolls the page, and the January
  panel opens under its button. Two things still move the page on purpose: opening something, and a
  link whose arrow (↓ or ↑) says it goes elsewhere on the page.
- **D50. Other income can be marked as not rising with inflation**, per row, on by default. Past start
  years use their own inflation; looking ahead the page assumes 2.5% a year, which the reader can
  change. No earlier result changes, so `RULE_VERSION` stays 1.1.0.
- **D51. The success percentage leads** (refines D48). The large figure is the share of start years
  that succeeded, and "X of Y start years succeeded" with the number that failed is the smaller line
  under it. Garrett asked for this order.
- **D52. The base is worked out, not asked for** (rule 1.2.0). Garrett: base should be the fixed costs
  that must be paid in the worst of times, and the page should "spit out your max fixed expenses"
  rather than ask. So the base is the highest level amount that never failed in the past start years,
  it no longer grows, and the bonus is the variable rest. The first figure is that maximum, with how
  many start years paid it next to it and the same figure with returns a point a year lower, because
  the maximum has no margin by construction. A typed figure is still possible under the assumptions,
  and then the success percentage leads as in D51, as it does for every other strategy.
- **D53. Social Security can be estimated from the portfolio**, as a third choice beside "None" and a
  typed figure. Garrett's idea: pay and past returns are known well enough that a balance and a high
  savings rate (40%) imply a career, and the taxable maximum limits the error. Tested before building
  (`docs/research/ss-from-portfolio.md`): conservative for nearly everyone who saved 30% or less, too
  low from about 50, zero under ten years of work. The savings rate can be changed, because it removes
  most of the error. It is not the default, and no earlier result changes. The estimate is held still
  where a check changes the portfolio, since a market fall does not change a benefit already earned.
- **D54. The strategy is called VISTA** (Garrett, 2027-01-01): Valuation-Informed Spending Through
  Amortization. It was "Base & Bonus"; base and bonus stay as the names of its two parts. Its page moves
  to `/vista/`, and `public/_redirects` sends the old address there. The kind written in exported
  files, and the prefix for plans kept in the browser, keep the old name so saved plans still open.
- **D55. Money that has not arrived yet is not spent** (rule 1.3.0). With a small portfolio and Social
  Security years away, the worked-out base was $0 (default plan at 40: under about $500,000), because
  the bonus spent the portfolio down before the benefit started. The total is now held to what there
  is, or what arrives in time, spread over the years until the next money arrives. At 40, $300,000 goes
  from a base of $0 to $8,100 and $400,000 from $0 to $12,400; $500,000 and up do not change. Setting
  money aside at an assumed growth rate was tried first and failed in the bad start years. The costs,
  which Garrett accepted: the smallest plans spend less in the first year ($150,000 at 40: $8,778, was
  $11,172), and their largest one-year cut reaches about a third. The page still warns when a plan
  counts on money to come, because the portfolio would be used up by the time it is due.
- **D56. The "Studio" look** (Garrett, 2027-01-01). Garrett found the page generic: square, bland
  buttons and no depth. The cause was the first Look section of the interface brief, which ruled out
  gradients, shadows and most chrome. Four complete looks were built on branches
  (`design/look-studio`, `-vista`, `-instrument`, `-open`) and Garrett chose Studio: raised controls,
  sunk fields, the answer on a plum band, and a small engine-checked drawing of each strategy in its
  button. The Look section of `docs/design/ui-brief.md` now describes it. Layout, wording and results
  did not change.
- **D57. Fewer words, and every start year at once** (Garrett, 2027-01-01). Garrett asked for long
  explanations behind a click, and for the strategies to be compared on spending and the balance at
  death over all retirement periods, not one start year. Explanations, credits and method now sit in
  closed disclosures; results and a short caveat stay in view (D42 still holds). A table of all five
  strategies follows the answer. Each median is taken on its own, so a row is not one real retirement;
  the start years overlap; and a median hides the bad cases, so "Poor (1 in 10)" and "Worst" are one
  click away. No overall winner is named: money left at death is money not spent. "All start years"
  left the Compare strategies panel, which now looks at one start year or one strategy. No rule or
  result changed.
- **D58. "Spent by 70" joins the strategy table** (Garrett, 2027-01-01, if the research supports the
  age). A lifetime total favours strategies that pay most after 80, which many people do not reach. The
  age is where a 17-year study found leisure activity of every kind falling faster; travel spending
  falls most after 75, so 70 is the start of the slowdown and not a cliff. The column is left out when
  a plan starts at 70 or later. Study: `docs/research/b8-strategy-utility.md`. No rule changed.
- **D59. The VISTA page says why it spends this way** (drafted 2027-01-02, for Garrett to review). Garrett
  asked for the justification, with the loss of smoothness listed as a drawback. Tested first: VISTA is
  bumpier than Vanguard and Guyton-Klinger; CAPE makes it steadier than the same rule without CAPE but is
  not why it spends sooner. The page says both, gives the enjoyment result with its conditions, and says
  the studies were used to check the strategy, not to derive it. Garrett then pointed out that cuts sting
  and that a budget cannot follow VPW as low as it goes, so the page leads that reason with the base. Study:
  `docs/research/b9-smoothness.md`. No rule changed.
