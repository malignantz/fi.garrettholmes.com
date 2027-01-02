"""B9: how smooth is VISTA, and does its valuation reading (CAPE) let it spend sooner and stay smoother?

    python3 -I research/partb/b9_smoothness.py            # tables for docs/research/b9-smoothness.md
    python3 -I research/partb/b9_smoothness.py --check    # identity checks

Research only. No rule changes. CAPE is switched off by giving VISTA one assumed return for every year.
The level of that return matters more than the signal, so the constant is matched two ways: to VISTA's
own average, and to VISTA's median spending in the first year. Gains are B6's and B8's.
"""
from __future__ import annotations

import sys
from multiprocessing import Pool
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
import b6_age_shape as B6  # noqa: E402
from b6_age_shape import Hn, R, gain, history, reshuffled  # noqa: E402
from b8_strategy_utility import VIEWS, facts, med  # noqa: E402

NO_LIMIT = {"enabled": True, "maxCut": None, "maxRaise": None}


def simulate(args):
    """name, rule, plan settings, starting rate, kind of market -> paths by start year."""
    rule, kw, rate, kind = args
    plan = {**Hn.make_plan(**kw), "rule": rule}
    if rate is not None:
        plan["ruleParams"] = {**(plan.get("ruleParams") or {}), "rate": rate}
    markets = reshuffled(plan) if kind == "reshuffled" else history(plan)
    return {y: R.simulate(plan, m) for y, m in markets.items()}


def average_return(kw, kind):
    """The mean gross assumed return VISTA used, over every start year and age."""
    plan = Hn.make_plan(**kw)
    markets = reshuffled(plan) if kind == "reshuffled" else history(plan)
    rs = [R.assumed_return(*(R._valuation(plan, m)[:2]), plan["wUS"], R.stock_share(plan, k), plan["rBond"], 0.0)["r"]
          for ms in markets.values() for k, m in enumerate(ms[:plan["horizon"]])]
    return sum(rs) / len(rs)


def matched_first(kw, want, kind):
    """The constant assumed return whose first-year spending is `want`."""
    lo, hi = 0.0, 0.12
    for _ in range(30):
        mid = (lo + hi) / 2
        plan = Hn.make_plan(**{**kw, "returnOverride": mid})
        m = next(iter(history(plan).values()))
        lo, hi = (mid, hi) if R.simulate(plan, m[:])[0]["spendActual"] < want else (lo, mid)
    return hi


def smooth(path):
    """Year-to-year measures of one start year's spending, after inflation."""
    c = [r["spendActual"] for r in path]
    ch = [b / a - 1 for a, b in zip(c, c[1:]) if a > 0]
    peak = fall = 0.0
    for x in c:
        peak = max(peak, x)
        fall = max(fall, 1 - x / peak)
    return {
        "largest cut": max(0.0, -min(ch)),
        "fall from peak": fall,
        "mean change": sum(map(abs, ch)) / len(ch),
        "cuts over 5%": sum(x < -0.05 for x in ch),
        "cuts over 10%": sum(x < -0.10 for x in ch),
        "years below first": sum(x < c[0] - 1 for x in c),
    }


def hurt(paths, extra, fade=0.0):
    """Spending as felt when a fall hurts beyond the lower spending itself: each dollar below what one is
    used to takes away `extra` more dollars. `fade` is how much of the old habit is kept each year."""
    out = {}
    for y, p in paths.items():
        used, rows = p[0]["spendActual"], []
        for r in p:
            c = r["spendActual"]
            rows.append({**r, "spendActual": c - extra * max(used - c, 0.0)})
            used = fade * used + (1 - fade) * c
        out[y] = rows
    return out


FEEL = {"falls hurt no more": (0, 0), "1 extra, used to it in 1 year": (1, 0), "2 extra, used to it in 1 year": (2, 0),
        "1 extra, half-used in 3 years": (1, 0.8), "2 extra, half-used in 3 years": (2, 0.8)}


