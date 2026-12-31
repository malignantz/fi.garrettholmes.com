"""Research brief B2: bonds. Fixed stock shares and late-life glides, on the brief's common measures.

Run from the repo root:

    research/.venv/bin/python -I research/partb/b2_bonds.py            # everything (about 1.5 minutes)
    research/.venv/bin/python -I research/partb/b2_bonds.py --quick    # no highest-floor searches

Writes research/out/partb/b2-bonds.txt (tables) and b2-bonds.json (every number).

Variants (stock share s; the rest is the US 10-year bond, Shiller's real total return):
    s100 s90 s80 s70 s60       constant, rebalanced every year
    glide60-75                 100% to 60, straight line to 70% at 75, then 70%
    glide65-80                 100% to 65, straight line to 60% at 80, then 60%
Situations: age 40 (to 100, 60 years), 55 (45 years), 65 (35 years); Social Security on/off;
haircut 0, 1, 2 points; fee 0.10%. Everything else is the brief's default plan (harness.make_brief_plan: shock rule cliff, nominal).

Diagnostic "plan-as-stocks": the portfolio holds the bonds, but the rule's assumed return r is worked
out as if s = 1 (done by wrapping rule.assumed_return in this process only). It separates the two
costs of bonds: the rule planning on a lower r, and the bonds' realised returns.
"""

from __future__ import annotations

import argparse
import json
import math
import sys
from concurrent.futures import ProcessPoolExecutor
from pathlib import Path

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE.parent))
import rule as R  # noqa: E402
import harness as Hn  # noqa: E402

OUT = HERE.parent / "out" / "partb"

AGES = [40, 55, 65]
HAIRCUTS = [0.0, 0.01, 0.02]
FEE = 0.001

VARIANTS = {
    "s100": 1.0, "s90": 0.9, "s80": 0.8, "s70": 0.7, "s60": 0.6,
    "glide60-75": [(60, 1.0), (75, 0.7)],
    "glide65-80": [(65, 1.0), (80, 0.6)],
}


def stock_share_for(v, age: int, horizon: int):
    return R.glide(age, horizon, v) if isinstance(v, list) else v


def plan_for(variant: str, age: int, ss: bool, haircut: float) -> dict:
    p = Hn.make_brief_plan(age=age, ss=ss, fee=FEE, haircut=haircut)
    p["stockShare"] = stock_share_for(VARIANTS[variant], age, p["horizon"])
    return p


_ORIG_ASSUMED = R.assumed_return


def _as_stocks(capeUS, capeEx, wUS, s, rBond, fee, override=None, signal="us"):
    return _ORIG_ASSUMED(capeUS, capeEx, wUS, 1.0, rBond, fee, override, signal)


def late_measures(paths: dict, plan: dict, from_age: int = 75) -> dict:
    """Spending from age `from_age` on: average per start year (p10, median) and the lowest year."""
    avgs, lows = [], []
    for rows in paths.values():
        sp = [r["spendActual"] for r in rows if r["age"] >= from_age]
        if sp:
            avgs.append(sum(sp) / len(sp))
            lows.append(min(sp))
    return {"lateP10": R.percentile(avgs, 0.1), "lateMedian": R.percentile(avgs, 0.5),
            "lateLowestP10": R.percentile(lows, 0.1)}


def one_case(args) -> dict:
    variant, age, ss, haircut, with_floor, as_stocks = args
    if as_stocks:
        R.assumed_return = _as_stocks
    try:
        data = R.load_returns()
        plan = plan_for(variant, age, ss, haircut)
        res = Hn.run(plan, data)
        m = res["measures"]
        m.update(late_measures(res["paths"], plan))
        m["firstYearTarget"] = res["paths"][min(res["paths"])][0]["target"]
        m["firstYearSpend"] = res["paths"][min(res["paths"])][0]["spend"]
        if with_floor:
            hf = R.highest_floor(plan, data)
            m["highestFloor"] = hf["floor"]
            m["highestFloorCapped"] = hf["capped"]
        m.update({"variant": variant + ("-planAsStocks" if as_stocks else ""), "age": age, "ss": ss,
                  "haircut": haircut})
        return m
    finally:
        R.assumed_return = _ORIG_ASSUMED


# ---------------------------------------------------------------------------------------------
# The bond series itself
# ---------------------------------------------------------------------------------------------

def geo(xs):
    g = 1.0
    for x in xs:
        g *= 1 + x
    return g ** (1 / len(xs)) - 1


