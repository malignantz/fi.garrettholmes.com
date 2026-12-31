"""Build src/data/returns.json (and research/out/*.csv) from the downloaded source files.

Usage (from the repo root; the files in research/raw are untrusted data, so run isolated):
    research/.venv/bin/python -I research/build_series.py \
        research/raw/shiller/ie_data.xls research/raw/jst/JSTdatasetR6.xlsx \
        [research/raw/shiller_yale/ie_data.xls]

The optional third file (the old Yale copy) is only compared with the current file, never used.

Outputs
    src/data/returns.json            the shipped annual series (docs/spec/data-format.md)
    research/out/series.csv          every series at full precision, plus variants
    research/out/exus_countries.csv  per-country USD real returns and GDP weights
    research/out/build_report.txt    cross-checks and summary statistics

Every construction choice is documented in docs/research/data-construction.md. In short:
    usStock    Shiller real total return, January-average to January-average, dividends
               reinvested monthly, deflated by Shiller's CPI.
    inflation  Shiller CPI, January to January.
    capeUS     Shiller CAPE (P/E10) for January of the year; null before 1881.
    usBond     Shiller's "real total bond returns" index (10-year Treasury), January to January.
    bill       JST USA bill_rate (nominal), deflated by US CPI December to December.
    exUsStock  JST equity total returns for the 15 non-US countries that have them, converted to
               USD, deflated by US CPI December to December, weighted by previous-year GDP in USD,
               rebalanced yearly. Exchange-rate fixes for Germany 1914-24 and 1945-50, Spain and
               Portugal closures, and a fill for Japan 1946-47 (see FIXES below).
"""

from __future__ import annotations

import datetime as dt
import json
import math
import sys
from pathlib import Path

import numpy as np
import pandas as pd

HERE = Path(__file__).resolve().parent
ROOT = HERE.parent
OUT = HERE / "out"
JSON_OUT = ROOT / "src" / "data" / "returns.json"

FIRST, LAST = 1871, 2020
YEARS = list(range(FIRST, LAST + 1))

EX_US = ["AUS", "BEL", "CHE", "DEU", "DNK", "ESP", "FIN", "FRA", "GBR", "ITA", "JPN", "NLD",
         "NOR", "PRT", "SWE"]  # Canada and Ireland have no equity returns in JST R6

# JST gdp is in local currency with a different unit per country (JST documentation R6, section
# headings "GDP (millions AUD)" etc.). Multiply by this factor to get billions of local currency.
GDP_UNIT = {"AUS": 1e-3, "BEL": 1e-3, "CHE": 1e-3, "DEU": 1.0, "DNK": 1.0, "ESP": 1e-3, "FIN": 1e-3,
            "FRA": 1.0, "GBR": 1.0, "ITA": 1.0, "JPN": 1e3, "NLD": 1e-3, "NOR": 1e-3, "PRT": 1e-3,
            "SWE": 1e-3, "USA": 1.0}

# --- Exchange-rate and equity fixes -------------------------------------------------------------
# JST xrusd (local currency per USD) mixes annual averages (most countries before 1946),
# black-market rates (Reinhart-Rogoff, roughly 1946-1960) and end-of-period IMF rates. Equity
# returns are year-end to year-end. Where that mismatch produces absurd single-year returns we
# replace the rate used for returns with a year-end (December) rate, or spread the change evenly.
# GDP weights (a flow over the year) keep JST's rate except where it is missing or unusable.