def report(title, kw, kind="history"):
    print(f"\n## {title}")
    base = simulate(("combined", kw, None, kind))
    first = med(p[0]["spendActual"] for p in base.values())
    avg = average_return(kw, kind)
    same = matched_first(kw, first, kind)
    rate = first / Hn.make_plan(**kw)["portfolio"]
    print(f"VISTA's average assumed return {avg:.4%} before fees; the constant with the same median first year {same:.4%}")
    jobs = {
        "VISTA": ("combined", kw, None, kind),
        "no CAPE, same average": ("combined", {**kw, "returnOverride": avg}, None, kind),
        "no CAPE, same first": ("combined", {**kw, "returnOverride": same}, None, kind),
        "VISTA, no cut limit": ("combined", {**kw, "collar": NO_LIMIT}, None, kind),
        "no CAPE, no cut limit": ("combined", {**kw, "returnOverride": avg, "collar": NO_LIMIT}, None, kind),
        "Fixed 4%": ("fixed", kw, 0.04, kind),
        "Vanguard 4%": ("vanguard", kw, 0.04, kind),
        "Vanguard, VISTA's first": ("vanguard", kw, rate, kind),
        "GK 4%": ("gk", kw, 0.04, kind),
        "GK, VISTA's first": ("gk", kw, rate, kind),
        "VPW": ("vpw", kw, None, kind),
    }
    with Pool(4) as pool:
        runs = dict(zip(jobs, pool.map(simulate, jobs.values())))
    keys = list(smooth(next(iter(base.values()))))
    print(f"\n{'median of start years':25s}{'first':>8s}{'10th pct':>9s}{'by 70':>11s}{'total':>11s}{'lowest':>8s}{'failed':>7s}" +
          "".join(f"{k:>18s}" for k in keys) + f"{'worst cut':>11s}{'worst fall':>11s}")
    for n, p in runs.items():
        f, s = facts(p), [smooth(x) for x in p.values()]
        firsts = [x[0]["spendActual"] for x in p.values()]
        show = lambda k, v: f"{v:18.1f}" if k.startswith(("cuts", "years")) else f"{v:18.1%}"
        print(f"{n:25s}{f['first']:8,.0f}{R.percentile(firsts, 0.1):9,.0f}{f['by70']:11,.0f}{f['total']:11,.0f}{f['low']:8,.0f}"
              f"{sum(any(r['failed'] for r in x) for x in p.values()):7d}" +
              "".join(show(k, med(x[k] for x in s)) for k in keys) +
              f"{max(x['largest cut'] for x in s):11.1%}{max(x['fall from peak'] for x in s):11.1%}")
    print(f"\n{'start years with a year below':32s}{'$30,000':>9s}{'$25,000':>9s}{'$20,000':>9s}{'typical low':>13s}{'lowest':>9s}")
    for n, p in runs.items():
        lows = [min(r["spendActual"] for r in x) for x in p.values()]
        print(f"{n:32s}" + "".join(f"{sum(x < lim - 1 for x in lows):9d}" for lim in (30000, 25000, 20000)) +
              f"{med(lows):13,.0f}{min(lows):9,.0f}")
    others = [n for n in runs if n != "VISTA"]
    for v in ("every year counts the same", "odds either of two is alive", "odds one person is alive"):
        for g in (1.26, 2, 4):
            print(f"\n  gain over VISTA, {v}, aversion {g}\n  {'':32s}" + "".join(f"{n[:22]:>24s}" for n in others))
            for label, (extra, fade) in FEEL.items():
                felt = hurt(runs["VISTA"], extra, fade)
                print(f"  {label:32s}" + "".join(
                    f"{100 * gain(hurt(runs[n], extra, fade), felt, VIEWS[v], g):+24.1f}" for n in others))
    return runs


def check():
    row = lambda *c: [{"spendActual": x, "age": 40 + i} for i, x in enumerate(c)]
    s = smooth(row(100, 90, 99, 49.5))
    assert abs(s["largest cut"] - 0.5) < 1e-12 and abs(s["fall from peak"] - 0.505) < 1e-12
    assert s["cuts over 5%"] == 2 and s["years below first"] == 2  # a dollar short is not counted
    # A fall of 10 hurts like 10 more, once; a rise does not; with no extra nothing changes.
    felt = [r["spendActual"] for r in hurt({0: row(100, 90, 90, 120)}, 1)[0]]
    assert felt == [100, 80, 90, 120]
    assert [r["spendActual"] for r in hurt({0: row(100, 90)}, 0)[0]] == [100, 90]
    # Giving the rule its own average changes the signal and nothing else: first-year spending is then the same every start.
    kw = {"age": 40}
    flat = simulate(("combined", {**kw, "returnOverride": average_return(kw, "history")}, None, "history"))
    assert max(p[0]["spendActual"] for p in flat.values()) - min(p[0]["spendActual"] for p in flat.values()) < 1e-6
    print("checks pass")


if __name__ == "__main__":
    if "--check" in sys.argv:
        check()
    else:
        report("Age 40, Social Security, every start year", {"age": 40})
        report("Returns 1% a year lower than the past", {"age": 40, "haircut": 0.01})
        report("Reshuffled history, 20-year blocks", {"age": 40}, "reshuffled")
        report("Age 65", {"age": 65})
