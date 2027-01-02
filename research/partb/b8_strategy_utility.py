"""B8: which strategy gives the most enjoyment for the same portfolio, once age is counted?

    python3 -I research/partb/b8_strategy_utility.py            # tables for docs/research/b8-strategy-utility.md
    python3 -I research/partb/b8_strategy_utility.py --caps     # spending above a cap in old age adds nothing
    python3 -I research/partb/b8_strategy_utility.py --check    # identity checks

Research only. No rule changes. Every strategy runs through the same markets. A gain is B6's: the equal
percentage rise in every year's spending that would make VISTA as good as the other strategy, so a
minus sign means VISTA did better. Money left at death counts for nothing here.
"""
from __future__ import annotations

import argparse
import sys
from functools import lru_cache
from multiprocessing import Pool
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
import b6_age_shape as B6  # noqa: E402
from b6_age_shape import Hn, R, alive, either_alive, gain, history, reshuffled  # noqa: E402

LAST = 99  # the last age with spending in a plan to 100

STRATEGIES = {
    "VISTA": ("combined", None),
    "Fixed 4%": ("fixed", 0.04),
    "Vanguard 4%": ("vanguard", 0.04),
    "GK 4%": ("gk", 0.04),
    "GK 4.5%": ("gk", 0.045),
    "GK 5%": ("gk", 0.05),
    "GK 5.5%": ("gk", 0.055),
    "VPW": ("vpw", None),
}


@lru_cache(None)
def memory(a: int, s: int, share: float, fade: float) -> float:
    """A year's own enjoyment, plus `share` of it again each later year while alive, fading by `fade` a year."""
    return alive(a, s) + share * sum((1 - fade) ** (j - 1) * alive(a + j, s) for j in range(1, LAST - a + 1))


def after70(rate):
    return lambda a, s, g: alive(a, s) * (1 - rate) ** max(a - 70, 0)


# Ordered from no age effect to the strongest. Only the survival odds are measured at these ages; the
# sizes of the health and memory effects are assumptions, set wide on purpose.
VIEWS = {
    "every year counts the same": lambda a, s, g: 1.0,
    "odds either of two is alive": lambda a, s, g: either_alive(a, s),
    "odds one person is alive": lambda a, s, g: alive(a, s),
    "alive, enjoys 1% less a year from 70": after70(0.01),
    "alive, enjoys 3% less a year from 70": after70(0.03),
    "alive, memories 2% a year, fade 10%": lambda a, s, g: memory(a, s, 0.02, 0.10),
    "alive, memories 5% a year, fade 5%": lambda a, s, g: memory(a, s, 0.05, 0.05),
    "alive, memories 10% a year, no fade": lambda a, s, g: memory(a, s, 0.10, 0.0),
    "alive, 3% less from 70, memories 5%/5%": lambda a, s, g: memory(a, s, 0.05, 0.05) * 0.97 ** max(a - 70, 0),
    "alive, 2% impatience": lambda a, s, g: alive(a, s) * 0.98 ** (a - s),
    "only years before 70": lambda a, s, g: 1.0 if a < 70 else 0.0,
}


def job(args):
    name, kw, kind = args
    rule, rate = STRATEGIES[name]
    plan = {**Hn.make_plan(**kw), "rule": rule}
    if rate is not None:
        plan["ruleParams"] = {**(plan.get("ruleParams") or {}), "rate": rate}
    markets = reshuffled(plan) if kind == "reshuffled" else history(plan)
    return {y: R.simulate(plan, m) for y, m in markets.items()}


def med(v):
    return R.percentile(list(v), 0.5)


def facts(paths):
    """Medians over start years: spent by 70, 75 and in all; expected to be spent while alive; balance at the
    middle age of death (the first age with under half still alive)."""
    rows0 = next(iter(paths.values()))
    s = rows0[0]["age"]
    death = next(a for a in range(s, 110) if alive(a, s) < 0.5)
    upto = lambda rows, a: sum(r["spendActual"] for r in rows if r["age"] < a)
    return {
        "first": med(p[0]["spendActual"] for p in paths.values()),
        "by70": med(upto(p, 70) for p in paths.values()),
        "by75": med(upto(p, 75) for p in paths.values()),
        "total": med(upto(p, 200) for p in paths.values()),
        "alive": med(sum(r["spendActual"] * alive(r["age"], s) for r in p) for p in paths.values()),
        "low": min(r["spendActual"] for p in paths.values() for r in p),
        "left": med(next(r["endBalance"] for r in p if r["age"] == min(death, LAST)) for p in paths.values()),
        "death": death,
    }


def break_even(runs, other, g, base_view, cut=70):
    """How many times as much a year before `cut` must count for VISTA to match the other strategy."""
    f = VIEWS[base_view]
    at = lambda m: gain(runs[other], runs["VISTA"], lambda a, s, g: f(a, s, g) * (m if a < cut else 1.0), g)
    if at(1.0) <= 0:
        return 1.0
    lo, hi = 1.0, 200.0
    if at(hi) > 0:
        return float("inf")
    for _ in range(40):
        mid = (lo + hi) / 2
        lo, hi = (mid, hi) if at(mid) > 0 else (lo, mid)
    return hi