def cum(xs):
    g = 1.0
    for x in xs:
        g *= 1 + x
    return g - 1


def corr(a, b):
    n = len(a)
    ma, mb = sum(a) / n, sum(b) / n
    cov = sum((x - ma) * (y - mb) for x, y in zip(a, b))
    va = sum((x - ma) ** 2 for x in a)
    vb = sum((y - mb) ** 2 for y in b)
    return cov / math.sqrt(va * vb)


def bond_facts(data: dict) -> dict:
    yrs = list(range(1881, 2021))
    bond = {y: data["usBond"][y] for y in yrs}
    bill = {y: data["bill"][y] for y in yrs}
    mix = {y: 0.6 * data["usStock"][y] + 0.4 * data["exUsStock"][y] for y in yrs}
    out = {"periods": [], "drawdown": None, "crashYears": [], "rolling": {}, "corr": []}
    for a, b in [(1881, 2020), (1881, 1940), (1941, 1981), (1982, 2020), (1900, 2020)]:
        ys = list(range(a, b + 1))
        out["periods"].append({"from": a, "to": b, "bondGeo": geo([bond[y] for y in ys]),
                               "billGeo": geo([bill[y] for y in ys]), "mixGeo": geo([mix[y] for y in ys]),
                               "bondCum": cum([bond[y] for y in ys])})
    # worst real drawdown of the bond index
    idx, peak, peak_y, worst = 1.0, 1.0, 1880, (0.0, None, None)
    trough_y = None
    for y in yrs:
        idx *= 1 + bond[y]
        if idx > peak:
            peak, peak_y = idx, y
        dd = idx / peak - 1
        if dd < worst[0]:
            worst = (dd, peak_y, y)
    out["drawdown"] = {"fall": worst[0], "peakAfterYear": worst[1], "troughAfterYear": worst[2]}
    # recovery year of that drawdown
    idx, rec = 1.0, None
    levels = {}
    for y in yrs:
        idx *= 1 + bond[y]
        levels[y] = idx
    pk = levels[worst[1]]
    for y in yrs:
        if y > worst[2] and levels[y] >= pk:
            rec = y
            break
    out["drawdown"]["recoveredAfterYear"] = rec
    # mix crash years: what bonds did
    for y in sorted(yrs, key=lambda y: mix[y])[:10]:
        out["crashYears"].append({"year": y, "mix": mix[y], "bond": bond[y], "bill": bill[y],
                                  "inflation": data["inflation"][y]})
    # worst 10- and 20-year real bond runs
    for n in (10, 20, 30):
        best = min(((geo([bond[y] for y in range(a, a + n)]), a) for a in range(1881, 2021 - n + 1)))
        out["rolling"][n] = {"worstGeo": best[0], "from": best[1]}
    for a, b in [(1881, 2020), (1881, 1940), (1941, 1999), (2000, 2020)]:
        ys = list(range(a, b + 1))
        out["corr"].append({"from": a, "to": b, "corr": corr([bond[y] for y in ys], [mix[y] for y in ys])})
    return out


# ---------------------------------------------------------------------------------------------
# Output
# ---------------------------------------------------------------------------------------------

def money(x):
    return f"${x:,.0f}"


def table(rows: list[dict], with_floor: bool) -> str:
    head = ["Variant", "Fail", "Touch (yrs)", "Lowest", "Life p10", "Life med", "Dec1 p10", "Dec1 med",
            "75+ p10", "75+ med", "Cut max", "Cut p90", "Mean |chg|", "Shock/rec", "End med"]
    if with_floor:
        head.insert(1, "Highest floor")
    lines = ["| " + " | ".join(head) + " |", "|" + " --- |" * len(head)]
    for m in rows:
        cells = [m["variant"], f"{m['failed']}" + (f" ({', '.join(map(str, m['failedStartYears']))})" if m["failed"] and m["failed"] <= 4 else ""),
                 f"{m['touchedFloor']} ({m['floorYears']})", money(m["lowestSpend"]), money(m["lifetimeP10"]),
                 money(m["lifetimeMedian"]), money(m["firstDecadeP10"]), money(m["firstDecadeMedian"]),
                 money(m["lateP10"]), money(m["lateMedian"]), f"{m['worstCut']:.1%}", f"{m['cutP90']:.1%}",
                 f"{m['meanAbsChange']:.1%}", f"{m['shockYearsPerStart']:.2f}/{m['recoveryYearsPerStart']:.2f}",
                 money(m["medianEndBalance"])]
        if with_floor:
            cells.insert(1, money(m["highestFloor"]) + ("+" if m.get("highestFloorCapped") else ""))
        lines.append("| " + " | ".join(cells) + " |")
    return "\n".join(lines)


