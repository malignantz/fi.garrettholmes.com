# Current values for the pre-filled defaults

Read 2026-12-31. These are the values in `src/data/defaults.json`, with how each was checked and
what to do when it goes stale. "Read" means the page or file itself was loaded on that date; anything
taken only from a search extract is marked so.

## Summary

| Input | Value | As of | Source |
| --- | --- | --- | --- |
| US CAPE | 38.33 | Dec 2026 | Shiller, `ie_data.xls` from shillerdata.com |
| Ex-US CAPE | 19.12 | Nov 2026 (month-end) | Siblis Research, Global ex-U.S. |
| Bond real return (default) | 2.5% | 10-year TIPS 2.89% on 2026-12-29 | FRED DFII10 |
| Last year's inflation (January mode) | 3.7% | 12 months to Nov 2026 | BLS CPI-U, NSA |
| Calendar 2025 inflation | 2.7% | Dec 2024 to Dec 2025 | BLS CPI-U via FRED CPIAUCNS |

With these inputs and the default 60/40 US/ex-US mix: earnings yield 3.66%, valuation term
`rVal` 3.58%, assumed real stock return 4.04% before fees and 3.94% after the 0.10% fee. The plan's
inputs (39.8 and 21.5) gave 3.97% and 3.87%. The plan's acceptance figures ($42,273 and $47,109) are
tied to the old inputs; tests should pin their own CAPE values and not read this file.

## US CAPE (Shiller)

- **Value: 38.33 for December 2026.** November 2026 is 38.37, October 40.27, September 40.34.
  February 2026 is 39.05 and January 39.66.
- Source file: `ie_data.xls` linked from https://shillerdata.com (download URL
  `https://img1.wsimg.com/blobby/go/e5e77e0b-59d1-44d9-ab25-4763ac982e53/downloads/0d0587e6-7cac-4f90-aca1-314aab25f4ae/ie_data.xls?ver=1796408277969`).
  Last saved 2026-12-04, sha256 `fff204626299078fb5ddfa31272739579de493f8e8a68efdf2ebcdc33578f447`, 1,666,560 bytes. Read with xlrd, sheet `Data`,
  column `CAPE` (column M).
- The December row uses an early-December price (7,405.98) and an estimated CPI, as Shiller's file
  does for the latest month. Earnings stop at September 2026.
- **The copy in `research/raw/shiller/ie_data.xls` is stale.** `research/fetch_data.py` downloads
  from `http://www.econ.yale.edu/~shiller/data/ie_data.xls`, which ends at September 2023 (CAPE
  30.81). The current file lives on shillerdata.com. The Python agent should switch the URL; the
  backtest itself ends in 2020 so the old file only matters for "today's CAPE".
- multpl.com (https://www.multpl.com/shiller-pe) refused connections from this machine on
  2026-12-31 (connection refused on port 443, both curl and the fetch tool). Not cross-checked.
- The plan's "about 39.8 (Feb 2026)" does not match the current file's February 2026 row (39.05).
  It was probably a daily figure from multpl. Not important now that the value is replaced.

## Ex-US CAPE

**Value: 19.12, month-end November 2026**, from https://siblisresearch.com/data/global-markets-ex-us/
(read 2026-12-31; "Data through 30 November 2026", "Next update 10 Jan 2027"). Same table: United
States 34.85, Global 27.37, Developed markets 29.32, Emerging markets 16.76. The plan's figure (21.5,
Aug 2026) matches Siblis's August reading of 21.49 (search extract), so the source is the same and
the value has fallen since.

Siblis's index is "the world index with U.S.-domiciled companies removed", developed and emerging
markets, CAPE from 1999, point-in-time earnings (not revised for restatements). It is not MSCI ACWI ex
USA, though it covers the same ground.

### Siblis terms (https://siblisresearch.com/terms-of-use/, read 2026-12-31)

Section 2, on the free dataset pages:

> "The valuation figures published on the dataset pages, and the charts on those pages, may be used
> under the following conditions: Attribution. Credit Siblis Research and link to the page the figure
> or chart came from. … Figures may be quoted, charted and used in research, articles and
> presentations."

> "What is not permitted is taking the data pages as a substitute for the product: systematic
> scraping, bulk extraction, or republishing the figures as a dataset or feed of your own, whether
> free or paid."

Section 3 says that putting figures "into an application, … a public website" is redistribution
needing a separate licence, but that sentence is about the paid subscription databases, not the free
pages. Quoting one figure from the free page, entered by hand with credit and a link, fits section 2.
Do not fetch it with a script on a schedule and do not ship a history of Siblis values. If in doubt,
section 3 invites a question: sales@siblisresearch.com.

