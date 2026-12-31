"""B1 report: tables from research/out/b1/grid.json (run b1_grid.py first).

    research/.venv/bin/python -I research/partb/b1_report.py      # -> research/out/b1/tables.md
"""

import json
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
import b1_lib as L  # noqa: E402

G = json.loads((L.OUT / "grid.json").read_text())
LINES = []
SHORT = {"off": "off", "cliff/nominal": "cliff N", "cliff/real": "cliff R", "graduated/nominal": "grad N",
         "graduated/real": "grad R", "half/nominal": "half N", "half/real": "half R",
         "cliff-drawdown/nominal": "c-dd N", "cliff-drawdown/real": "c-dd R"}


def say(s=""):
    LINES.append(s)


def get(sit, v):
    return G[L.sit_key(sit) + "||" + v]["measures"]


def sit_label(s):
    return f"{s['age']}, {'SS' if s['ss'] else 'no SS'}, hc {s['haircut'] * 100:.0f}"


def money(x):
    return f"${x:,.0f}"


def pct(x, d=1):
    return "n/a" if x is None else f"{x * 100:.{d}f}%"


def table(header, rows):
    say("| " + " | ".join(header) + " |")
    say("| " + " | ".join("---" for _ in header) + " |")
    for r in rows:
        say("| " + " | ".join(str(c) for c in r) + " |")
    say()


def full_table(sit, names):
    rows = []
    for v in names:
        m = get(sit, v)
        rows.append([v, m["failed"], f"{m['touchedFloor']} ({m['floorYears']})", money(m["lowestSpend"]),
                     money(m["highestFloor"]) if "highestFloor" in m else "",
                     money(m["lifetimeP10"]), money(m["lifetimeMedian"]),
                     money(m["lifetimeDisc4P10"]), money(m["lifetimeDisc4Median"]),
                     money(m["firstDecadeP10"]), money(m["firstDecadeMedian"]),
                     pct(m["worstCut"]), pct(m["cutP90"]), pct(m["meanAbsChange"], 2),
                     f"{m['shockYearsPerStart']:.2f}/{m['recoveryYearsPerStart']:.2f}",
                     money(m["medianEndBalance"])])
    table(["variant", "fail", "touch (floor-yrs)", "lowest", "highest floor", "life p10", "life med",
           "disc p10", "disc med", "dec1 p10", "dec1 med", "worst cut", "p90 cut", "mean |chg|",
           "shock/rec per start", "median end"], rows)


def reader_table(sit, names):
    rows = []
    for v in names:
        m = get(sit, v)
        if v == "off":
            rows.append([v, pct(m["shockYearShare"]), pct(m["startsWithShock"], 0), f"{m['cuts20PerStart']:.2f}",
                         f"{m['cuts30PerStart']:.2f}", "", "", "", "", "", "", ""])
            continue
        rows.append([v, pct(m["shockYearShare"]), pct(m["startsWithShock"], 0), f"{m['cuts20PerStart']:.2f}",
                     f"{m['cuts30PerStart']:.2f}", pct(m["meanCutInShockYears"], 0),
                     pct(m["startsSpendingLess"], 0),
                     f"{m['lifetimeVsOffMean'] * 100:+.2f}%", f"{m['lifetimeVsOffWorst'] * 100:+.2f}%",
                     f"{m['disc4VsOffMean'] * 100:+.2f}%", f"{m['disc4VsOffWorst'] * 100:+.2f}%",
                     money(m["endBalanceVsOffMedian"])])
    table(["variant", "years in shock", "starts with a shock", "cuts >=20% per start", "cuts >=30% per start",
           "mean cut in shock yrs", "starts spending less than off", "lifetime vs off (mean)",
           "lifetime vs off (worst start)", "disc. 4% vs off (mean)", "disc. 4% vs off (worst)",
           "end balance vs off (median)"], rows)


def grid_table(sits, names, cell):
    rows = [[sit_label(s)] + [cell(get(s, v)) for v in names] for s in sits]
    table(["situation"] + [SHORT.get(v, v) for v in names], rows)