def report(title, kw, kind="history", gammas=(1.26, 2, 4)):
    print(f"\n## {title}")
    with Pool(4) as pool:
        runs = dict(zip(STRATEGIES, pool.map(job, [(n, kw, kind) for n in STRATEGIES])))
    for n, p in runs.items():
        f = facts(p)
        print(f"{n:12s} yr1 {f['first']:7,.0f}  by 70 {f['by70']:10,.0f}  by 75 {f['by75']:10,.0f}  total {f['total']:10,.0f}"
              f"  while alive {f['alive']:10,.0f}  lowest {f['low']:7,.0f}  left at {f['death']} {f['left']:10,.0f}")
    others = [n for n in STRATEGIES if n != "VISTA"]
    for g in gammas:
        print(f"\n  gain over VISTA, aversion {g}\n  {'':42s}" + "".join(f"{n:>12s}" for n in others))
        for v, f in VIEWS.items():
            print(f"  {v:42s}" + "".join(f"{100 * gain(runs[n], runs['VISTA'], f, g):+12.1f}" for n in others))
    for v in ("every year counts the same", "odds one person is alive"):
        for g in gammas:
            print(f"  years before 70 must count this many times as much, {v}, aversion {g}: " +
                  "  ".join(f"{n} {break_even(runs, n, g, v):.2f}" for n in others))
    return runs


def capped_utility(paths, view, g, cap, age, scale=1.0):
    """B6's utility, but from `age` on a year's spending above `cap` adds nothing."""
    tot = wt = 0.0
    for rows in paths.values():
        s = rows[0]["age"]
        for row in rows:
            c = max(row["spendActual"] * scale, B6.MIN_SPEND)
            if row["age"] >= age:
                c = min(c, cap)
            m = view(row["age"], s, g)
            tot += m * (c / 50_000.0) ** (1 - g) / (1 - g)
            wt += m
    return tot / wt


def capped_gain(paths, base, view, g, cap, age):
    """The rise in every year of `base` that makes it as good; found by search, as a cap breaks the formula."""
    want = capped_utility(paths, view, g, cap, age)
    lo, hi = 0.3, 3.0
    for _ in range(45):
        mid = (lo + hi) / 2
        lo, hi = (mid, hi) if capped_utility(base, view, g, cap, age, mid) < want else (lo, mid)
    return hi - 1


CAPS = [(float("inf"), 0), (150_000, 80), (100_000, 80), (75_000, 80), (60_000, 80), (100_000, 70), (75_000, 70), (100_000, 0)]


def cap_report(kw):
    names = ("VISTA", "GK 4%", "GK 5%", "Vanguard 4%", "VPW")
    with Pool(4) as pool:
        runs = dict(zip(names, pool.map(job, [(n, kw, "history") for n in names])))
    print("\n## Spending at 80 and over, all start years and ages weighed by one person's survival odds")
    for n, p in runs.items():
        rows = [(r["spendActual"], alive(r["age"], rs[0]["age"])) for rs in p.values() for r in rs if r["age"] >= 80]
        dollars, people = sum(c * w for c, w in rows), sum(w for _, w in rows)
        life = sum(r["spendActual"] * alive(r["age"], rs[0]["age"]) for rs in p.values() for r in rs)
        print(f"{n:12s} median at 85 {med(r['spendActual'] for rs in p.values() for r in rs if r['age'] == 85):8,.0f}" + "".join(
            f"   over {cap/1000:.0f}k: {100 * sum(w for c, w in rows if c > cap) / people:3.0f}% of years, "
            f"{100 * sum(max(c - cap, 0) * w for c, w in rows) / life:4.1f}% of lifetime $" for cap in (75_000, 100_000, 150_000)))
    for v in ("every year counts the same", "odds either of two is alive", "odds one person is alive"):
        for g in (1.26, 2, 4):
            print(f"\n  gain over VISTA, {v}, aversion {g}\n  {'':26s}" + "".join(f"{n:>12s}" for n in names[1:]))
            for cap, age in CAPS:
                label = "no cap" if cap == float("inf") else f"cap {cap/1000:.0f}k from {age or 'any age'}"
                print(f"  {label:26s}" + "".join(
                    f"{100 * capped_gain(runs[n], runs['VISTA'], VIEWS[v], g, cap, age):+12.1f}" for n in names[1:]))


def check():
    kw = {"age": 40}
    runs = {n: job((n, kw, "history")) for n in ("VISTA", "GK 4%", "GK 5%")}
    f = VIEWS["every year counts the same"]
    assert abs(gain(runs["VISTA"], runs["VISTA"], f, 2)) < 1e-12
    # Each rate rule starts at its rate, and a strategy with 10% more every year gains 10%.
    assert all(abs(p[0]["spendActual"] - 40_000) < 1 for p in runs["GK 4%"].values())
    assert all(abs(p[0]["spendActual"] - 50_000) < 1 for p in runs["GK 5%"].values())
    up = {y: [{**r, "spendActual": r["spendActual"] * 1.1} for r in p] for y, p in runs["VISTA"].items()}
    for g in (1.26, 2, 4):
        assert abs(gain(up, runs["VISTA"], f, g) - 0.1) < 1e-9
    # No memories is the plain survival view.
    assert all(abs(memory(a, 40, 0.0, 0.0) - alive(a, 40)) < 1e-12 for a in range(40, 100))
    # With no cap the search finds the formula's answer.
    assert abs(capped_gain(runs["GK 4%"], runs["VISTA"], f, 2, float("inf"), 0) - gain(runs["GK 4%"], runs["VISTA"], f, 2)) < 1e-9
    print("checks pass")


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--check", action="store_true")
    ap.add_argument("--caps", action="store_true")
    a = ap.parse_args()
    if a.check:
        return check()
    if a.caps:
        return cap_report({"age": 40})
    report("Age 40, Social Security, every start year", {"age": 40})
    report("Returns 1% a year lower than the past", {"age": 40, "haircut": 0.01}, gammas=(2,))
    report("Reshuffled history, 20-year blocks", {"age": 40}, "reshuffled", gammas=(2,))
    report("Age 65", {"age": 65}, gammas=(2,))


if __name__ == "__main__":
    main()