# Germany: December averages of daily New York rates, Federal Reserve Board, Banking and Monetary
# Statistics 1914-1941 (1943), Table 171, p. 671, converted to marks per USD (100 / cents). JST
# units: paper marks are scaled by 1e-12 (1 Reichsmark = 1e12 paper marks). No New York quotes
# exist from April 1917 to September 1919, so 1917 and 1918 keep JST's annual value.
DEU_DEC = {
    1913: 100 / 23.7109 * 1e-12,
    1914: 100 / 22.3281 * 1e-12,
    1915: 100 / 19.4171 * 1e-12,
    1916: 100 / 17.5613 * 1e-12,
    # 1917, 1918: JST value kept (no quotations)
    1919: 100 / 2.1000 * 1e-12,
    1920: 100 / 1.3700 * 1e-12,
    1921: 100 / 0.5258 * 1e-12,
    1922: 100 / 0.0136 * 1e-12,
    1923: 100 / 0.0227 * 1e9 * 1e-12,   # 0.0227 cents per billion paper marks -> 4.405 RM
    1924: 100 / 23.8031,                 # cents per gold Reichsmark
}

# Germany 1945-1949: JST has no 1945 rate; 1946-49 are parallel-market rates that straddle the
# June 1948 Reichsmark->Deutsche Mark reform and give 1949 a +700% dollar return. Replace
# 1945-1949 by geometric interpolation between JST's end-1944 rate (Klovland, December value)
# and its 1950 rate (IMF). The 1945-50 cumulative dollar return depends only on the end points,
# so this changes the timing inside those six years, not the total.
DEU_INTERP = (1944, 1950)

# Japan 1946-1947: JST has no equity return (exchange closed August 1945 to May 1949). Filled
# with the unofficial back-calculated Nikkei 225 price change (year-end 1945 40.53, 1946 28.72,
# 1947 39.31; en.wikipedia.org/wiki/Nikkei_225), dividends assumed zero. Two-year total -3%
# nominal; the dollar loss in those years comes from the yen (6.9 -> 238 per USD).
JPN_FILL = {1946: 28.72 / 40.53 - 1, 1947: 39.31 / 28.72 - 1}


def log(msg: str, report: list[str]) -> None:
    print(msg)
    report.append(msg)


# --- Shiller ------------------------------------------------------------------------------------

def load_shiller(path: str) -> pd.DataFrame:
    import warnings
    with warnings.catch_warnings():
        warnings.simplefilter("ignore")
        raw = pd.read_excel(path, sheet_name="Data", header=None, engine="xlrd")
    rows = []
    for i in range(8, len(raw)):
        d = raw.iat[i, 0]
        if not isinstance(d, (int, float)) or pd.isna(d):
            continue
        year = int(d)
        month = int(round((float(d) - year) * 100))
        rows.append({
            "year": year, "month": month,
            "P": float(raw.iat[i, 1]), "D": float(raw.iat[i, 2]) if pd.notna(raw.iat[i, 2]) else np.nan,
            "CPI": float(raw.iat[i, 4]), "GS10": float(raw.iat[i, 6]),
            "realTRP": float(raw.iat[i, 9]),
            "CAPE": float(raw.iat[i, 12]) if pd.notna(raw.iat[i, 12]) else np.nan,
            "bondNomM": float(raw.iat[i, 17]) if pd.notna(raw.iat[i, 17]) else np.nan,
            "bondRealIdx": float(raw.iat[i, 18]) if pd.notna(raw.iat[i, 18]) else np.nan,
        })
    df = pd.DataFrame(rows)
    assert (df.month.between(1, 12)).all()
    return df.set_index(["year", "month"]).sort_index()


