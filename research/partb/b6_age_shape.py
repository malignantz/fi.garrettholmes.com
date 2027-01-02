"""B6: does giving planned spending an age shape raise lifetime utility for the same portfolio?

    python3 -I research/partb/b6_age_shape.py            # tables for docs/research/b6-age-shape.md
    python3 -I research/partb/b6_age_shape.py --quick    # the main table only
    python3 -I research/partb/b6_age_shape.py --second   # protected floor, rising shapes, other ideas
    python3 -I research/partb/b6_age_shape.py --claim    # Social Security claiming age
    python3 -I research/partb/b6_age_shape.py --check    # identity checks

Research only. The live rule is unchanged. A shaped plan gives each age a weight w and sets

    target_k = W * w_k / sum_j (w_{k+j} / (1 + r)^j)

which is the live rule when every w is 1. It is run here as a yearly tilt on the live rule, so the
floor, the limit on cuts and everything else are untouched.

A gain is the equal percentage rise in every year's spending, in every start year, that would make
the live rule as good as the shaped plan under that view of utility (constant relative risk aversion).
"""
from __future__ import annotations

import argparse
import math
import random
import sys
from multiprocessing import Pool
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
import harness as Hn  # noqa: E402
import rule as R  # noqa: E402

DATA = R.load_returns()
_decide = R.decide

# Lives at each age, of 100,000 born: United States Life Tables, 2022 (NVSR 74-2), table 1, everyone.
LIVES = {40: 95717, 45: 94360, 50: 92617, 55: 90201, 60: 86653, 65: 81682, 70: 75186, 75: 66643,
         80: 54964, 85: 39649, 90: 22402, 95: 8130, 99: 2258, 100: 1513}


def lives(age: int) -> float:
    """Straight line between the ages above, on the log of the count; the last slope runs on past 100."""
    if age in LIVES:
        return LIVES[age]
    ages = sorted(LIVES)
    a, b = next(((a, b) for a, b in zip(ages, ages[1:]) if a < age < b), (99, 100))
    la, lb = math.log(LIVES[a]), math.log(LIVES[b])
    return math.exp(la + (lb - la) * (age - a) / (b - a))


def alive(age: int, start: int) -> float:
    return lives(age) / lives(start)


def either_alive(age: int, start: int) -> float:
    return 1.0 - (1.0 - alive(age, start)) ** 2


# ---- shapes: age, start age -> weight ----

def flat(age, start):
    return 1.0


def decline(rate, first=0, last=200):
    """Falls by `rate` a year between the two ages, level outside them."""
    return lambda age, start: (1.0 - rate) ** max(min(age, last) - max(first, start), 0)


def smile(age, start):
    """Falls 1% a year from 65 to 75, 2% to 85, 1% after (Kitces' reading of Blanchett 2014)."""
    return 0.99 ** max(min(age, 75) - 65, 0) * 0.98 ** max(min(age, 85) - 75, 0) * 0.99 ** max(age - 85, 0)


def shift(cut, give):
    """The example in the question: less at 75 to 84, more at 40 to 49."""
    return lambda age, start: 1.0 + give if age < 50 else (1.0 - cut if 75 <= age < 85 else 1.0)


def survival(gamma):
    return lambda age, start: alive(age, start) ** (1.0 / gamma)


def shift_give(cut, r):
    """The rise at 40-49 that the cut at 75-84 pays for, at a return of r (at the cut's planned spending)."""
    pv = lambda a, b: sum((1 + r) ** -(x - 40) for x in range(a, b))
    return cut * pv(75, 85) / pv(40, 50)


SHAPES = {
    "level (live rule)": flat,
    "falls 0.5% a year": decline(0.005),
    "falls 1% a year": decline(0.01),
    "falls 1.5% a year": decline(0.015),
    "falls 2% a year": decline(0.02),
    "level, then falls 1% from 65": decline(0.01, 65),
    "smile from 65": smile,
    "75-84 down 20%, 40-49 up to match": shift(0.20, shift_give(0.20, 0.04)),
    "falls 1% a year to 60, then level": decline(0.01, 0, 60),
    "survival odds, aversion 3": survival(3),
}


