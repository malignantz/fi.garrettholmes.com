"""Part A item 3 of the research brief: test the build plan's backtest claims.

Usage (after build_series.py, from the repo root):
    research/.venv/bin/python -I research/claims_check.py

Writes research/out/claims-check.json and prints a plain-text report (research/out/claims-check.txt).
docs/research/claims-check.md is written from this output.

Set-up (brief): fee 0, haircut 0, age 40, plan to 100 (60 years), $1,000,000, 60/40 US/ex-US,
100% stocks, floor $30,000, Social Security $1,800/month at 67 counted at 80% (and without),
shock rule cliff on a nominal and on a real basis (harness.make_brief_plan). Headline numbers are then
repeated with fee 0.10%. A last block gives the default case under the frozen rule 1.0.0 defaults
(shock rule off; and, for comparison, switched on as `graduated`), fee 0.10%, with and without
Social Security: claims-check.md, "After the rule was frozen". The very last block repeats it under
the rule 1.1.0 defaults (limit on cuts of 25%): claims-check.md, "Rule 1.1.0".
"""

from __future__ import annotations

import csv
import json
import math
import sys
from pathlib import Path

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE))
import harness as Hn  # noqa: E402
import rule as R  # noqa: E402

OUT = HERE / "out"
LINES: list[str] = []


def say(s: str = "") -> None:
    print(s)
    LINES.append(s)


def geo(xs):
    return math.exp(sum(math.log1p(x) for x in xs) / len(xs)) - 1


def arith(xs):
    return sum(xs) / len(xs)


def load_csv():
    with open(OUT / "series.csv") as f:
        rows = list(csv.DictReader(f))
    return {int(r["year"]): r for r in rows}


def data_variant(data: dict, csvrows: dict, column: str) -> dict:
    """Copy of the shipped data with exUsStock replaced by another construction (rounded to 6 places
    like the shipped file)."""
    d = dict(data)
    d["exUsStock"] = {y: round(float(csvrows[y][column]), 6) for y in data["exUsStock"]}
    return d


def mean_returns(data, csvrows):
    say("== 1. Mean real returns ==")
    res = {}
    for a, b in [(1880, 2020), (1881, 2020), (1871, 2020), (1900, 2020)]:
        ys = list(range(a, b + 1))
        series = {
            "US": [data["usStock"][y] for y in ys],
            "exUS GDP-weighted (shipped)": [data["exUsStock"][y] for y in ys],
            "exUS equal-weighted": [float(csvrows[y]["exUsEqual"]) for y in ys],
            "60/40 GDP-weighted (shipped)": [0.6 * data["usStock"][y] + 0.4 * data["exUsStock"][y] for y in ys],
            "60/40 equal-weighted": [0.6 * data["usStock"][y] + 0.4 * float(csvrows[y]["exUsEqual"]) for y in ys],
        }
        res[f"{a}-{b}"] = {}
        say(f" {a}-{b} ({len(ys)} years)")
        for k, v in series.items():
            res[f"{a}-{b}"][k] = {"geometric": geo(v), "arithmetic": arith(v)}
            say(f"   {k:30s} geometric {geo(v):6.2%}   arithmetic {arith(v):6.2%}")
    return res


def lifetime_returns(paths):
    out = {}
    for y, rows in paths.items():
        out[y] = geo([r["realReturn"] for r in rows])
    return out


def scan_floor(plan, data, lo, hi, step=100):
    """Every floor from lo to hi in steps: list of (floor, failed start years)."""
    ys = R.start_years(data, plan["horizon"])
    res = []
    f = lo
    while f <= hi + 1e-9:
        paths = R.run_historical(R.clone(plan, floor=f), data, ys)
        res.append((f, [y for y, rows in paths.items() if any(r["failed"] for r in rows)]))
        f += step
    return res


