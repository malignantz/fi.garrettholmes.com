"""Research brief B2, follow-up checks on b2_bonds.py.

    research/.venv/bin/python -I research/partb/b2_diagnostics.py      # about 2 minutes

1. Equal-cost test. For each bond mix (80/20, 60/40, the two glides), find the tilt t <= 1 at which
   100% stocks has the same median first-decade spending as the mix, then compare the bad-case
   measures. Tilt here is only a device for spending less with all stocks; the page offers 1.00 and
   up. (Matching median lifetime spending does not work: with all stocks, spending less early raises
   late-life spending so much that the lifetime median hardly falls, even at t = 0.6.)
2. Shock rule off. Does the smaller largest cut with bonds survive without the shock rule, or does it
   come from the portfolio return no longer crossing the -20% trigger?
3. Which start years bonds help and hurt (age 40, SS off, haircut 0): lowest spending and lifetime
   average, 80/20 against 100/0, by decade of the start year.

Writes research/out/partb/b2-diagnostics.txt and .json.
"""

from __future__ import annotations

import json
import sys
from concurrent.futures import ProcessPoolExecutor
from pathlib import Path

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE.parent))
sys.path.insert(0, str(HERE))
import rule as R  # noqa: E402
import harness as Hn  # noqa: E402
from b2_bonds import plan_for, late_measures, FEE, VARIANTS, money  # noqa: E402

OUT = HERE.parent / "out" / "partb"


def run_m(plan, data, with_floor=True):
    res = Hn.run(plan, data)
    m = res["measures"]
    m.update(late_measures(res["paths"], plan))
    if with_floor:
        m["highestFloor"] = R.highest_floor(plan, data)["floor"]
    return m


def matched_tilt(target_median, age, ss, hc, data):
    lo, hi = 0.5, 1.0
    for _ in range(25):
        mid = (lo + hi) / 2
        p = R.clone(plan_for("s100", age, ss, hc), tilt=mid)
        med = Hn.run(p, data)["measures"]["firstDecadeMedian"]
        if med > target_median:
            hi = mid
        else:
            lo = mid
    return (lo + hi) / 2


def equal_cost_case(args):
    variant, age, ss, hc = args
    data = R.load_returns()
    mix = run_m(plan_for(variant, age, ss, hc), data)
    t = matched_tilt(mix["firstDecadeMedian"], age, ss, hc, data)
    stocks = run_m(R.clone(plan_for("s100", age, ss, hc), tilt=t), data)
    return {"variant": variant, "age": age, "ss": ss, "haircut": hc, "tilt": t, "mix": mix, "stocksAtTilt": stocks}


def shock_off_case(args):
    variant, age, ss, hc = args
    data = R.load_returns()
    p = plan_for(variant, age, ss, hc)
    p = R.clone(p, shock={"enabled": False, "variant": "off"})
    m = run_m(p, data, with_floor=False)
    m.update({"variant": variant, "age": age, "ss": ss, "haircut": hc})
    return m


def by_start_year(data):
    out = []
    a = R.run_historical(plan_for("s100", 40, False, 0.0), data)
    b = R.run_historical(plan_for("s80", 40, False, 0.0), data)
    for y in sorted(a):
        sa = [r["spendActual"] for r in a[y]]
        sb = [r["spendActual"] for r in b[y]]
        out.append({"start": y, "low100": min(sa), "low80": min(sb), "life100": sum(sa) / len(sa),
                    "life80": sum(sb) / len(sb)})
    return out


def main(argv):
    data = R.load_returns()
    ec_jobs = [(v, age, ss, hc) for age in (40, 55, 65) for ss in (True, False) for hc in (0.0, 0.01)
               for v in ("s80", "s60", "glide60-75", "glide65-80")]
    so_jobs = [(v, age, ss, 0.0) for age in (40, 55, 65) for ss in (True, False) for v in ("s100", "s80", "s60")]
    with ProcessPoolExecutor(max_workers=4) as ex:
        ec = list(ex.map(equal_cost_case, ec_jobs))
        so = list(ex.map(shock_off_case, so_jobs))
    bsy = by_start_year(data)

    OUT.mkdir(parents=True, exist_ok=True)
    (OUT / "b2-diagnostics.json").write_text(json.dumps({"equalCost": ec, "shockOff": so, "byStartYear": bsy}, indent=1))

    L = ["# B2 diagnostics: research/partb/b2_diagnostics.py output", "",
         "## 1. Equal cost: bond mix against 100% stocks spending less (tilt t) for the same median first-decade spending",
         "| Age | SS | Haircut | Mix | t | Highest floor mix / stocks | Fail mix / stocks | Floor-years | Lowest | Life p10 | Life med | 75+ p10 | Cut max | Cut p90 | End med |",
         "|" + " --- |" * 15]
    for c in ec:
        m, s = c["mix"], c["stocksAtTilt"]
        L.append(f"| {c['age']} | {'on' if c['ss'] else 'off'} | {c['haircut']:.0%} | {c['variant']} | {c['tilt']:.3f} | "
                 f"{money(m['highestFloor'])} / {money(s['highestFloor'])} | {m['failed']} / {s['failed']} | "
                 f"{m['floorYears']} / {s['floorYears']} | {money(m['lowestSpend'])} / {money(s['lowestSpend'])} | "
                 f"{money(m['lifetimeP10'])} / {money(s['lifetimeP10'])} | {money(m['lifetimeMedian'])} / {money(s['lifetimeMedian'])} | {money(m['lateP10'])} / {money(s['lateP10'])} | "
                 f"{m['worstCut']:.1%} / {s['worstCut']:.1%} | {m['cutP90']:.1%} / {s['cutP90']:.1%} | "
                 f"{money(m['medianEndBalance'])} / {money(s['medianEndBalance'])} |")
    L += ["", "## 2. Shock rule off (haircut 0)",
          "| Age | SS | Variant | Fail | Floor-years | Lowest | Life p10 | Life med | Cut max | Cut p90 | Mean abs change |",
          "|" + " --- |" * 11]
    for m in so:
        L.append(f"| {m['age']} | {'on' if m['ss'] else 'off'} | {m['variant']} | {m['failed']} | {m['floorYears']} | "
                 f"{money(m['lowestSpend'])} | {money(m['lifetimeP10'])} | {money(m['lifetimeMedian'])} | "
                 f"{m['worstCut']:.1%} | {m['cutP90']:.1%} | {m['meanAbsChange']:.1%} |")
    L += ["", "## 3. Age 40, SS off, haircut 0: 80/20 against 100/0 by start-year decade",
          "| Start years | 80/20 lowest higher in | lifetime average higher in | mean lifetime ratio 80/100 |",
          "| --- | --- | --- | --- |"]
    for d0 in range(1880, 1970, 10):
        g = [r for r in bsy if d0 <= r["start"] < d0 + 10]
        if not g:
            continue
        lo = sum(1 for r in g if r["low80"] > r["low100"] + 1)
        li = sum(1 for r in g if r["life80"] > r["life100"])
        ratio = sum(r["life80"] / r["life100"] for r in g) / len(g)
        L.append(f"| {g[0]['start']}-{g[-1]['start']} | {lo} of {len(g)} | {li} of {len(g)} | {ratio:.3f} |")
    txt = "\n".join(L)
    (OUT / "b2-diagnostics.txt").write_text(txt)
    print(txt)
    return 0


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
