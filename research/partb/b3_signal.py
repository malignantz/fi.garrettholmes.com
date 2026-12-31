"""B3 (valuation signal): build the ex-US valuation proxy from JST dividend yields.

JST release 6 has no earnings, so there is no ex-US CAPE before 1999. It does have each country's
dividend yield, `eq_dp[t] = dividend[t] / price[t]` (price at the end of year t; JST documentation
R6). The proxy is built as follows; every choice was fixed before any backtest was run.

1. Ex-US dividend yield for January of year y: the GDP-weighted mean of `eq_dp[y-1]` over the
   ex-US countries in the return series that year, with the same weights as `exUsStock` for year y
   (previous-year GDP in dollars; research/out/exus_countries.csv), renormalised over countries
   whose `eq_dp[y-1]` exists. End-of-year dividends are known (roughly) by the January decision.
2. US dividend yield on the same basis: JST's `eq_dp` for the USA (from Shiller's data).
3. Smoothing: trailing 5-year mean of each yearly aggregate (years y-5 .. y-1). Variants 1 and 10.
4. Mapping to the earnings-yield scale (main construction, "relative"): assume ex-US firms paid out
   the same share of (cyclically adjusted) earnings as US firms in the same year, so
       eyEx(y)      = (1 / capeUS(y)) * dyEx(y) / dyUS(y)
       valuationEx  = 1 / eyEx = capeUS(y) * dyUS(y) / dyEx(y)       (a CAPE-like number)
   This uses no fitted constant and no future data. It is the same move as current-values.md's
   "US/ex-US ratio applied to Shiller's US CAPE".
   Comparison constructions: "scaled-full", eyEx = k * dyEx with k the full-sample (1881-2020) ratio
   of mean US 1/CAPE to mean smoothed US dividend yield (uses the whole history: look-ahead), and
   "scaled-expanding", the same with k from years up to y only (real time).

Writes research/out/b3/valuation_ex.csv (all constructions, unrounded) and
research/out/b3/returns-b3.json (src/data/returns.json plus `valuationEx` from the main
construction, rounded to 2 places like capeUS). src/data/returns.json is never written.

    research/.venv/bin/python -I research/partb/b3_signal.py research/raw/jst/JSTdatasetR6.xlsx

The JST file is untrusted data: it is read with openpyxl (no macros), and only numeric cells of
named columns are used.
"""

from __future__ import annotations

import csv
import json
import math
import sys
from pathlib import Path

import pandas as pd

HERE = Path(__file__).resolve().parent
RESEARCH = HERE.parent
sys.path.insert(0, str(RESEARCH))
import rule as R  # noqa: E402

OUT = RESEARCH / "out" / "b3"
COUNTRIES_CSV = RESEARCH / "out" / "exus_countries.csv"
EX_US = ["AUS", "BEL", "CHE", "DEU", "DNK", "ESP", "FIN", "FRA", "GBR", "ITA", "JPN", "NLD",
         "NOR", "PRT", "SWE"]
MAIN = {"construction": "relative", "smooth": 5}
SMOOTHS = (1, 5, 10)


def read_dp(path: str) -> dict[str, dict[int, float]]:
    df = pd.read_excel(path, sheet_name=0, engine="openpyxl")
    out = {}
    for iso in EX_US + ["USA"]:
        g = df[df.iso == iso].set_index("year")["eq_dp"]
        out[iso] = {int(y): float(v) for y, v in g.items() if pd.notna(v) and math.isfinite(float(v))}
    return out


def read_weights() -> dict[int, dict[str, float]]:
    with open(COUNTRIES_CSV) as f:
        rows = list(csv.DictReader(f))
    w = {}
    for r in rows:
        y = int(r["year"])
        w[y] = {c: float(r[f"{c}_weight"]) for c in EX_US if r.get(f"{c}_weight")}
    return w


def trailing(d: dict[int, float], y: int, n: int) -> float | None:
    """Mean of d[y-n .. y-1] over the years present; None if fewer than ceil(n/2) are present."""
    vals = [d[t] for t in range(y - n, y) if t in d]
    if len(vals) < max(1, math.ceil(n / 2)):
        return None
    return sum(vals) / len(vals)