Suggested on-page credit: "Ex-US CAPE: 19.12 at 30 Nov 2026, Siblis Research,
[Global Stock Market Excluding the U.S.](https://siblisresearch.com/data/global-markets-ex-us/)."

### Alternatives checked

| Source | Figure | Date | Terms | Verdict |
| --- | --- | --- | --- | --- |
| Siblis Research, Global ex-U.S. | 19.12 | Nov 2026 | Quoting with credit and link allowed; no scraping | **Use this.** Monthly, dated, one cap-weighted ex-US number, explicit terms |
| The Idea Farm (Meb Faber), Global Valuations, https://theideafarm.com/?p=15319 | Foreign developed average 23.4; foreign emerging average 19.0; median of all countries 19.8 | 30 Sep 2026 | "© 2026 The Idea Farm. All Rights Reserved"; no reuse terms on the page | Cross-check only. Simple averages of country CAPEs (MSCI IMI), not a cap-weighted ex-US figure; quarterly |
| Siblis, CAPE ratios by country / World CAPE | World 28.54 | Oct 2026 (search extract) | as above | Not needed |
| Research Affiliates Asset Allocation Interactive (now redirects to interactive.syzygyassetmanagement.com) | not read | — | Data sits behind a click-through licence; not accepted on Garrett's behalf | Not usable without accepting their terms |
| Barclays Shiller CAPE indices, MSCI | not checked | — | MSCI does not publish a free ex-US CAPE that I found | Not checked |

**Mismatch to state on the methodology page.** The US figure is Shiller's (S&P Composite, reported
earnings, his CPI) and the ex-US figure is Siblis's (its own index, point-in-time earnings). On the
same date Siblis puts the US at 34.85 against Shiller's 38.33, so the two series are not on one
basis. A US/ex-US ratio from Siblis alone (34.85 / 19.12 = 1.82) applied to Shiller's 38.33 would give
an ex-US value of 21.0. The plan's formula was built on Shiller's US CAPE, so keeping Shiller for the
US is right; the ex-US value is a best available figure, not a like-for-like one.

## Bond real return

- FRED DFII10 (10-year TIPS, constant maturity, H.15), CSV read 2026-12-31: 2.89% on 2026-12-29;
  2.87% on 12-28 and 12-24; 2.77-2.89% through December.
  https://fred.stlouisfed.org/series/DFII10
- **Recommended default: 2.5%** (`0.025`), replacing the spec's provisional 2.0%. Reasons: the
  TIPS yield is what a TIPS bought today earns if held ten years; a fund of nominal bonds carries
  inflation risk the yield does not price; AQR's 5-10 year estimate for US Treasuries was 2.4% real
  at the end of 2025 (see `reference-figures.md`). TPAW Planner uses the 20-year TIPS yield as its
  default bond return, which would argue for nearer 3%; 2.5% is the more cautious round number.
- If the site wants a rule rather than a number: "the 10-year TIPS yield rounded down to the nearest
  0.5%". Re-read each January.

## Inflation (CPI-U, all items, not seasonally adjusted)

- BLS release for November 2026, published 2026-12-10 (read at
  https://www.bls.gov/news.release/cpi.nr0.htm): "Over the last 12 months, the all items index
  increased 3.7 percent before seasonal adjustment." Next release (December 2026 CPI): Wednesday
  2027-01-13, 8:30 a.m. ET.
- FRED CPIAUCNS (read 2026-12-31): Nov 2026 336.040, Nov 2025 324.122 (3.68%); Dec 2025 324.054,
  Dec 2024 315.605 (2.68%). October 2025 has no value (not published during the 2025 federal
  shutdown).
- Shiller's file shows 337.80 for November 2026: his recent CPI values are estimates. Do not use his
  file for "last year's inflation".
- **January mode, January 2027:** pre-fill 3.7% labelled "12 months to November 2026", then replace
  with the December-to-December figure after 2027-01-13.

## Last year's market return (reference only; not shipped)

- S&P 500 price: 6,845.50 on 2025-12-31 and 7,331.44 on 2026-12-30 (FRED SP500, read 2026-12-31):
  +7.1% price.
- S&P 500 total return 8.34% to the close of 2026-12-30 (price 7.1%, dividends 1.24%), from
  https://www.slickcharts.com/sp500/returns/ytd (read 2026-12-31). A Motley Fool piece gave 1.8% to
  Dec 16 (search extract), before the late-December rise; the 8.34% is the later figure and agrees
  with FRED's price change.
- Ex-US: VXUS about +6.9% to 2026-11-30 (Schwab table, search extract, partly garbled;
  **unverified**). No full-year MSCI ACWI ex USA figure found.
- Rough 60/40 US/ex-US stock mix for 2026: about 7.5-8% nominal, so about 4% real against 3.7%
  inflation. **Unverified estimate**, for sanity checks only.

## Refresh routine

| Value | When | How |
| --- | --- | --- |
| US CAPE | Monthly or at each release | Download `ie_data.xls` from shillerdata.com; last non-empty CAPE row |
| Ex-US CAPE | Quarterly, by hand | Read the Siblis page; type the figure and date; keep the credit line |
| Bond real return | Each January | FRED DFII10; round down to 0.5% |
| Last year's inflation | Mid-January | BLS December CPI release; Dec-to-Dec CPI-U NSA |