def cross_tables(results: list[dict], with_floor: bool) -> str:
    """One measure across the 18 situations (docs/research/b2-bonds.md, section 2)."""
    vs = list(VARIANTS)
    g = lambda a, s, h, v: next(m for m in results if m["age"] == a and m["ss"] == s and m["haircut"] == h and m["variant"] == v)  # noqa: E731
    specs = [("failed", str, "Failing start years"), ("lifetimeMedian", money, "Median lifetime spending"),
             ("lifetimeP10", money, "10th-percentile lifetime spending"), ("worstCut", lambda x: f"{x:.0%}", "Largest cut"),
             ("cutP90", lambda x: f"{x:.0%}", "90th-percentile largest cut")]
    if with_floor:
        specs.insert(0, ("highestFloor", money, "Highest floor"))
    L = []
    for key, fmt, title in specs:
        L += [f"## Across situations: {title}", "| Age | SS | Haircut | " + " | ".join(vs) + " |", "|" + " --- |" * (3 + len(vs))]
        for a in AGES:
            for s in (True, False):
                for h in HAIRCUTS:
                    L.append(f"| {a} | {'on' if s else 'off'} | {h:.0%} | " + " | ".join(fmt(g(a, s, h, v)[key]) for v in vs) + " |")
        L.append("")
    return "\n".join(L)


def main(argv):
    ap = argparse.ArgumentParser()
    ap.add_argument("--quick", action="store_true", help="skip the highest-floor searches")
    ap.add_argument("--workers", type=int, default=4)
    a = ap.parse_args(argv)
    with_floor = not a.quick
    data = R.load_returns()
    facts = bond_facts(data)

    jobs = [(v, age, ss, hc, with_floor, False) for age in AGES for ss in (True, False) for hc in HAIRCUTS
            for v in VARIANTS]
    jobs += [(v, age, ss, hc, with_floor, True) for age in AGES for ss in (True, False) for hc in (0.0, 0.01)
             for v in ("s80", "s60", "glide60-75")]
    with ProcessPoolExecutor(max_workers=a.workers) as ex:
        results = list(ex.map(one_case, jobs))

    OUT.mkdir(parents=True, exist_ok=True)
    (OUT / "b2-bonds.json").write_text(json.dumps({"bondFacts": facts, "results": results}, indent=1))

    txt = ["# B2 bonds: research/partb/b2_bonds.py output", ""]
    txt.append("## Bond series facts (usBond, real, Jan-Jan; bill, real)")
    for p in facts["periods"]:
        txt.append(f"{p['from']}-{p['to']}: bonds {p['bondGeo']:.2%}/yr (cum {p['bondCum']:+.0%}), bills "
                   f"{p['billGeo']:.2%}/yr, 60/40 stocks {p['mixGeo']:.2%}/yr")
    d = facts["drawdown"]
    txt.append(f"Worst real bond drawdown {d['fall']:.1%}: peak after {d['peakAfterYear']}, trough after "
               f"{d['troughAfterYear']}, back to the peak after {d['recoveredAfterYear']}")
    for n, r in facts["rolling"].items():
        txt.append(f"Worst {n}-year real bond run: {r['worstGeo']:.2%}/yr from {r['from']}")
    for c in facts["corr"]:
        txt.append(f"Correlation bonds vs stock mix {c['from']}-{c['to']}: {c['corr']:.2f}")
    txt.append("Ten worst stock-mix years: " + "; ".join(
        f"{c['year']} mix {c['mix']:+.1%} bond {c['bond']:+.1%} infl {c['inflation']:+.1%}" for c in facts["crashYears"]))
    txt.append("")
    for age in AGES:
        for ss in (True, False):
            for hc in HAIRCUTS:
                rows = [m for m in results if m["age"] == age and m["ss"] == ss and m["haircut"] == hc]
                txt.append(f"## Age {age}, SS {'on' if ss else 'off'}, haircut {hc:.0%}, fee 0.10%  "
                           f"(windows {rows[0]['windows']})")
                txt.append(table(rows, with_floor))
                txt.append("")
    txt.append(cross_tables(results, with_floor))
    out_txt = "\n".join(txt)
    (OUT / "b2-bonds.txt").write_text(out_txt)
    print(out_txt)
    return 0


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
