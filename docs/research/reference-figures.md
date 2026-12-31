# Reference figures

Published figures the methodology page can cite and the data work can be checked against. All read
2026-12-31. "Primary" means the publisher's own page or PDF was read; "secondary" means another site
reporting it; "extract" means a search result only. Arithmetic of our own is marked as such.

## 1. Long-run real equity returns (Dimson, Marsh and Staunton / UBS Yearbook)

Annualised geometric real returns, in USD for the World series.

| Edition | Period | US | World | World ex-US | Status |
| --- | --- | --- | --- | --- | --- |
| 2026 | 1900-2025 | 6.6% (bonds 1.6%, bills 0.5%, inflation 2.9%) | not in public summary | not in public summary | Primary: https://www.ubs.com/content/dam/assets/wm/static/cio/documents/giry2026-summary-public.pdf |
| 2025 | 1900-2024 | — | 5.2% (bonds 1.7%, bills 0.5%) | — | Secondary: https://www.jbs.cam.ac.uk/2025/report-stocks-have-far-outperformed-over-the-past-125-years/ |
| 2024 | 1900-2023 | about 6.5% (our arithmetic: ex-US plus 2.2) | — | 4.3%, "2.2%/yr below the US" | Primary (garbled PDF): https://mebfaber.com/wp-content/uploads/2024/05/ubs-global-investment-returns-yearbook-2024-summary-edition-3.pdf |
| 2023 | 1900-2022 | 6.38% | 5.0% | 4.3% (developed 5.1%, emerging 3.8%) | Primary: https://d1e00ek4ebabms.cloudfront.net/production/uploaded-files/CS%20YB%20summary%20edition%202023-963909e8-472f-47a6-afdf-486f352af84d.pdf |

- The plan's "US stocks returned 6.6% real from 1900 to 2025" is confirmed in the 2026 summary.
- The 2026 summary's 8.5% (developed) and 6.9% (emerging) figures are USD returns not labelled real;
  treat them as nominal and do not cite them as real.
- For "world ex-US" the best primary figure is 4.3% real (2023 and 2024 editions). The plan's backtest
  series (60/40 US/ex-US, 6.7% real 1880-2020) is above this because it uses surviving JST countries
  only and a 60% US weight.