def combined_block(data, fee, ss, basis, label, scan=True):
    plan = Hn.make_brief_plan(fee=fee, haircut=0.0, ss=ss, shock={"basis": basis})
    res = Hn.run(plan, data)
    m, s = res["measures"], res["summary"]
    out = {"label": label, "fee": fee, "ss": ss, "basis": basis}
    out["floor3_failed"] = m["failedStartYears"]
    out["touchedFloor"] = m["touchedFloor"]
    out["floorYears"] = m["floorYears"]
    hf = R.highest_floor(plan, data)
    out["highestFloor"] = hf
    if scan:
        sc = scan_floor(plan, data, 20_000, math.floor(R.first_year_target(plan) / 100) * 100)
        passing = [f for f, fails in sc if not fails]
        failing = [f for f, fails in sc if fails]
        out["scanHighestPassing"] = max(passing) if passing else None
        out["scanLowestFailing"] = min(failing) if failing else None
        out["monotone"] = (not failing) or (not passing) or max(passing) < min(failing)
        out["firstFailures"] = next(((f, fl) for f, fl in sc if fl), None)
    tilts = {}
    for t in (1.0, 1.05, 1.10):
        mt = Hn.run(R.clone(plan, tilt=t), data)["measures"]
        tilts[str(t)] = {"failed": mt["failedStartYears"], "touchedFloor": mt["touchedFloor"],
                         "floorYears": mt["floorYears"], "lowestSpend": mt["lowestSpend"],
                         "firstDecadeMedian": mt["firstDecadeMedian"], "lifetimeMedian": mt["lifetimeMedian"]}
    out["tilts"] = tilts
    lf = s["risk"]["largestFall"]
    out["largestFall"] = lf
    # all one-year cuts of 50% or more, and the shock status of the year of the cut
    big = []
    for y, rows in res["paths"].items():
        for k in range(1, len(rows)):
            prev, cur = rows[k - 1]["spendActual"], rows[k]["spendActual"]
            if prev > 0 and 1 - cur / prev >= 0.5:
                big.append({"startYear": y, "year": rows[k]["year"], "age": rows[k]["age"], "fall": 1 - cur / prev,
                            "from": prev, "to": cur, "status": rows[k]["status"]})
    out["cutsOver50"] = len(big)
    out["cutsOver50Years"] = sorted({b["year"] for b in big})
    lr = lifetime_returns(res["paths"])
    out["medianLifetimeReturn"] = R.percentile(list(lr.values()), 0.5)
    out["lifetimeReturnRange"] = (min(lr.values()), max(lr.values()))
    out["shockYearsPerStart"] = m["shockYearsPerStart"]
    out["recoveryYearsPerStart"] = m["recoveryYearsPerStart"]
    out["firstYearTarget"] = R.first_year_target(plan)
    out["measures"] = m
    say(f"-- {label}: fee {fee:.3%}, Social Security {'on' if ss else 'off'}, shock basis {basis}")
    say(f"   today's first-year target (CAPE 39.8/21.5): ${out['firstYearTarget']:,.2f}")
    say(f"   3% floor ($30,000): failing start years {out['floor3_failed'] or 'none'}; "
        f"touched floor {out['touchedFloor']} start years, {out['floorYears']} floor-years")
    say(f"   highest floor never failing (bisection): ${hf['floor']:,.0f} (of {hf['startYearsTested']} start years)"
        + (f"; scan: highest passing ${out['scanHighestPassing']:,.0f}, lowest failing "
           f"{out['scanLowestFailing']}, monotone {out['monotone']}, first failure {out['firstFailures']}" if scan else ""))
    for t, v in tilts.items():
        say(f"   tilt {t}: failed {v['failed'] or 'none'}, touched {v['touchedFloor']} ({v['floorYears']} floor-years), "
            f"lowest ${v['lowestSpend']:,.0f}, first-decade median ${v['firstDecadeMedian']:,.0f}, "
            f"lifetime median ${v['lifetimeMedian']:,.0f}")
    say(f"   largest one-year cut {lf['fall']:.1%}: start {lf['startYear']}, year {lf['year']}, age {lf['age']}, "
        f"${lf['from']:,.0f} -> ${lf['to']:,.0f}; cuts of 50%+: {out['cutsOver50']} (in years {out['cutsOver50Years']})")
    say(f"   median 60-year annualised real portfolio return {out['medianLifetimeReturn']:.2%} "
        f"(range {out['lifetimeReturnRange'][0]:.2%} to {out['lifetimeReturnRange'][1]:.2%})")
    say(f"   shock / recovery years per start year {m['shockYearsPerStart']:.2f} / {m['recoveryYearsPerStart']:.2f}; "
        f"lifetime spending p10 ${m['lifetimeP10']:,.0f}, median ${m['lifetimeMedian']:,.0f}")
    return out