# Second round: (shape, protect the floor first, shortest planning horizon, whole-plan tilt).
SECOND = {
    "level (live rule)": (flat, False, 10, 1.0),
    "rises 0.5% a year": (decline(-0.005), False, 10, 1.0),
    "rises 1% a year": (decline(-0.01), False, 10, 1.0),
    "floor first, falls 0.5%": (decline(0.005), True, 10, 1.0),
    "floor first, falls 1%": (decline(0.01), True, 10, 1.0),
    "floor first, falls 1% from 65": (decline(0.01, 65), True, 10, 1.0),
    "floor first, falls 2% from 65": (decline(0.02, 65), True, 10, 1.0),
    "floor first, 20% shift": (shift(0.20, shift_give(0.20, 0.04)), True, 10, 1.0),
    "floor first, survival odds 3": (survival(3), True, 10, 1.0),
    "shortest horizon 5": (flat, False, 5, 1.0),
    "shortest horizon 2": (flat, False, 2, 1.0),
    "every year 105%": (flat, False, 10, 1.05),
}


def run_shape(shape, plan, markets, floor_first=False, shortest=10, tilt=1.0):
    """floor_first: the floor is set aside for every year, and only what is above it takes the shape."""
    start = plan["age"]
    w = [shape(start + k, start) for k in range(plan["horizon"] + 12)]

    def decide(ctx):
        r = R.assumed_return(ctx["capeUS"], ctx["capeEx"], ctx["wUS"], ctx["s"], ctx["rBond"], ctx["fee"],
                             ctx.get("override"), ctx.get("signal", "us"))["r"]
        k, H = ctx["k"], ctx["H"]
        cost = sum(w[min(k + j, len(w) - 1)] / (1.0 + r) ** j for j in range(H))
        level = R.annuity_factor(r, H)
        t = w[k] / cost / level
        if floor_first:
            even = _decide({**ctx, "tilt": 1.0})["W"] * level  # what the live rule would aim for
            t = (ctx["F"] + (even - ctx["F"]) * t) / even if even > ctx["F"] else 1.0
        return _decide({**ctx, "tilt": ctx["tilt"] * tilt * t})

    years_left = R.years_left
    R.decide = decide
    R.years_left = lambda H0, k: max(H0 - k, shortest)
    try:
        return {y: R.simulate(plan, m) for y, m in markets.items()}
    finally:
        R.decide = _decide
        R.years_left = years_left


# ---- views of utility: weight on a year's utility by age ----

VIEWS = {
    "every year counts the same": lambda a, s, g: 1.0,
    "odds one person is alive": lambda a, s, g: alive(a, s),
    "odds either of two is alive": lambda a, s, g: either_alive(a, s),
    "one alive, 1% impatience": lambda a, s, g: alive(a, s) * 0.99 ** (a - s),
    "one alive, 2% impatience": lambda a, s, g: alive(a, s) * 0.98 ** (a - s),
    "one alive, 3% impatience": lambda a, s, g: alive(a, s) * 0.97 ** (a - s),
    "one alive, wants 1% less a year from 65": lambda a, s, g: alive(a, s) * 0.99 ** (g * max(a - 65, 0)),
    "one alive, wants 1% less a year from 40": lambda a, s, g: alive(a, s) * 0.99 ** (g * (a - s)),
}
MIN_SPEND = 10_000.0  # a year with less than this counts as this much, so one empty year is not infinitely bad


def utility(paths, view, g):
    tot = wt = 0.0
    for rows in paths.values():
        s = rows[0]["age"]
        for row in rows:
            c = max(row["spendActual"], MIN_SPEND) / 50_000.0
            m = view(row["age"], s, g)
            tot += m * (math.log(c) if g == 1 else c ** (1 - g) / (1 - g))
            wt += m
    return tot / wt


def gain(paths, base, view, g):
    a, b = utility(paths, view, g), utility(base, view, g)
    return math.exp(a - b) - 1 if g == 1 else (a / b) ** (1 / (1 - g)) - 1


def history(plan, years=None):
    ys = years or R.start_years(DATA, plan["horizon"])
    return {y: R.historical_market(DATA, y, plan["horizon"]) for y in ys}