- Global real equity return since 2000: 3.5% a year (2025 summary, primary mirror:
  https://elements.visualcapitalist.com/wp-content/uploads/2025/03/GIRY2025-summary-public.pdf).

## 2. AQR 2026 capital market assumptions

Primary: https://www.aqr.com/Insights/Research/Alternative-Thinking/2026-Capital-Market-Assumptions-for-Major-Asset-Classes
(published 2026-01-14; estimates as of 2025-12-31; 5-10 year horizon; real, local currency). PDF:
https://www.aqr.com/-/media/AQR/Documents/Alternative-Thinking/AQR-Alternative-Thinking---2026-Capital-Market-Assumptions.pdf?sc_lang=en

| Asset | Dec 2025 | Dec 2024 |
| --- | --- | --- |
| US equities (large) | 3.9% | 4.1% |
| Non-US developed equities | 4.9% | 5.3% |
| Emerging equities | 5.1% | 5.8% |
| Global developed equities (Table A1) | 4.2% | — |
| US Treasuries | 2.4% | 2.5% |
| Global 60/40 (developed stocks / developed government bonds) | 3.4% | 3.5% |

- The plan's 3.4% is confirmed as the global 60/40 figure. AQR's comparison: "well below the
  long-term U.S. average of nearly 5% since 1900."
- Method (quoted): expected real return "is approximately the sum of dividend yield (DY), expected
  growth (g) in real dividends or earnings per share (EPS), and expected change in valuation (v)… We
  assume no mean reversion in valuations, i.e., v=0", and "we effectively take the average of two
  approaches": a payout-based estimate and an earnings-based one,
  `E(r) ≈ CAEP × (1 + gEPS-Eqil × 5) × 0.5 + gEPS-Eqil`, with `gEPS-Eqil` = 1.8% and CAEP = 1/CAPE.
  US large cap: payout-based 4.7%, earnings-based 3.2%, combined 3.9%, with US CAPE "nearly 40".

## 3. Vanguard 10-year forecasts (VCMM)

Primary: https://corporate.vanguard.com/content/corporatesite/us/en/corp/vemo/vemo-return-forecasts.html
(model run 2026-10-31, page dated 2026-12-15). **Nominal**, annualised, USD; "they do not account for
inflation, taxes, or investment expenses". Each is a 2-point range.

| Asset class | 10-year nominal |
| --- | --- |
| US equities | 5.0-7.0% |
| US large cap | 4.9-6.9% |
| US value / growth | 6.8-8.8% / 4.7-6.7% |
| Global ex-US equities (unhedged) | 5.6-7.6% |
| Developed ex-US equities (unhedged) | 5.4-7.4% |
| Emerging equities (unhedged) | 4.8-6.8% |
| US aggregate bonds | 4.8-5.8% |
| US TIPS | 3.6-4.6% |
| US cash | 3.2-4.2% |

Vanguard gives no long-run inflation figure on the page. At about 2.5% inflation (our assumption)
US equities would be about 2.5-4.5% real and ex-US about 3-5% real. Label any real figure as derived.
Outlook PDF: https://corporate.vanguard.com/content/dam/corp/research/pdf/isg_vemo_2027.pdf.

## 4. Research Affiliates

- The Asset Allocation Interactive now redirects to interactive.syzygyassetmanagement.com ("Syzygy
  Asset Management"). Its data sits behind a click-through licence, which was not accepted, so
  **no current figures were read**.
- Fortune, 2026-05-21 (https://fortune.com/2026/05/21/bond-yields-today-highest-since-2007-stocks-outlook/),
  reporting RA: "U.S. Large Caps will give you a paltry 3.2% yearly return from now through May of
  2036. Adjusted for expected inflation of 2.6%, that's a 'real' advance of just 0.6%." Secondary for
  RA's figure. RA's model lets valuations mean-revert (CAEY toward a 50-year average over about 20
  years; methodology PDF dated 08.2026:
  https://www.syzygyassetmanagement.com/content/dam/ra/documents/asset-allocation/aai-methodology-202608.pdf),
  which is why it is far lower than AQR, which assumes no reversion.

## 5. Where the site's return formula sits

The formula: `rVal = 1.75% + 0.5 × earnings yield`, clamped to 3-7%, then averaged with 4.5%.

- **Where 1.75% and 0.5 come from.** They are Early Retirement Now's CAPE-based **withdrawal** rule,
  `WR = a + b × CAEY` with `a = 1.75%`, `b = 0.5` (Part 18, 2017-08-30,
  https://earlyretirementnow.com/2017/08/30/the-ultimate-guide-to-safe-withdrawal-rates-part-18-flexibility-cape-based-rules/;
  Part 54, 2022-10-12: "intercept=1.75% and the slope of 0.50, as I recommended in previous posts",
  https://earlyretirementnow.com/2022/10/12/dynamic-withdrawal-rates-based-on-the-shiller-cape-swr-series-part-54/).
  It was calibrated as a sustainable spending rate, not as a return forecast. The site uses it as a
  return estimate inside an annuity formula, which is a repurposing and should be described as one.
- **Closest published return model.** AQR's earnings-based anchor has the same shape: half the
  cyclically adjusted earnings yield (scaled up by growth) plus a constant real growth of 1.8%, then
  averaged with a payout-based estimate. Our arithmetic at today's CAPEs:

  | | US (CAPE 38.33) | Ex-US (CAPE 19.12) | 60/40 mix |
  | --- | --- | --- | --- |
  | 1/CAPE | 2.61% | 5.23% | 3.66% |
  | Site `rVal` | 3.05% | 4.37% | 3.58% |
  | Site blended (`rVal` with 4.5%) | 3.78% | 4.43% | 4.04% |
  | AQR-shaped earnings anchor `0.5 × CAEP × 1.09 + 1.8%` | 3.22% | 4.65% | 3.79% |
  | AQR published combined (Dec 2025) | 3.9% | 4.9% (developed) | 4.2% (global developed) |

  The site's 4.04% sits a little below AQR's combined figures and above RA's mean-reverting ones. The
  4.5% anchor plays the role of AQR's payout-based half.
- **How well CAPE predicts.** Siegel (*Financial Analysts Journal* 2016, "The Shiller CAPE Ratio: A
  New Look"; PDF https://blog.lgim.com/landg-assets/lgim-blog/pdfs/the-shiller-cape-ratio_a-new-look.pdf):
  10-year real returns on CAPE, 1881-2004, `RET = 0.270 − 0.177 × ln(CAPE)`, R² 0.35 (34-40% across
  earnings measures). Asness (AQR 2012, "An Old Friend: The Stock Market's Shiller P/E",
  https://www.aqr.com/-/media/AQR/Documents/Insights/White-Papers/An-Old-Friend-The-Stock-Markets-Shiller-PE.pdf):
  S&P 500 average real 10-year return 10.3% from the cheapest Shiller P/E decile (5.2-9.6) and 0.5%
  from the most expensive (25.1-46.1), 1926-2012, with a worst case of −4.4% in the ninth decile.
  ERN Part 3 (https://earlyretirementnow.com/2016/12/21/the-ultimate-guide-to-safe-withdrawal-rates-part-3-equity-valuation/):
  next-10-year real return about 9% below CAPE 15, about 3% at 20-30, below −1% above 30.
- **Sentence for the methodology page:** "The return estimate borrows its shape from Early Retirement
  Now's CAPE-based withdrawal rule and is close to the earnings-based half of AQR's published model;
  CAPE has explained about a third of the variation in past 10-year US returns, so the estimate is a
  planning number, not a forecast."

## 6. Safe withdrawal rates over long horizons and outside the US

### Early Retirement Now (US, S&P 500 and 10-year Treasuries, monthly from 1871)

- Part 1 (https://earlyretirementnow.com/2016/12/07/the-ultimate-guide-to-safe-withdrawal-rates-part-1/):
  4% with 50/50 succeeds 95% of the time over 30 years and 65% over 60 years; "3.5% is the new 4%".
- Part 19 (https://earlyretirementnow.com/2017/09/13/the-ultimate-guide-to-safe-withdrawal-rates-part-19-equity-glidepaths/):
  60-year fail-safe (end at zero), 80% stocks, 1871-2015: **3.14%**. With CAPE above 20 at the start,
  the best fixed allocation (75% stocks) gives 3.25%.
- Part 3: over 60 years at CAPE 20-30 with 100% stocks, the 4% rule succeeds 72% of the time.
- Clean 100%-stock and 75/25 fail-safe figures are in table images and were not extracted.

### Pfau 2010, international

Wade D. Pfau, "An International Perspective on Safe Withdrawal Rates: The Demise of the 4 Percent
Rule?", *Journal of Financial Planning*, December 2010; primary PDF:
https://www.financialplanningassociation.org/sites/default/files/2021-10/DEC10%20JFP%20Pfau%20PDF.pdf

- 17 developed countries (Dimson-Marsh-Staunton data), retirements 1900-1979, 30 years, inflation-
  adjusted withdrawals, with the best allocation chosen in hindsight (so optimistic).
- 4% was safe in only 4 of 17: Canada 4.42%, Sweden 4.23%, Denmark 4.08%, US 4.02%. Others include UK
  3.77%, Australia 3.68%, Spain 2.56%, Italy 1.56%, Belgium 1.46%, France 1.25%, Germany 1.14%, Japan
  0.47%. A fixed 50/50 split "would have failed at some point in all 17 countries."

### Anarkulova, Cederburg, O'Doherty (and Sias in the published version)

"The Safe Withdrawal Rate: Evidence from a Broad Sample of Developed Markets".

- Published: *Journal of Pension Economics and Finance* 24(3), July 2025 (online 2025-02-17),
  doi 10.1017/S1474747225000010. Abstract: **2.31%** at a 5% chance of ruin.
  https://www.cambridge.org/core/journals/journal-of-pension-economics-and-finance/article/safe-withdrawal-rate-evidence-from-a-broad-sample-of-developed-markets/5D6C1EBBAFE135FC27D236C9F46E677F
- 2023 working paper (read from a mirror): 38 developed countries, 1890-2019, monthly real returns;
  countries chosen by an ex ante development test so that later failures (and closed exchanges) are
  kept in, which is the survivorship point. Block bootstrap (average block 120 months), 60/40 domestic
  stocks and bonds, horizon to the death of the last survivor of a 65-year-old couple. SWR at 5% ruin:
  2.26% (developed sample) against 4.22% (US post-1925). The 4% rule fails 17.4% of the time in the
  developed sample and 3.5% in the US. 100% stocks: 1.85%.

### What this means for the site

The site's backtest uses surviving JST countries and US CAPE, and its rule cuts spending rather than
holding it fixed, so these figures are not directly comparable. They do bound the honesty statement:
on US data alone 60-year fixed withdrawals have survived at about 3.1-3.5%; on a broad developed sample
that keeps the failures, a fixed 30-plus-year withdrawal was safe only near 2.3%.

## Not found or not verified

- UBS World and World ex-US real returns ending 2025 (not in the free 2026 summary).
- Research Affiliates' current figures (click-through licence not accepted).
- Asness-Ilmanen R² of 0.24 for CAPE timing (extract only).
- Kitces on CAPE and safe withdrawal rates (page returned 403).
