"""Yearly growth of savings in US stocks, for estimating Social Security from a portfolio.

Nominal total return of Shiller's S&P composite, January average to January average, dividends
reinvested monthly: the same construction as usStock in build_series.py, before inflation, and
running past 2020 because it needs no JST data. The last year ends at the latest month in the file.
Dividends not published yet are held at the last one that was.

  python -I research/savings_returns.py research/raw/shiller/ie_data.xls src/data/savings-returns.json
"""
from __future__ import annotations

import json
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
from build_series import load_shiller  # noqa: E402

FIRST = 1951  # the wage index starts here


def main(path: str, out: str) -> None:
    sh = load_shiller(path)
    sh = sh.loc[(slice(FIRST, None), slice(None)), :].copy()
    div = sh.D.ffill().values
    price = sh.P.values
    index = [1.0]
    for t in range(1, len(sh)):
        index.append(index[-1] * (price[t] + div[t] / 12.0) / price[t - 1])
    sh["index"] = index
    last_year, last_month = sh.index[-1]
    returns = {}
    for year in range(FIRST, last_year + 1):
        if (year + 1, 1) in sh.index:
            end = sh.at[(year + 1, 1), "index"]
        elif last_month >= 12:
            end = sh["index"].iloc[-1]
        else:
            break
        returns[str(year)] = round(float(end / sh.at[(year, 1), "index"]) - 1, 4)
    doc = {
        "note": "Nominal total return of US stocks by calendar year (January average to January average; the last year ends at the "
                "latest month in the source file). Used only to estimate past pay from a portfolio. Built by research/savings_returns.py.",
        "source": "Robert J. Shiller, U.S. stock market data (ie_data.xls), https://shillerdata.com",
        "through": f"{last_year}-{last_month:02d}",
        "usStockNominal": returns,
    }
    with open(out, "w", encoding="utf-8") as f:
        json.dump(doc, f, indent=1)
        f.write("\n")
    print(len(returns), "years through", doc["through"])


if __name__ == "__main__":
    main(sys.argv[1], sys.argv[2])
