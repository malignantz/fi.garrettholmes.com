# Data files and their terms

The code in this repository is MIT-licensed. These files are not code and have their own terms.

## `returns.json`: CC BY-NC-SA 4.0

This file is adapted from the Jordà-Schularick-Taylor Macrohistory Database, release 6
(https://www.macrohistory.net/database/), consulted 2026-12-31. Cite as:

- Òscar Jordà, Katharina Knoll, Dmitry Kuvshinov, Moritz Schularick and Alan M. Taylor (2019),
  "The Rate of Return on Everything, 1870–2015", *Quarterly Journal of Economics* 134(3), 1225-1298.
- Òscar Jordà, Moritz Schularick and Alan M. Taylor (2017), "Macrofinancial History and the New
  Business Cycle Facts", *NBER Macroeconomics Annual 2016*, volume 31, University of Chicago Press.

Changes made: annual real returns computed from the JST series; countries other than the US combined
into one GDP-weighted ex-US stock series; US stock and bond returns, inflation and CAPE taken from
Robert J. Shiller's online data (https://shillerdata.com). The series are kept separate; the 60/40
US/ex-US mix is made by the engine, not stored in the file. How each column was built is in
`docs/research/data-construction.md`, and `research/build_series.py` rebuilds the file.

Licensed under the Creative Commons Attribution-NonCommercial-ShareAlike 4.0 International License
(https://creativecommons.org/licenses/by-nc-sa/4.0/): give credit to the sources above (attribution),
non-commercial use only, and share adaptations under the same licence. No warranty.

Shiller's data carries no stated licence. It is used here with credit, and this notice does not
claim to license it: Robert J. Shiller, *Irrational Exuberance* data, https://shillerdata.com.

## `defaults.json`: quoted facts, each with its source

Dated market values quoted from their publishers: Shiller (US CAPE), Siblis Research (ex-US CAPE,
quoted with credit and a link as its terms allow, entered by hand), the Federal Reserve via FRED
(TIPS yield) and the US Bureau of Labor Statistics (inflation). No Creative Commons licence applies
to this file; the Siblis figure stays under Siblis's terms of use.

## `savings-returns.json`: worked out from Shiller's data

Nominal yearly total returns of US stocks from 1951, used only to estimate past pay from a portfolio.
Worked out by `research/savings_returns.py` from Robert J. Shiller's online data
(https://shillerdata.com), which carries no stated licence; it is used with credit, and this notice
does not claim to license it. It contains nothing from the JST database.

## `ssa.json`: public domain

Tables published by the US Social Security Administration (average wage index, taxable maximum,
bend points, cost-of-living adjustments, retirement ages). Works of the US federal government are
not subject to copyright in the United States (17 U.S.C. § 105). Sources are in
`docs/research/social-security.md`.