def shiller_annual(sh: pd.DataFrame, report: list[str]) -> dict:
    # Own total-return index: monthly reinvestment of D/12 (Shiller's dividend is an annual rate).
    sh = sh.loc[(slice(1871, 2021), slice(None)), :].copy()
    tr = [1.0]
    P = sh.P.values
    D = sh.D.values
    for t in range(1, len(sh)):
        tr.append(tr[-1] * (P[t] + D[t] / 12.0) / P[t - 1])
    sh["trNom"] = tr
    sh["trReal"] = sh.trNom / sh.CPI * sh.CPI.iloc[0]
    # Cross-check against Shiller's own real total return price column.
    a = sh.trReal / sh.trReal.iloc[0]
    b = sh.realTRP / sh.realTRP.iloc[0]
    maxrel = float(((a - b).abs() / b).max())
    log(f"Shiller: own real TR index vs Shiller column, max relative difference {maxrel:.2e}", report)
    assert maxrel < 1e-6, "own total-return index disagrees with Shiller's column"

    def jan(col, y):
        return float(sh.at[(y, 1), col])

    def dec(col, y):
        return float(sh.at[(y, 12), col])

    out = {k: {} for k in ["usStock", "inflation", "usBond", "capeUS", "inflationDec", "usStockNomDec",
                          "usStockNomJan"]}
    for y in YEARS:
        out["usStock"][y] = jan("trReal", y + 1) / jan("trReal", y) - 1
        out["usStockNomJan"][y] = jan("trNom", y + 1) / jan("trNom", y) - 1
        out["inflation"][y] = jan("CPI", y + 1) / jan("CPI", y) - 1
        out["usBond"][y] = jan("bondRealIdx", y + 1) / jan("bondRealIdx", y) - 1
        c = jan("CAPE", y)
        out["capeUS"][y] = None if math.isnan(c) else c
        if y == FIRST:  # no December 1870 in Shiller's file: use January to January
            out["inflationDec"][y] = out["inflation"][y]
            out["usStockNomDec"][y] = float("nan")
        else:
            out["inflationDec"][y] = dec("CPI", y) / dec("CPI", y - 1) - 1
            out["usStockNomDec"][y] = dec("trNom", y) / dec("trNom", y - 1) - 1
    # Bond cross-check: product of monthly nominal returns deflated by CPI equals the real index.
    maxd = 0.0
    for y in YEARS:
        prod = 1.0  # Shiller's monthly bond return in row m is the return from month m to m+1
        for m in range(1, 13):
            prod *= sh.at[(y, m), "bondNomM"]
        real = prod * jan("CPI", y) / jan("CPI", y + 1) - 1
        maxd = max(maxd, abs(real - out["usBond"][y]))
    log(f"Shiller: bond real index vs monthly nominal bond returns deflated, max diff {maxd:.2e}", report)
    return out


# --- JST ----------------------------------------------------------------------------------------

def load_jst(path: str) -> pd.DataFrame:
    df = pd.read_excel(path, sheet_name=0, engine="openpyxl")
    return df


def series(df: pd.DataFrame, iso: str, col: str) -> dict[int, float]:
    g = df[df.iso == iso].set_index("year")[col]
    return {int(y): float(v) for y, v in g.items() if pd.notna(v)}


def geo_interp(d: dict[int, float], a: int, b: int) -> dict[int, float]:
    """Return a copy of d with years strictly between a and b replaced by geometric interpolation."""
    out = dict(d)
    va, vb = d[a], d[b]
    for y in range(a + 1, b):
        out[y] = va * (vb / va) ** ((y - a) / (b - a))
    return out