def scorecard(sits, names):
    """Decision rule: bad-case measures against off, situation by situation."""
    rows = []
    for v in names:
        if v == "off":
            continue
        c = {k: [0, 0, 0] for k in ("failed", "floorYears", "lowest", "p10", "hf", "disc", "cut")}
        for s in sits:
            a, o = get(s, v), get(s, "off")

            def mark(key, better, worse):
                c[key][0 if better else 2 if worse else 1] += 1
            mark("failed", a["failed"] < o["failed"], a["failed"] > o["failed"])
            mark("floorYears", a["floorYears"] < o["floorYears"], a["floorYears"] > o["floorYears"])
            mark("lowest", a["lowestSpend"] > o["lowestSpend"] + 0.5, a["lowestSpend"] < o["lowestSpend"] - 0.5)
            mark("p10", a["lifetimeP10"] > o["lifetimeP10"] * 1.001, a["lifetimeP10"] < o["lifetimeP10"] * 0.999)
            if "highestFloor" in a and "highestFloor" in o:
                mark("hf", a["highestFloor"] > o["highestFloor"], a["highestFloor"] < o["highestFloor"])
            mark("disc", a["lifetimeDisc4P10"] > o["lifetimeDisc4P10"] * 1.001,
                 a["lifetimeDisc4P10"] < o["lifetimeDisc4P10"] * 0.999)
            mark("cut", a["worstCut"] < o["worstCut"] - 0.001, a["worstCut"] > o["worstCut"] + 0.001)
        fmt = lambda t: f"{t[0]}/{t[1]}/{t[2]}"  # noqa: E731
        rows.append([v] + [fmt(c[k]) for k in ("failed", "floorYears", "lowest", "p10", "hf", "disc", "cut")])
    table(["variant (better/same/worse than off)", "failures", "floor-years", "lowest spending",
           "lifetime p10 (+-0.1%)", "highest floor", "disc. lifetime p10", "worst cut"], rows)


def avg_delta(sits, v, key, rel=False):
    xs = []
    for s in sits:
        a, o = get(s, v)[key], get(s, "off")[key]
        xs.append(a / o - 1 if rel else a - o)
    return sum(xs) / len(xs), min(xs), max(xs)