def comparison_block(data, fee, ss, label):
    out = {}
    for rule in ("fixed", "vanguard", "gk", "vpw"):
        plan = Hn.make_brief_plan(fee=fee, ss=ss, rule=rule)
        m = Hn.run(plan, data)["measures"]
        out[rule] = {"failed": m["failedStartYears"], "lowestSpend": m["lowestSpend"],
                     "worstCut": m["worstCut"], "firstDecadeMedian": m["firstDecadeMedian"],
                     "medianEndBalance": m["medianEndBalance"]}
        say(f"   {label} {rule:9s}: failed {len(m['failedStartYears'])} {m['failedStartYears']}; lowest "
            f"${m['lowestSpend']:,.0f}; worst cut {m['worstCut']:.1%}; first-decade median ${m['firstDecadeMedian']:,.0f}")
    return out


def worst_paid_cut(paths):
    """Largest one-year cut in a year the portfolio still paid planned spending (run-out years left out)."""
    best = None
    for y, rows in paths.items():
        for k in range(1, len(rows)):
            prev, cur = rows[k - 1]["spendActual"], rows[k]["spendActual"]
            if prev > 0 and not rows[k]["ranOut"]:
                f = 1 - cur / prev
                if best is None or f > best["fall"] + 1e-9:  # ties go to the earliest (spec section 12)
                    best = {"fall": f, "startYear": y, "year": rows[k]["year"], "age": rows[k]["age"]}
    return best


def frozen_block(data, version="1.0.0"):
    """The default case under the rule 1.0.0 defaults (shock off, no limit on cuts) or, with
    version="1.1.0", the 1.1.0 defaults (limit on cuts of 25%), fee 0.10%, SS on and off."""
    say("\n== %s (rule %s defaults, fee 0.10%%, haircut 0, CAPE 39.8/21.5) =="
        % ("After the rule was frozen" if version == "1.0.0" else "Rule 1.1.0: limit on cuts", version))
    make = Hn.make_plan_100 if version == "1.0.0" else Hn.make_plan
    out = []
    for shock_label, shock in (("shock rule off (default)", None), ("shock rule on, graduated", {"enabled": True})):
        for ss in (True, False):
            kw = {"fee": 0.001, "haircut": 0.0, "ss": ss}
            if shock:
                kw["shock"] = shock
            plan = make(**kw)
            res = Hn.run(plan, data)
            m, s = res["measures"], res["summary"]
            hf = R.highest_floor(plan, data)
            lf = s["risk"]["largestFall"]
            wp = worst_paid_cut(res["paths"])
            ran = sorted(y for y, rows in res["paths"].items() if any(r["ranOut"] for r in rows))
            row = {"shock": shock_label, "ss": ss, "firstYearTarget": R.first_year_target(plan),
                   "failed": m["failedStartYears"], "ranOut": ran, "touchedFloor": m["touchedFloor"],
                   "floorYears": m["floorYears"], "highestFloor": hf, "largestFall": lf, "worstPaidCut": wp,
                   "lifetimeP10": m["lifetimeP10"], "lifetimeMedian": m["lifetimeMedian"],
                   "shockYearsPerStart": m["shockYearsPerStart"]}
            out.append(row)
            say(f"-- {shock_label}, Social Security {'on' if ss else 'off'}")
            say(f"   first-year target ${row['firstYearTarget']:,.2f}; $30,000 floor fails "
                f"{m['failedStartYears'] or 'none'}; touched floor {m['touchedFloor']} ({m['floorYears']} floor-years)")
            say(f"   highest floor never failing ${hf['floor']:,.0f} (of {hf['startYearsTested']} start years)")
            say(f"   largest one-year cut {lf['fall']:.1%}: start {lf['startYear']}, year {lf['year']}, age {lf['age']}"
                f"; largest in a year the floor was paid {wp['fall']:.1%} (start {wp['startYear']}, year {wp['year']})")
            say(f"   lifetime spending p10 ${m['lifetimeP10']:,.0f}, median ${m['lifetimeMedian']:,.0f}; "
                f"shock years per start {m['shockYearsPerStart']:.2f}")
    return out