def build_exus(jst: pd.DataFrame, infl_dec: dict[int, float], report: list[str]) -> dict:
    countries = {}
    fixes_log = []
    for iso in EX_US:
        eq = series(jst, iso, "eq_tr")
        interp_flag = series(jst, iso, "eq_tr_interp")
        xr = series(jst, iso, "xrusd")
        gdp = series(jst, iso, "gdp")
        xr_ret = dict(xr)
        xr_gdp = dict(xr)
        if iso == "DEU":
            for y, v in DEU_DEC.items():
                fixes_log.append(f"DEU {y}: year-end rate {v:.6g} (JST {xr.get(y, float('nan')):.6g})")
                xr_ret[y] = v
            a, b = DEU_INTERP
            xr_ret = geo_interp(xr_ret, a, b)
            xr_gdp = geo_interp(xr_gdp | {a: xr[a], b: xr[b]}, a, b)
            fixes_log.append(f"DEU {a + 1}-{b - 1}: rate interpolated geometrically between {a} and {b}")
        if iso == "JPN":
            for y, v in JPN_FILL.items():
                assert y not in eq
                eq[y] = v
                fixes_log.append(f"JPN {y}: equity return filled {v:+.4f} (Nikkei back-calculation, no dividends)")
        # Closures that JST spreads geometrically (eq_tr_interp == 1): spread the currency the same way.
        flagged = sorted(y for y, f in interp_flag.items() if f == 1)
        if flagged:
            runs = []
            for y in flagged:
                if runs and y == runs[-1][1] + 1:
                    runs[-1][1] = y
                else:
                    runs.append([y, y])
            for s, e in runs:
                xr_ret = geo_interp(xr_ret, s - 1, e)
                fixes_log.append(f"{iso} {s}-{e}: exchange closure; rate interpolated between {s - 1} and {e}")
        # USD GDP for weights; fill gaps by log-linear interpolation of USD GDP.
        gusd = {y: gdp[y] * GDP_UNIT[iso] / xr_gdp[y] for y in gdp if y in xr_gdp}  # billions USD
        ys = sorted(gusd)
        for y in range(ys[0], ys[-1] + 1):
            if y not in gusd:
                lo = max(k for k in ys if k < y)
                hi = min(k for k in ys if k > y)
                gusd[y] = gusd[lo] * (gusd[hi] / gusd[lo]) ** ((y - lo) / (hi - lo))
                fixes_log.append(f"{iso} {y}: USD GDP (weight) interpolated between {lo} and {hi}")
        usd_real, usd_real_raw = {}, {}
        for y in YEARS:
            if y in eq and (y - 1) in xr_ret and y in xr_ret and (y - 1) in gusd:
                fx = xr_ret[y - 1] / xr_ret[y]  # USD per local currency, end over start
                usd_real[y] = (1 + eq[y]) * fx / (1 + infl_dec[y]) - 1
            # As recorded by JST, no fixes, for comparison.
            eqr = series(jst, iso, "eq_tr")
            if y in eqr and (y - 1) in xr and y in xr:
                usd_real_raw[y] = (1 + eqr[y]) * xr[y - 1] / xr[y] / (1 + infl_dec[y]) - 1
        countries[iso] = {"usd": usd_real, "raw": usd_real_raw, "gdpusd": gusd}

    gdpw, eqw, raw_gdpw, ncount, weights = {}, {}, {}, {}, {}
    for y in YEARS:
        avail = [c for c in EX_US if y in countries[c]["usd"]]
        w = {c: countries[c]["gdpusd"][y - 1] for c in avail}
        tot = sum(w.values())
        weights[y] = {c: w[c] / tot for c in avail}
        gdpw[y] = sum(weights[y][c] * countries[c]["usd"][y] for c in avail)
        eqw[y] = sum(countries[c]["usd"][y] for c in avail) / len(avail)
        ncount[y] = len(avail)
        availr = [c for c in EX_US if y in countries[c]["raw"] and (y - 1) in countries[c]["gdpusd"]]
        wr = {c: countries[c]["gdpusd"][y - 1] for c in availr}
        tr = sum(wr.values())
        raw_gdpw[y] = sum(wr[c] / tr * countries[c]["raw"][y] for c in availr)
    for line in fixes_log:
        log("  fix: " + line, report)
    return {"gdp": gdpw, "equal": eqw, "rawGdp": raw_gdpw, "n": ncount, "weights": weights,
            "countries": countries}


# --- statistics ---------------------------------------------------------------------------------

def stats(xs: list[float]) -> dict:
    a = np.array(xs)
    geo = float(np.exp(np.log1p(a).mean()) - 1)
    return {"mean": float(a.mean()), "geo": geo, "vol": float(a.std(ddof=1)), "min": float(a.min()),
            "max": float(a.max())}


def worst_window(d: dict[int, float], years: list[int], n: int) -> tuple[float, int]:
    best = (float("inf"), 0)
    for i in range(len(years) - n + 1):
        ys = years[i:i + n]
        g = math.prod(1 + d[y] for y in ys) ** (1 / n) - 1
        if g < best[0]:
            best = (g, ys[0])
    return best