def reshuffled(plan, n=400, block=20, seed=6):
    """Made-up pasts: 20-year blocks of real years, CAPE kept with its own year, joined end to end."""
    rng = random.Random(seed)
    first, last = 1881, DATA["lastYear"]
    allm = R.historical_market(DATA, first, last - first + 1)
    out = {}
    for i in range(n):
        m = []
        while len(m) < plan["horizon"]:
            at = rng.randrange(len(allm))
            m += [allm[(at + j) % len(allm)] for j in range(block)]
        out[i] = m[:plan["horizon"]]
    return out


def job(args):
    name, kw, kind, years, second = args
    plan = Hn.make_plan(**kw)
    markets = reshuffled(plan) if kind == "reshuffled" else history(plan, years)
    return run_shape(SHAPES[name], plan, markets) if name in SHAPES and not second else run_shape(
        SECOND[name][0], plan, markets, *SECOND[name][1:])


def decades(paths):
    first = next(iter(paths.values()))[0]["age"]
    out = []
    for lo in range(first, 100, 10):
        v = [sum(x["spendActual"] for x in rows if lo <= x["age"] < lo + 10) /
             max(1, sum(1 for x in rows if lo <= x["age"] < lo + 10)) for rows in paths.values()]
        out.append((lo, R.percentile(v, 0.1), R.percentile(v, 0.5)))
    return out


def report(title, kw, kind="history", years=None, gammas=(1.26, 2, 4), detail=True, second=False):
    print(f"\n## {title}")
    names = list(SECOND if second else SHAPES)
    with Pool(4) as pool:
        runs = dict(zip(names, pool.map(job, [(n, kw, kind, years, second) for n in names])))
    plan = Hn.make_plan(**kw)
    base = runs["level (live rule)"]
    for n, p in runs.items():
        m = Hn.measures(p, plan)
        y1 = R.percentile([rows[0]["spendActual"] for rows in p.values()], 0.5)
        print(f"{n:36s} fail {m['failed']:3d}/{m['windows']} floor-start {m['touchedFloor']:3d} floor-yrs {m['floorYears']:4d} "
              f"lowest {m['lowestSpend']:7,.0f} life p10/med {m['lifetimeP10']:7,.0f}/{m['lifetimeMedian']:7,.0f} "
              f"yr1 med {y1:7,.0f} end med {m['medianEndBalance']:10,.0f}")
        if detail:
            print("    " + "  ".join(f"{a}s {lo/1000:.1f}/{md/1000:.1f}" for a, lo, md in decades(p)))
    for g in gammas:
        print(f"\n  gain over the live rule, aversion {g}")
        for v, f in VIEWS.items():
            print(f"  {v:42s}" + "".join(f"{100 * gain(runs[n], base, f, g):+7.1f}" for n in names if n != "level (live rule)"))
    return runs


def break_even(kw, g=2.0, kind="history"):
    """How many times more a year's enjoyment at 40-49 must count for the 20% shift to break even."""
    runs = {n: job((n, kw, kind, None, False)) for n in ("level (live rule)", "75-84 down 20%, 40-49 up to match")}
    base, moved = runs.values()
    for label, f in (("every year counts the same", VIEWS["every year counts the same"]),
                     ("odds one person is alive", VIEWS["odds one person is alive"])):
        lo, hi = 1.0, 50.0
        for _ in range(40):
            mid = (lo + hi) / 2
            view = lambda a, s, g, m=mid: f(a, s, g) * (m if a < 50 else 1.0)
            lo, hi = (mid, hi) if gain(moved, base, view, g) < 0 else (lo, mid)
        print(f"  {label}, aversion {g}: {hi:.2f} times")


# Share of the full benefit by claiming age, for a full retirement age of 67 (src/engine/ss/claiming.ts).
CLAIM = {62: 0.70, 65: 1 - 24 * 5 / 900, 67: 1.0, 70: 1.24}
CLAIM_SHAPES = {"": ("level (live rule)",), " + floor first, falls 1% from 65": ("floor first, falls 1% from 65",),
                " + shortest horizon 5": ("shortest horizon 5",)}