def main() -> int:
    data = R.load_returns()
    csvrows = load_csv()
    result = {"returns": mean_returns(data, csvrows)}

    say("\n== 2-5. Combined rule, plan's settings (fee 0, haircut 0) ==")
    result["noFee"] = []
    for ss in (True, False):
        for basis in ("nominal", "real"):
            result["noFee"].append(combined_block(data, 0.0, ss, basis, "no fee"))

    say("\n== Fixed 4% and the other comparison rules (fee 0; Social Security does not change w) ==")
    result["comparisonNoFee"] = comparison_block(data, 0.0, True, "fee 0")

    say("\n== Headline numbers with the default fee 0.10% ==")
    result["fee10"] = []
    for ss in (True, False):
        result["fee10"].append(combined_block(data, 0.001, ss, "nominal", "fee 0.10%", scan=False))
    result["comparisonFee10"] = comparison_block(data, 0.001, True, "fee 0.10%")

    say("\n== Sensitivity: other ex-US constructions (fee 0, SS on, nominal basis) ==")
    sens = {}
    variants = {
        "equal-weighted ex-US": data_variant(data, csvrows, "exUsEqual"),
        "GDP-weighted, JST exchange rates as recorded": data_variant(data, csvrows, "exUsGdpAsRecorded"),
    }
    for name, d in variants.items():
        plan = Hn.make_brief_plan(fee=0.0)
        m = Hn.run(plan, d)["measures"]
        hf = R.highest_floor(plan, d)
        fx = Hn.run(Hn.make_brief_plan(fee=0.0, rule="fixed"), d)["measures"]
        ys = list(range(1880, 2021))
        g = geo([0.6 * d["usStock"][y] + 0.4 * d["exUsStock"][y] for y in ys])
        sens[name] = {"floor3_failed": m["failedStartYears"], "highestFloor": hf["floor"],
                      "fixed4_failed": fx["failedStartYears"], "worstCut": m["worstCut"], "geo6040_1880": g}
        say(f"   {name}: 60/40 geometric 1880-2020 {g:.2%}; 3% floor fails {m['failedStartYears'] or 'none'}; "
            f"highest floor ${hf['floor']:,.0f}; fixed 4% fails {len(fx['failedStartYears'])} "
            f"{fx['failedStartYears']}; worst cut {m['worstCut']:.1%}")
    plan = Hn.make_brief_plan(fee=0.0, wUS=1.0)
    m = Hn.run(plan, data)["measures"]
    hf = R.highest_floor(plan, data)
    fx = Hn.run(Hn.make_brief_plan(fee=0.0, rule="fixed", wUS=1.0), data)["measures"]
    sens["US only (wUS = 1)"] = {"floor3_failed": m["failedStartYears"], "highestFloor": hf["floor"],
                                 "fixed4_failed": fx["failedStartYears"], "worstCut": m["worstCut"]}
    say(f"   US only (wUS = 1, CAPE weights 1/0): 3% floor fails {m['failedStartYears'] or 'none'}; highest floor "
        f"${hf['floor']:,.0f}; fixed 4% fails {len(fx['failedStartYears'])} {fx['failedStartYears']}; "
        f"worst cut {m['worstCut']:.1%}")
    result["sensitivity"] = sens

    result["frozen"] = frozen_block(data)
    result["v110"] = frozen_block(data, "1.1.0")

    (OUT / "claims-check.json").write_text(json.dumps(result, indent=1, default=str) + "\n")
    (OUT / "claims-check.txt").write_text("\n".join(LINES) + "\n")
    return 0


if __name__ == "__main__":
    sys.exit(main())