def main() -> int:
    core = L.CORE
    gdp = L.situations(("gdp",))
    eq = L.situations(("equal",))
    default = {"dataset": "gdp", "age": 40, "ss": True, "haircut": 0.0, "fee": 0.001}

    say("## Table 1. Default plan (age 40, SS on, haircut 0, fee 0.10%, GDP-weighted ex-US)")
    say()
    full_table(default, core)
    say("## Table 2. What the reader experiences, default plan")
    say()
    reader_table(default, core)
    for age in (55, 65):
        s = {**default, "age": age}
        say(f"## Table 1-{age}. Age {age}, SS on, haircut 0")
        say()
        full_table(s, core)
        reader_table(s, core)
    s = {**default, "ss": False, "haircut": 0.01}
    say("## Table 1-noSS. Age 40, no SS, haircut 1")
    say()
    full_table(s, core)
    reader_table(s, core)

    for label, sits in (("GDP-weighted (shipped)", gdp), ("equal-weighted", eq)):
        say(f"## Table 3. Scorecard against off, {label}: {len(sits)} situations")
        say()
        scorecard(sits, core)
        say(f"### Failing start years, {label}")
        say()
        grid_table(sits, core, lambda m: m["failed"])
        say(f"### Highest floor that never failed, {label}")
        say()
        grid_table(sits, core, lambda m: money(m["highestFloor"]) if "highestFloor" in m else "")
        say(f"### Floor-years, {label}")
        say()
        grid_table(sits, core, lambda m: m["floorYears"])
        say(f"### Lowest yearly spending, {label}")
        say()
        grid_table(sits, core, lambda m: money(m["lowestSpend"]))
        say(f"### Lifetime average spending, 10th percentile, {label}")
        say()
        grid_table(sits, core, lambda m: money(m["lifetimeP10"]))
        say(f"### Lifetime spending discounted at 4%, 10th percentile, {label}")
        say()
        grid_table(sits, core, lambda m: money(m["lifetimeDisc4P10"]))
        say(f"### Worst one-year cut (100% = a start year ran out), {label}")
        say()
        grid_table(sits, core, lambda m: pct(m["worstCut"]))
        say(f"### Worst one-year cut in a year the floor was paid (run-out years left out), {label}")
        say()
        grid_table(sits, core, lambda m: pct(m["worstCutNoFail"]))
        say(f"### 90th percentile of each start year's worst cut, {label}")
        say()
        grid_table(sits, core, lambda m: pct(m["cutP90"]))
        say(f"### Median end balance, {label}")
        say()
        grid_table(sits, core, lambda m: money(m["medianEndBalance"]))

    say("## Table 4. Averages over the 36 situations (both data sets), change against off")
    say()
    allsits = gdp + eq
    rows = []
    for v in core[1:]:
        hf = [get(s, v)["highestFloor"] - get(s, "off")["highestFloor"] for s in allsits]
        rows.append([v,
                     f"{sum(get(s, v)['failed'] - get(s, 'off')['failed'] for s in allsits) / len(allsits):+.2f}",
                     f"{avg_delta(allsits, v, 'floorYears')[0]:+.1f}",
                     f"{avg_delta(allsits, v, 'lifetimeP10', True)[0] * 100:+.2f}%",
                     f"{avg_delta(allsits, v, 'lifetimeDisc4P10', True)[0] * 100:+.2f}%",
                     f"{avg_delta(allsits, v, 'lifetimeMedian', True)[0] * 100:+.2f}%",
                     f"{avg_delta(allsits, v, 'firstDecadeP10', True)[0] * 100:+.2f}%",
                     f"${sum(hf) / len(hf):+,.0f} ({min(hf):+,.0f} to {max(hf):+,.0f})",
                     f"{avg_delta(allsits, v, 'worstCut')[0] * 100:+.1f} pts",
                     f"{avg_delta(allsits, v, 'cutP90')[0] * 100:+.1f} pts",
                     f"${avg_delta(allsits, v, 'medianEndBalance')[0]:+,.0f}",
                     f"{sum(get(s, v)['shockYearShare'] for s in allsits) / len(allsits) * 100:.1f}%"])
    table(["variant", "failures", "floor-years", "life p10", "disc p10", "life median", "dec1 p10",
           "highest floor", "worst cut", "p90 cut", "median end", "years in shock"], rows)

    say("## Table 5. Parameter variations, GDP data: averages over the 18 situations, change against off")
    say()
    rows = []
    for v in L.VARIANTS:
        if v == "off":
            continue
        hf = [get(s, v)["highestFloor"] - get(s, "off")["highestFloor"] for s in gdp]
        rows.append([v,
                     f"{sum(get(s, v)['failed'] - get(s, 'off')['failed'] for s in gdp) / len(gdp):+.2f}",
                     f"{avg_delta(gdp, v, 'floorYears')[0]:+.1f}",
                     f"{avg_delta(gdp, v, 'lifetimeP10', True)[0] * 100:+.2f}%",
                     f"{avg_delta(gdp, v, 'lifetimeDisc4P10', True)[0] * 100:+.2f}%",
                     f"${sum(hf) / len(hf):+,.0f}",
                     f"{sum(get(s, v)['worstCut'] for s in gdp) / len(gdp) * 100:.1f}%",
                     f"{max(get(s, v)['worstCut'] if get(s, v)['failed'] == 0 else 0 for s in gdp) * 100:.1f}%",
                     f"{avg_delta(gdp, v, 'cutP90')[0] * 100:+.1f} pts",
                     f"{sum(get(s, v)['shockYearShare'] for s in gdp) / len(gdp) * 100:.1f}%"])
    o = gdp
    rows.insert(0, ["off (absolute)", f"{sum(get(s, 'off')['failed'] for s in o) / len(o):.2f}",
                    f"{sum(get(s, 'off')['floorYears'] for s in o) / len(o):.1f}", "", "",
                    f"${sum(get(s, 'off')['highestFloor'] for s in o) / len(o):,.0f}",
                    f"{sum(get(s, 'off')['worstCut'] for s in o) / len(o) * 100:.1f}%",
                    f"{max(get(s, 'off')['worstCut'] if get(s, 'off')['failed'] == 0 else 0 for s in o) * 100:.1f}%",
                    "", "0.0%"])
    table(["variant", "failures", "floor-years", "life p10", "disc p10", "highest floor", "worst cut (avg)",
           "worst cut (max, non-failing situations)", "p90 cut", "years in shock"], rows)

    (L.OUT / "tables.md").write_text("\n".join(LINES) + "\n")
    print(f"-> {L.OUT / 'tables.md'}")
    return 0


if __name__ == "__main__":
    sys.exit(main())