def build(path: str) -> dict:
    dp = read_dp(path)
    weights = read_weights()
    data = R.load_returns()
    first, last = data["firstYear"], data["lastYear"]
    # yearly aggregates, indexed by the dividend year t (end of year t)
    dy_ex_t, ncount = {}, {}
    for y in range(first, last + 1):  # decision year y uses dividend year t = y - 1
        t = y - 1
        w = {c: v for c, v in weights.get(y, {}).items() if t in dp[c]}
        if not w:
            continue
        tot = sum(w.values())
        dy_ex_t[t] = sum(w[c] / tot * dp[c][t] for c in w)
        ncount[t] = len(w)
    dy_us_t = {t: v for t, v in dp["USA"].items()}
    rows = {}
    for y in range(1881, last + 1):
        cape = data["capeUS"][y]
        row = {"year": y, "capeUS": cape, "nCountriesDy": ncount.get(y - 1),
               "dyExRaw": dy_ex_t.get(y - 1), "dyUsRaw": dy_us_t.get(y - 1)}
        for n in SMOOTHS:
            # trailing over dividend years (y-1-n+1 .. y-1) == trailing(d, y, n) with d keyed by t+1
            ex = trailing({t + 1: v for t, v in dy_ex_t.items()}, y, n)
            us = trailing({t + 1: v for t, v in dy_us_t.items()}, y, n)
            row[f"dyEx_s{n}"], row[f"dyUs_s{n}"] = ex, us
            row[f"ratioUsEx_s{n}"] = us / ex if ex and us else None
            row[f"vexRelative_s{n}"] = cape * us / ex if ex and us else None
        rows[y] = row
    # scaled constructions (k from US: mean 1/CAPE over mean smoothed US dividend yield)
    for n in SMOOTHS:
        ys = [y for y in rows if rows[y][f"dyUs_s{n}"]]
        k_full = (sum(1 / rows[y]["capeUS"] for y in ys) / len(ys)) / (sum(rows[y][f"dyUs_s{n}"] for y in ys) / len(ys))
        sum_ey = sum_dy = 0.0
        for y in sorted(rows):
            r = rows[y]
            if r[f"dyUs_s{n}"]:
                sum_ey += 1 / r["capeUS"]
                sum_dy += r[f"dyUs_s{n}"]
            k_exp = sum_ey / sum_dy if sum_dy else None
            ex = r[f"dyEx_s{n}"]
            r[f"kFull_s{n}"] = k_full
            r[f"kExpanding_s{n}"] = k_exp
            r[f"vexScaledFull_s{n}"] = 1 / (k_full * ex) if ex else None
            r[f"vexScaledExpanding_s{n}"] = 1 / (k_exp * ex) if ex and k_exp else None
    return {"rows": rows, "first": first, "last": last}


def key_for(construction: str, smooth: int) -> str:
    return {"relative": "vexRelative", "scaled-full": "vexScaledFull",
            "scaled-expanding": "vexScaledExpanding"}[construction] + f"_s{smooth}"


def series(built: dict, construction: str = "relative", smooth: int = 5) -> dict[int, float | None]:
    k = key_for(construction, smooth)
    return {y: r[k] for y, r in built["rows"].items()}


def write(built: dict) -> None:
    OUT.mkdir(parents=True, exist_ok=True)
    rows = [built["rows"][y] for y in sorted(built["rows"])]
    cols = list(rows[0].keys())
    with open(OUT / "valuation_ex.csv", "w", newline="") as f:
        wr = csv.DictWriter(f, fieldnames=cols)
        wr.writeheader()
        for r in rows:
            wr.writerow({k: ("" if r[k] is None else r[k]) for k in cols})
    raw = json.loads(R.RETURNS_JSON.read_text())
    main = series(built, **MAIN)
    first = raw["firstYear"]
    raw["valuationEx"] = [None if main.get(first + i) is None else round(main[first + i], 2)
                          for i in range(len(raw["capeUS"]))]
    raw["meta"] = {**raw["meta"], "notes": "B3 research copy: src/data/returns.json plus valuationEx, an ex-US "
                   "CAPE-like proxy = capeUS * (US dividend yield / GDP-weighted ex-US dividend yield), both "
                   "yields JST eq_dp of the previous year, 5-year trailing means. Not the shipped data."}
    (OUT / "returns-b3.json").write_text(json.dumps(raw) + "\n")


def main(argv: list[str]) -> int:
    if len(argv) != 1:
        print(__doc__)
        return 2
    built = build(argv[0])
    write(built)
    rows = built["rows"]
    missing = [y for y in rows if rows[y]["vexRelative_s5"] is None]
    print(f"wrote {OUT / 'valuation_ex.csv'} and returns-b3.json; years without main proxy: {missing}")
    for y in (1881, 1900, 1913, 1929, 1950, 1966, 1980, 1990, 2000, 2010, 2020):
        r = rows[y]
        print(f"{y}: capeUS {r['capeUS']:.2f}  dyUS {r['dyUs_s5']:.4f}  dyEx {r['dyEx_s5']:.4f}  "
              f"ratio {r['ratioUsEx_s5']:.3f}  vexRelative {r['vexRelative_s5']:.2f}  "
              f"vexScaledFull {r['vexScaledFull_s5']:.2f}  vexScaledExp {r['vexScaledExpanding_s5']:.2f}  n {r['nCountriesDy']}")
    print(f"kFull_s5 {rows[2020]['kFull_s5']:.4f}")
    return 0


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