def main(argv: list[str]) -> int:
    if len(argv) not in (2, 3):
        print(__doc__)
        return 2
    shiller_path, jst_path = argv[0], argv[1]
    yale_path = argv[2] if len(argv) == 3 else None
    OUT.mkdir(exist_ok=True)
    report: list[str] = []
    sh = load_shiller(shiller_path)
    us = shiller_annual(sh, report)
    jst = load_jst(jst_path)
    if yale_path:
        # Compare the annual 1871-2020 series built from the old Yale copy with the current file.
        old = shiller_annual(load_shiller(yale_path), [])
        log("Old Yale copy vs current shillerdata.com file, annual series 1871-2020:", report)
        for key in ("usStock", "inflation", "usBond", "capeUS"):
            diffs = [(y, old[key][y], us[key][y]) for y in YEARS
                     if (old[key][y] is None) != (us[key][y] is None)
                     or (old[key][y] is not None and abs(old[key][y] - us[key][y]) > 1e-12)]
            if not diffs:
                log(f"  {key}: identical", report)
            else:
                mx = max(abs((a or 0) - (b or 0)) for _, a, b in diffs)
                log(f"  {key}: {len(diffs)} years differ, max abs difference {mx:.3g}; first: "
                    + ", ".join(f"{y} {a} -> {b}" for y, a, b in diffs[:5]), report)

    # Bills: JST USA bill_rate, nominal, deflated by US CPI December to December.
    bill_nom = series(jst, "USA", "bill_rate")
    bill = {y: (1 + bill_nom[y]) / (1 + us["inflationDec"][y]) - 1 for y in YEARS}

    ex = build_exus(jst, us["inflationDec"], report)

    # Cross-check: JST's own USA equity series vs Shiller.
    jus = series(jst, "USA", "eq_tr")
    yrs = [y for y in YEARS if y in jus and y >= 1872]
    d_nom = [jus[y] - us["usStockNomDec"][y] for y in yrs]
    jus_real = {y: (1 + jus[y]) / (1 + us["inflationDec"][y]) - 1 for y in yrs}
    d_real = [jus_real[y] - us["usStock"][y] for y in yrs]
    log("", report)
    log("Cross-check, JST USA eq_tr vs Shiller (1872-2020):", report)
    log(f"  JST nominal minus Shiller Dec-to-Dec nominal: mean {np.mean(d_nom):+.4f}, mean abs "
        f"{np.mean(np.abs(d_nom)):.4f}, max abs {np.max(np.abs(d_nom)):.4f}, corr "
        f"{np.corrcoef([jus[y] for y in yrs], [us['usStockNomDec'][y] for y in yrs])[0, 1]:.4f}", report)
    log(f"  JST real (Dec-Dec CPI) minus Shiller real Jan-to-Jan: mean {np.mean(d_real):+.4f}, mean abs "
        f"{np.mean(np.abs(d_real)):.4f}, corr "
        f"{np.corrcoef([jus_real[y] for y in yrs], [us['usStock'][y] for y in yrs])[0, 1]:.4f}", report)
    for a, b in [(1872, 2020), (1881, 2020), (1900, 2020)]:
        yy = list(range(a, b + 1))
        log(f"  geometric mean real {a}-{b}: JST {stats([jus_real[y] for y in yy])['geo']:.4%}, "
            f"Shiller Jan-Jan {stats([us['usStock'][y] for y in yy])['geo']:.4%}", report)

    # --- write returns.json -------------------------------------------------------------------
    r6 = lambda v: round(float(v), 6)  # noqa: E731
    data = {
        "meta": {
            "built": dt.date.today().isoformat(),
            "licence": "CC BY-NC-SA 4.0",
            "licenceNote": ("Derived in part from the JST Macrohistory Database (CC BY-NC-SA 4.0); this file "
                            "is shared under the same licence. Non-commercial use only, with attribution."),
            "sources": [
                {"name": "Robert J. Shiller, U.S. stock market data (ie_data.xls, version saved 2026-12-04)",
                 "url": "https://shillerdata.com",
                 "terms": "Published freely by the author; cite the source. Used for usStock, usBond, inflation, capeUS."},
                {"name": "Jorda-Schularick-Taylor Macrohistory Database, release 6 (JSTdatasetR6.xlsx)",
                 "url": "https://www.macrohistory.net/database/",
                 "terms": ("CC BY-NC-SA 4.0. Cite: Jorda, Schularick and Taylor (2017), Macrofinancial History and the "
                           "New Business Cycle Facts, NBER Macroeconomics Annual 31; Jorda, Knoll, Kuvshinov, Schularick "
                           "and Taylor (2019), The Rate of Return on Everything, 1870-2015, QJE 134(3). Used for exUsStock "
                           "and bill.")},
                {"name": "Board of Governors of the Federal Reserve System, Banking and Monetary Statistics 1914-1941 (1943), Table 171, p. 671",
                 "url": "https://fraser.stlouisfed.org/title/banking-monetary-statistics-1914-1941-38",
                 "terms": "US government publication, public domain. December mark-dollar rates for Germany 1913-1924."},
                {"name": "Nikkei 225, unofficial back-calculated year-end levels 1945-1947 (via Wikipedia)",
                 "url": "https://en.wikipedia.org/wiki/Nikkei_225",
                 "terms": "Used only to fill Japan 1946-1947 equity returns, missing in JST."},
            ],
            "notes": [
                "All returns are real (US CPI) total returns for the calendar year, decimals rounded to 6 places.",
                "usStock: Shiller S&P composite, dividends reinvested monthly, January-average to January-average (return for year Y = January Y+1 over January Y), deflated by Shiller CPI.",
                "inflation: Shiller CPI, January Y+1 over January Y. capeUS: Shiller P/E10 for January of the year.",
                "usBond: Shiller real total bond return index (10-year Treasury, from GS10), January to January.",
                "bill: JST USA bill_rate (nominal short rate), deflated by US CPI December to December.",
                "exUsStock: JST eq_tr for 15 countries (AUS BEL CHE DEU DNK ESP FIN FRA GBR ITA JPN NLD NOR PRT SWE), converted to USD with JST xrusd, deflated by US CPI December to December, weighted by previous-year GDP in USD, rebalanced yearly; weights renormalised over countries with data. Countries enter when JST data starts (DNK 1873, NOR 1881, JPN 1886, FIN 1896, NLD/ESP/CHE 1900).",
                "exUsStock timing: JST returns are year-end to year-end; Shiller's are January-average to January-average. The mismatch is accepted.",
                "exUsStock fixes: Germany 1913-1924 uses December New York exchange rates (Fed Banking and Monetary Statistics); Germany 1945-1949 exchange rates interpolated between 1944 and 1950; Spain 1937-40 and Portugal 1975-77 exchange closures spread like JST spreads the equity loss; Japan 1946-47 equity filled from the Nikkei back-calculation. Market collapses stay in the series.",
                "Countries that ceased to be investable (Russia 1917, China 1949) are not in JST, so exUsStock has survivorship bias.",
                "Construction details and every judgement call: docs/research/data-construction.md in the project repository.",
            ],
        },
        "firstYear": FIRST,
        "lastYear": LAST,
        "usStock": [r6(us["usStock"][y]) for y in YEARS],
        "exUsStock": [r6(ex["gdp"][y]) for y in YEARS],
        "usBond": [r6(us["usBond"][y]) for y in YEARS],
        "bill": [r6(bill[y]) for y in YEARS],
        "inflation": [r6(us["inflation"][y]) for y in YEARS],
        "capeUS": [None if us["capeUS"][y] is None else round(us["capeUS"][y], 2) for y in YEARS],
    }
    JSON_OUT.parent.mkdir(parents=True, exist_ok=True)
    text = json.dumps(data, indent=1, ensure_ascii=False)
    # Put each array on one line to keep the file small and readable.
    text = json.dumps(data["meta"], indent=2, ensure_ascii=False)
    body = ",\n".join(
        [f'  "meta": {text.replace(chr(10), chr(10) + "  ")}', f'  "firstYear": {FIRST}', f'  "lastYear": {LAST}']
        + [f'  "{k}": {json.dumps(data[k])}' for k in ["usStock", "exUsStock", "usBond", "bill", "inflation", "capeUS"]]
    )
    JSON_OUT.write_text("{\n" + body + "\n}\n")
    size = JSON_OUT.stat().st_size
    log(f"\nwrote {JSON_OUT.relative_to(ROOT)} ({size} bytes)", report)
    assert size < 50_000

    # --- CSVs ---------------------------------------------------------------------------------
    rows = []
    for y in YEARS:
        rows.append({
            "year": y, "usStock": us["usStock"][y], "exUsGdp": ex["gdp"][y], "exUsEqual": ex["equal"][y],
            "exUsGdpAsRecorded": ex["rawGdp"][y], "nCountries": ex["n"][y], "usBond": us["usBond"][y],
            "bill": bill[y], "billNominal": bill_nom[y], "inflation": us["inflation"][y],
            "inflationDec": us["inflationDec"][y], "capeUS": us["capeUS"][y],
            "usStockNominalJan": us["usStockNomJan"][y], "usStockNominalDec": us["usStockNomDec"][y],
            "jstUsaNominal": jus.get(y), "jstUsaRealDec": jus_real.get(y),
        })
    pd.DataFrame(rows).to_csv(OUT / "series.csv", index=False)
    crow = []
    for y in YEARS:
        row = {"year": y}
        for c in EX_US:
            row[f"{c}_usdReal"] = ex["countries"][c]["usd"].get(y)
            row[f"{c}_weight"] = ex["weights"][y].get(c)
        crow.append(row)
    pd.DataFrame(crow).to_csv(OUT / "exus_countries.csv", index=False)

    # --- summary statistics -------------------------------------------------------------------
    log("\nSummary statistics (real, from the unrounded series):", report)
    mix = lambda y, exs: 0.6 * us["usStock"][y] + 0.4 * exs[y]  # noqa: E731
    for a, b in [(1871, 2020), (1880, 2020), (1881, 2020), (1900, 2020)]:
        yy = list(range(a, b + 1))
        parts = {
            "US": [us["usStock"][y] for y in yy],
            "exUS gdp": [ex["gdp"][y] for y in yy],
            "exUS equal": [ex["equal"][y] for y in yy],
            "exUS as recorded": [ex["rawGdp"][y] for y in yy],
            "60/40 gdp": [mix(y, ex["gdp"]) for y in yy],
            "60/40 equal": [mix(y, ex["equal"]) for y in yy],
            "60/40 as recorded": [mix(y, ex["rawGdp"]) for y in yy],
            "usBond": [us["usBond"][y] for y in yy],
            "bill": [bill[y] for y in yy],
            "inflation": [us["inflation"][y] for y in yy],
        }
        log(f" {a}-{b}:", report)
        for k, v in parts.items():
            s = stats(v)
            log(f"   {k:18s} mean {s['mean']:7.2%}  geo {s['geo']:7.2%}  vol {s['vol']:6.2%}  "
                f"min {s['min']:8.2%}  max {s['max']:8.2%}", report)
    yy = list(range(1881, 2021))
    for name, d in [("US", us["usStock"]), ("exUS gdp", ex["gdp"]), ("exUS equal", ex["equal"]),
                    ("60/40 gdp", {y: mix(y, ex["gdp"]) for y in YEARS})]:
        worst = sorted(yy, key=lambda y: d[y])[:5]
        w10 = worst_window(d, yy, 10)
        w20 = worst_window(d, yy, 20)
        log(f" {name}: worst years " + ", ".join(f"{y} {d[y]:.1%}" for y in worst)
            + f"; worst 10y {w10[0]:.2%}/yr from {w10[1]}; worst 20y {w20[0]:.2%}/yr from {w20[1]}", report)
    (OUT / "build_report.txt").write_text("\n".join(report) + "\n")
    return 0


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
