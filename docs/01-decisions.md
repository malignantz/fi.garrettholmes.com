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
