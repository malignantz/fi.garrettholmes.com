# Landscape, licences and legal notes

Read 2026-12-31 unless marked otherwise. Quotes are the operative sentences, copied from the page.
This is general information, not legal advice.

## 1. Data licences and terms

### JST Macrohistory Database (release 6)

Page read: https://www.macrohistory.net/database/

- Licence: **CC BY-NC-SA 4.0.** "All users of this work agree to the terms of a Creative Commons
  Attribution-NonCommercial-ShareAlike 4.0 International License."
- Grant: "We grant every user at no cost a license … to use and/or share the licensed material, in
  whole or in part, provided that it is for non-commercial (e.g., academic) purposes, provided that our
  dataset is properly attributed and cited to credit the authors, and provided that it may only be
  shared under identical license terms. Commercial data providers are thus strictly forbidden to
  integrate all or parts of the dataset into their services and/or resell the data."
- Required citation. General: Òscar Jordà, Moritz Schularick, and Alan M. Taylor. 2017.
  "Macrofinancial History and the New Business Cycle Facts." *NBER Macroeconomics Annual 2016*,
  volume 31, edited by Martin Eichenbaum and Jonathan A. Parker. Chicago: University of Chicago Press.
  For rates of return (which is what this site uses): "those using any data pertaining to rates of
  return should cite Òscar Jordà, Katharina Knoll, Dmitry Kuvshinov, Moritz Schularick, and Alan M.
  Taylor. 2019. 'The Rate of Return on Everything, 1870–2015.' *Quarterly Journal of Economics*,
  134(3), 1225-1298." They also "advise making explicit reference to the date when the database was
  consulted". Cite both: the first is the licence's attribution requirement, the second is the
  returns citation.
- Coverage correction: release 6 "covers 18 advanced economies since 1870" (the plan says 16).
  Return series end in 2020 (the R6 documentation covers the 2016-2020 update).

### Robert Shiller's data

Pages read: https://shillerdata.com and the `Disclaimer` sheet of `ie_data.xls` (saved 2026-12-04).

- **No licence or citation request is stated** on either. The page's disclaimer: "The user of this
  information assumes the entire risk of any use made of the information provided herein" and "none
  of Professor Shiller, Yale University or any other party involved in making or compiling any of the
  information … makes any express or implied warranty or representation". The file: "The data and
  CAPE Ratio on this spreadsheet were developed by Robert J. Shiller using various public sources.
  Neither Robert J. Shiller nor any affiliates or consultants, are registered investment advisers and
  do not guarantee the accuracy or completeness of the CAPE Ratio here".
- The plan's "freely published; cite the source" is the common practice (FI Calc and cFIREsim both
  use and credit it), not a stated term. Credit it as: Robert J. Shiller, *Irrational Exuberance*
  data, https://shillerdata.com, file saved [date].

### Siblis Research

Terms read: https://siblisresearch.com/terms-of-use/. Quoting one figure from the free page with
credit and a link is allowed; scraping and re-hosting are not. Full quotes and the suggested credit
line are in `current-values.md`. The Siblis value is not ours to license, so it must not sit inside
the CC BY-NC-SA data file; keep it in `defaults.json` with its own credit.

### Social Security Administration data

- US federal government works have no copyright (17 U.S.C. § 105). ssa.gov returned HTTP 403 to this
  machine on 2026-12-31, so SSA's own wording was **not read**. A search extract of an archived SSA
  website-policy page says "most of the material on our website consists of new or republished
  government documents and as such, it is considered public domain."
- The plan says SSA "states it is not copyrighted" about the ANYPIA calculator source. The web pages
  do not say so, and the source page could not be loaded from this machine when this section was
  first written. It was checked later (`social-security.md`, "AnyPIA"): the Windows program's version
  resource (`anypia32/Anypia32.rc`) sets `LegalCopyright` to "Not Copyrighted", and as SSA-written
  code it has no US copyright anyway (17 U.S.C. § 105). A few bundled helper files are third-party;
  `social-security.md` is the record on this.

### ssa.tools

Repository: https://github.com/Gregable/social-security-tools (pushed 2026-12-30). **MIT License**,
"Copyright (c) 2017 Greg Grothaus". Code may be reused with the MIT notice kept. The plan links to it
rather than reusing it; either is fine.

### FI Calc