def claim_report(title, kw, kind="history"):
    rows = [(a, label, n[0]) for a in CLAIM for label, n in CLAIM_SHAPES.items() if not label or a in (67, 70)]
    with Pool(4) as pool:
        out = pool.map(job, [(n, {**kw, "ss_age": a, "ss_monthly": 1800 * CLAIM[a]}, kind, None, True) for a, _, n in rows])
    runs = {f"claim at {a}{label}": o for (a, label, _), o in zip(rows, out)}
    base = runs["claim at 67"]
    print(f"\n## {title}\ngains over claiming at 67 with the live rule, aversion 2; columns: " + "; ".join(VIEWS))
    for name, got in runs.items():
        m = Hn.measures(got, Hn.make_plan(**kw))
        print(f"{name:48} fail {m['failed']:3}/{m['windows']} life p10/med {m['lifetimeP10']:7,.0f}/{m['lifetimeMedian']:7,.0f}"
              f" yr1 {R.percentile([r[0]['spend'] for r in got.values()], 0.5):7,.0f} "
              + " ".join(f"{100 * gain(got, base, v, 2):+5.1f}" for v in VIEWS.values()))


def check():
    plan = Hn.make_plan(age=40)
    ms = history(plan, [1906, 1929, 1961])
    live = {y: R.simulate(plan, m) for y, m in ms.items()}
    assert run_shape(flat, plan, ms) == live or max(
        abs(a["spend"] - b["spend"]) for y in ms for a, b in zip(run_shape(flat, plan, ms)[y], live[y])) < 1e-6
    # At a steady return and no floor, spending follows the weights and the money lasts to the last year but
    # for what the 10-year shortest horizon holds back.
    sure = Hn.make_plan(age=40, ss=False, floor=0.0, returnOverride=0.04, haircut=0.0)
    rows = run_shape(decline(0.01), sure, {0: R.fixed_market(sure)}, shortest=1)[0]
    for a, b in zip(rows, rows[1:]):
        assert abs(b["spend"] / a["spend"] - 0.99) < 1e-9
    assert abs(rows[-1]["endBalance"]) < 1e-3
    print("checks pass")


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--quick", action="store_true")
    ap.add_argument("--second", action="store_true")
    ap.add_argument("--claim", action="store_true")
    ap.add_argument("--check", action="store_true")
    a = ap.parse_args()
    if a.check:
        return check()
    if a.claim:
        for age in (40, 60):
            claim_report(f"Age {age}", {"age": age})
            claim_report(f"Age {age}, reshuffled", {"age": age}, "reshuffled")
            claim_report(f"Age {age}, returns 1% lower", {"age": age, "haircut": 0.01})
        return
    if a.second:
        print("columns of the gain tables:", "; ".join(n for n in SECOND if n != "level (live rule)"))
        report("Age 40, second round", {"age": 40}, second=True)
        report("Age 40, second round, returns 1% lower", {"age": 40, "haircut": 0.01}, second=True, gammas=(2,))
        report("Age 40, second round, reshuffled", {"age": 40}, kind="reshuffled", second=True, gammas=(2,))
        report("Age 65, second round", {"age": 65}, second=True, gammas=(2,))
        print("\n## How much more the 40s must count for the 20% shift to break even")
        for g in (1.26, 2, 4):
            break_even({"age": 40}, g)
        return
    print("columns of the gain tables:", "; ".join(n for n in SHAPES if n != "level (live rule)"))
    print("rise at 40-49 paid for by a 20% cut at 75-84, by return:",
          {r: round(shift_give(0.2, r), 3) for r in (0.02, 0.03, 0.04, 0.05)})
    report("Age 40, Social Security, every start year", {"age": 40})
    if a.quick:
        return
    report("Returns 1% a year lower than the past", {"age": 40, "haircut": 0.01})
    report("No Social Security", {"age": 40, "ss": False})
    report("Starts 1881-1920 only", {"age": 40}, years=list(range(1881, 1921)), detail=False)
    report("Starts 1921-1961 only", {"age": 40}, years=list(range(1921, 1962)), detail=False)
    report("Reshuffled history, 20-year blocks", {"age": 40}, kind="reshuffled")
    report("Age 65", {"age": 65})


if __name__ == "__main__":
    main()