- The calculator's source is **not public**. The site's calculation engine now ships as a WebAssembly
  file (`/assets/simulation-*.wasm`). The plan's "open source on GitHub" no longer holds:
  `jamesplease/fi-calc` does not exist, and `jamesplease/fi-calc-guide` (the old docs, reported as
  AGPL-3.0 in a search extract) now returns 404; the docs moved to https://ficalc.app/docs.
- Terms (https://ficalc.app/terms): "This Service is for your personal and non-commercial use."

### cFIREsim

- `boknows/cFIREsim-open` (the JavaScript version 2): **Apache-2.0**, last pushed 2022-04-08.
- `boknows/cfiresim_python`: archived, no licence file.
- The live site is "cFIREsim 3.0", "re-written … in Python/Django" (about page, posted 2020-12-01).
  That code is not published, so the plan's "open source" is true only of the old version.

### TPAW Planner

Repository https://github.com/bengmathew/tpaw (pushed 2026-12-24). `LICENSE.md`: "This software is
source-available under the PolyForm Noncommercial License 1.0.0 … Required Notice: Copyright (c)
2020-2026 Benjamin Mathew and Jacob Mathew." Source-available, not an open-source licence.

We reuse no code from FI Calc, cFIREsim or TPAW.

> **Corrected 2026-12-31.** The two notice drafts below first said the bond returns and inflation came
> from JST and that the file was "combined into a 60/40 US/ex-US series". That was wrong:
> `data-construction.md` and `src/data/README.md` are the record (US stocks, US bonds, inflation and
> US CAPE from Shiller; ex-US stocks and bills from JST; series kept separate). The drafts are
> corrected; the notices in use are on the methodology page and in `src/data/README.md`.

## 2. Licence for this site

The data licence binds the data, not the code. CC BY-NC-SA's share-alike applies to "adapted
material", which here is the annual returns file built from JST. The engine and page that read the
file are separate works and can take any licence.

**Recommendation**

- **Code: MIT.** The engine is meant to be checked, ported to a spreadsheet and compared with other
  tools, and a permissive licence keeps that easy. The non-commercial protection that matters comes
  from the data licence: a commercial fork cannot ship the JST-derived file. If Garrett would rather
  keep hosted forks open, AGPL-3.0-or-later is the alternative (it is what pdf.garrettholmes.com
  uses); it does not stop commercial use either.
- **Derived data (`src/data/returns.json` or whatever the data agent names it): CC BY-NC-SA 4.0**,
  with the JST citations. Shiller-derived columns in the same file are included with credit; we
  cannot license Shiller's data and should not claim to.
- **`defaults.json`:** facts quoted with their sources (Shiller, Siblis, FRED, BLS). No CC licence on
  it; the Siblis figure stays under Siblis's terms.
- **SSA tables:** public domain; credit SSA.

### Notice text for the methodology page

> **Data and licences**
>
> Stock returns outside the US (with the exchange rates and GDP used to combine them) and US bill rates
> for 1870-2020 come from the Jordà-Schularick-Taylor Macrohistory Database, release 6 (https://www.macrohistory.net/database/),
> consulted 31 December 2026. Cite as: Òscar Jordà, Katharina Knoll, Dmitry Kuvshinov, Moritz
> Schularick and Alan M. Taylor (2019), "The Rate of Return on Everything, 1870–2015", *Quarterly
> Journal of Economics* 134(3), 1225-1298; and Òscar Jordà, Moritz Schularick and Alan M. Taylor
> (2017), "Macrofinancial History and the New Business Cycle Facts", *NBER Macroeconomics Annual
> 2016*, volume 31, University of Chicago Press. The database is licensed under CC BY-NC-SA 4.0
> (https://creativecommons.org/licenses/by-nc-sa/4.0/). This site's annual returns file is adapted
> from it (annual real returns computed from the JST series; the countries other than the US combined
> into one GDP-weighted ex-US stock series; US stock and bond returns, inflation and CAPE taken from
> Shiller's data) and is shared under the same licence: credit the sources, no commercial use, and
> adaptations under the same licence. The series are kept separate in the file; the 60/40 US/ex-US
> mix is made by the engine, not stored.
>
> US stock prices, dividends, earnings, CPI, CAPE and the 10-year Treasury bond return come from
> Robert J. Shiller's online data (https://shillerdata.com). They carry no stated licence and are used
> with credit; this notice does not claim to license them. The current ex-US CAPE is quoted from Siblis Research
> (https://siblisresearch.com/data/global-markets-ex-us/). The TIPS yield is from the Federal Reserve
> (FRED series DFII10) and inflation from the US Bureau of Labor Statistics. Social Security tables
> are from the Social Security Administration and are public domain.
>
> The site's code is open source under the MIT License: [repository link].

### Notice beside the data file (README or header comment)

> This file is adapted from the Jordà-Schularick-Taylor Macrohistory Database, release 6
> (https://www.macrohistory.net/database/), consulted 2026-12-31, by Jordà, Knoll, Kuvshinov,
> Schularick and Taylor (2019), "The Rate of Return on Everything, 1870–2015", QJE 134(3); and Jordà,
> Schularick and Taylor (2017), NBER Macroeconomics Annual 2016, vol. 31. Changes: annual real returns
> computed from the JST series; countries other than the US combined into one GDP-weighted ex-US
> stock series; US stock and bond returns, inflation and CAPE taken from Robert J. Shiller's data
> (https://shillerdata.com). Licensed under CC BY-NC-SA 4.0
> (https://creativecommons.org/licenses/by-nc-sa/4.0/). Non-commercial use only; share adaptations
> under the same licence. No warranty.

## 3. Landscape: corrections to the plan

### TPAW Planner

Read https://tpawplanner.com/learn (rendered in a browser), its disclaimer page, and the repository
(`packages/common/src/Params/PlanParams/DefaultPlanParams.ts` and
`packages/web/src/Pages/PlanRoot/Plan/PlanInput/PlanInputExpectedReturnsAndVolatilityFns.ts`).

The plan's row is partly wrong. Corrected:

- **Method:** "TPAW" (total portfolio allocation and withdrawal) amortises total wealth, counting
  future savings, Social Security and pensions, with a variable withdrawal; it also offers SPAW and a
  plain SWR strategy. Monthly steps.
- **Valuation-based returns: yes.** The default expected return is
  `regressionPrediction,20YearTIPSYield`: stocks from a regression on 1/CAPE, bonds at the 20-year
  TIPS yield. Other presets: "Conservative Estimate", "1/CAPE", "Historical", "Fixed Equity Premium",
  custom and fixed. Its Key Features page: "we shift the historical return distribution down to
  reflect current yields."
- **Simulation:** Monte Carlo by default, resampling history "in five years blocks" (`blockSize` 60
  months); a historical-sequence mode also exists. It does not grade plans pass/fail; it shows the
  range of spending by age.
- **Floor: yes.** "You can also try out in-between strategies by creating a spending floor and/or
  ceiling." It also has essential and discretionary extra spending, legacy goals, and a "dynamic glide
  path" asset allocation (allocation advice is part of the method).
- **What it lacks against this site:** no base/bonus split that ratchets up, no crash (shock) rule, a
  US-only valuation signal (assumed from the data files; **not verified**), no ex-US CAPE blend.
- Licence: PolyForm Noncommercial (above).

So "no free tool combines a valuation-aware annuity formula and a hard floor" is no longer true:
TPAW does both. What remains unique here: the base-plus-bonus split, the crash rule, a US and ex-US
CAPE blend, and a historical backtest on international data.

### FI Calc (https://ficalc.app)

- Data: "annual historical data from 1871 through 2024", Shiller's US data. FAQ: "The historical data
  for equities and bonds are based on US assets". **US only.**
- No Monte Carlo (docs describe backtesting only). **No taxes**: "FI Calc does not automatically
  account for taxes."
- Since late 2026: accounts with saved calculations, Excel export, a "Selected Simulations" view,
  starting age, VPW updated to the Bogleheads worksheet v2.9 (release notes, Sep-Oct 2026). Twelve
  strategies including Guyton-Klinger, Vanguard Dynamic Spending, VPW, CAPE-based (`(a + b × CAEY) ×
  P`), endowment, 95% rule, Hebeler Autopilot II.
- **Analytics note, confirmed** (https://ficalc.app/privacy): "We use Google Analytics to understand
  how people use FI Calc." "Analytics receives usage information, including page URLs." "A URL for a
  saved calculation may contain calculator inputs, so those inputs may be included in analytics
  data." Also: "These URLs may be received by our hosting provider, services used on the site, and
  anyone with whom you share a link." This supports the plan's choice of the URL fragment.
- Not open source now (above).

### cFIREsim (https://www.cfiresim.com)

- Data: Shiller US data "from 1871 to present" ("Most Recent Data: Aug. 1, 2026"). US only.
- Data methods: "Historical Data - All", "Historical Data - Specific Years", "Constant Market
  Growth", "Single Simulation Cycle". **No Monte Carlo.**
- Spending plans: inflation adjusted, not inflation adjusted, percent of portfolio, variable spending,
  VPW, Hebeler Autopilot, Guyton-Klinger, Variable CAPE; optional floor and ceiling.
- **No taxes** in cFIREsim; the page advertises the author's separate product FIREproof ("federal and
  state taxes"). Social Security for two people and other adjustments are there.

### Other free tools

- Rob Berger's 4% Rule Calculator (https://robberger.com/4-percent-rule-calculator/): US history,
  a guardrails option (search extract).
- Early Retirement Now's blog series and spreadsheet cover CAPE-based withdrawal rules
  (`a + b / CAPE`) in depth; it is research, not a calculator with a floor.
- Calcifer (https://calcifer-roan.vercel.app) claims a CAPE-dynamic rule with backtests; methodology
  not checked.

None found combines valuation-aware amortisation, a floor with a ratcheting base and bonus, and a
crash rule. TPAW is the closest.

## 4. Impersonal publishing (Advisers Act)

Sources read: *Lowe v. SEC*, 472 U.S. 181 (1985), text at
https://www.law.cornell.edu/supremecourt/text/472/181; SEC, "Request for Comment on Certain
Information Providers Acting as Investment Advisers", Release IA-6050, 87 Fed. Reg. (June 22, 2022),
https://www.govinfo.gov/content/pkg/FR-2022-06-22/pdf/2022-13307.pdf. The WSGR article linked in the
plan returned HTTP 403 (also from the Wayback Machine, 429); from a search extract, it discusses that
2022 request and warns that index, model-portfolio and analytics providers may find the publisher's
exclusion harder to rely on.

Summary in five sentences:

1. The Advisers Act's definition of an investment adviser has three elements that must all be met:
   advice or analyses about securities, given as a business, **for compensation** (SEC release,
   2022); a free, ad-free site with nothing for sale is far from the third.
2. Separately, publishers of a "bona fide … financial publication of general and regular
   circulation" are excluded, and *Lowe* read that to cover material that offers "only impersonal
   advice", "genuine and disinterested commentary", and is "of general and regular circulation"
   rather than issued in response to episodic market activity.
3. The Court said the Act targets "those who provide personalized advice attuned to a client's
   concerns", and found newsletters outside it because "they do not offer individualized advice
   attuned to any specific portfolio or to any client's particular needs".
4. So a free calculator should apply the same published formula for everyone, explain it fully, sell
   or recommend no product, fund or adviser, take no payment and no referral fees, and not answer
   individuals' questions about their own plans.
5. It should not offer one-to-one help, tell a named person what to buy, add paid tiers or affiliate
   links, or present its output as a recommendation; if any of that changes, take legal advice first.

The SEC's 2022 release also calls portfolio allocation models that show asset classes, not specific
securities, possible "educational tools", which is the category this site belongs in.

## 5. Disclaimers used by comparable tools

- FI Calc (about page): "FI Calc does not provide financial advice." "Never make financial decisions
  based on the results of FI Calc." Terms: "Our Service does not provide financial advice and are for
  educational purposes only." "Our Service is provided 'as is' and 'as available,' without warranty of
  any kind." "Using our Service is at your sole risk."
- cFIREsim (every page): "*cFIREsim is not actual financial advice. Use this site as an educational
  application.*"
- TPAW Planner (https://tpawplanner.com/disclaimer): "The information provided on this website is for
  informational purposes only and is not financial advice. No warranty is made that this information
  is accurate or appropriate for your circumstances."
- Shiller's data file: "Individual investment decisions are best made with the help of a professional
  investment adviser."
- Bogleheads wiki: not loaded (Cloudflare block).

### Draft disclaimer for this site

> This is a free educational tool. It is not financial, tax or legal advice, and it does not know your
> circumstances. It applies one published formula to the numbers you enter, and the same formula to
> everyone. The results show what would have happened in past markets and what follows from the
> assumptions shown. History is not a forecast: future returns may be worse than any period in the
> data, and the data covers only countries whose markets survived. The site is provided as is, with
> no warranty that it is accurate, complete or suitable for you. You are responsible for any decision
> you make. For advice on your own situation, see a qualified adviser.

Short form for the page footer:

> Educational tool, not advice. Results come from past data and stated assumptions and are not a
> forecast. No warranty.
