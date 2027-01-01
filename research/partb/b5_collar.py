"""B5: a collar on year-to-year changes in spending, and simpler alternatives.

    research/.venv/bin/python -I research/partb/b5_collar.py              # everything, about 4 minutes
    research/.venv/bin/python -I research/partb/b5_collar.py --check      # identity checks only
    research/.venv/bin/python -I research/partb/b5_collar.py --only grid  # one section (check, grid,
                                                                          #   alt, robust, monotone, paths, catchup,
                                                                          #   mechanism)

Writes research/out/partb/b5-collar.md (every table in docs/research/b5-collar.md) and b5-collar.json.
One process, no worker pool (the box has little memory to spare).

What is simulated
-----------------
`simulate()` is rule.simulate_combined with the collar step (spec section 6) replaced by a
"smoother": a function of this year's amortised target and last year's planned spending that returns
T, the value the base and bonus (section 7) are worked out from. Everything else is the frozen rule
1.0.0 (sections 3-9). With the shock rule off, planned spending is max(T, F), so the floor always
wins over any smoother.

Smoothers (all in real terms; spendPrev = last year's planned spending, as the spec's collar uses):
    none                      T = target (the rule 1.0.0 default)
    collar d/u                T = min(max(target, spendPrev(1-d)), spendPrev(1+u)); d or u may be None
                              (no limit on that side). The spec's collar is d = 3%, u = 5%.
    valve d/u, ratio, cap     the collar, but spending is never held above ratio x target: the lower
                              limit becomes min(spendPrev(1-d), ratio x target)
    valve d/u, ratio, release the collar, but when the lower limit is above ratio x target, the down
                              limit is dropped for the year (T = target, or the up cap)
    mix a                     T = a spendPrev + (1-a) target (the Yale endowment's smoothing; a = share
                              of last year's spending)
    guardrails                the engine's guardrails with the collar off (spec section 6: hold last
                              year's spending inside 0.80-1.25 x target, else move 10%/15% toward it)
The first year has no spendPrev: T = target for every smoother.

`--check` asserts that `simulate()` reproduces rule.simulate_combined to 1e-9 for every collar cell
of the grid (None mapped to maxCut 1.0 / maxRaise 1e18 in the engine's collar) and for the
guardrails, with and without Social Security and with the shock rule on.
"""

from __future__ import annotations

import argparse
import json
import math
import sys
import time
from pathlib import Path

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE.parent))
import rule as R  # noqa: E402
import harness as Hn  # noqa: E402

OUT = HERE.parent / "out" / "partb"
DATA = R.load_returns()
EPS = R.MONEY_EPS

DOWNS = [None, 0.015, 0.025, 0.03, 0.05, 0.075, 0.10, 0.15, 0.20, 0.25]
UPS = [None, 0.03, 0.05, 0.10, 0.15, 0.25]


# ---------------------------------------------------------------------------------------------
# Smoothers
# ---------------------------------------------------------------------------------------------

def sm_none():
    return {"name": "none", "kind": "none"}


def pct(x):
    return "none" if x is None else f"{x * 100:g}%"


def sm_collar(d, u):
    return {"name": f"collar -{pct(d)}/+{pct(u)}" if (d or u) else "none", "kind": "collar", "d": d, "u": u}


def sm_valve(d, u, ratio, mode="cap"):
    return {"name": f"valve -{pct(d)}/+{pct(u)} at {ratio:g}x ({mode})", "kind": "valve", "d": d, "u": u,
            "ratio": ratio, "mode": mode}


def sm_mix(a):
    return {"name": f"mix {round(a * 100)}/{round((1 - a) * 100)} (last year/target)", "kind": "mix", "a": a}


def sm_guardrails():
    return {"name": "guardrails 0.80-1.25 (engine)", "kind": "guardrails",
            "g": {"enabled": True, "upper": 1.25, "lower": 0.8, "cut": 0.1, "raise": 0.15}}


def smooth(sm: dict, target: float, sp: float | None) -> float:
    if sp is None or sm["kind"] == "none":
        return target
    k = sm["kind"]
    if k == "collar":
        T = target
        if sm["d"] is not None:
            T = max(T, sp * (1.0 - sm["d"]))
        if sm["u"] is not None:
            T = min(T, sp * (1.0 + sm["u"]))
        return T
    if k == "valve":
        lo = sp * (1.0 - sm["d"]) if sm["d"] is not None else -math.inf
        cap = sm["ratio"] * target
        if lo > cap:
            lo = cap if sm["mode"] == "cap" else -math.inf
        T = max(target, lo)
        if sm["u"] is not None:
            T = min(T, sp * (1.0 + sm["u"]))
        return T
    if k == "mix":
        return sm["a"] * sp + (1.0 - sm["a"]) * target
    if k == "guardrails":
        return R.apply_guardrails(target, sp, sp, sm["g"])
    raise ValueError(k)


# ---------------------------------------------------------------------------------------------
# Simulation (rule.simulate_combined with the smoother in place of collar/guardrails)
# ---------------------------------------------------------------------------------------------

_MARKETS: dict = {}


def market(y0: int, H0: int) -> list[dict]:
    key = (y0, H0)
    if key not in _MARKETS:
        _MARKETS[key] = R.historical_market(DATA, y0, H0)
    return _MARKETS[key]


def simulate(plan: dict, mkt: list[dict], sm: dict) -> list[dict]:
    H0, F, wUS = plan["horizon"], plan["floor"], plan["wUS"]
    wEx = 1.0 - wUS
    shock = plan["shock"]
    basis = shock.get("basis", "nominal")
    basePrev = spendPrev = retPrev = retPrev2 = None
    P = plan["portfolio"]
    inc_a, one_a = plan["income"], plan["oneOff"]
    rows = []
    for k, m in enumerate(mkt):
        s = R.stock_share(plan, k)
        ret = R.assumed_return(m["capeUS"], m["capeEx"], wUS, s, plan["rBond"], plan["fee"],
                               plan.get("returnOverride"), "us")
        r = ret["r"]
        H = R.years_left(H0, k)
        pv = R.present_value(r, H, inc_a, one_a, k)
        W = max(P + pv, 0.0)
        target = W * R.annuity_factor(r, H) * plan["tilt"]
        T = smooth(sm, target, spendPrev)
        base, bonus = R.base_and_bonus(T, F, basePrev, plan["baseGrowth"], plan["baseCapShare"])
        status, share = R.shock_status(shock, F, retPrev, retPrev2, None)
        spend = base + share * bonus
        inc, one = R.at(inc_a, k), R.at(one_a, k)
        need = spend - inc - one
        withdrawal = min(need, P)
        unpaid = need - withdrawal
        spendActual = spend - min(unpaid, spend)
        realReturn = (s * (wUS * m["rUS"] + wEx * m["rEx"]) + (1.0 - s) * m["rBond"]
                      - plan["fee"] - plan["haircut"])
        nominalReturn = (1.0 + realReturn) * (1.0 + m["inflation"]) - 1.0
        endBalance = (P - withdrawal) * (1.0 + realReturn)
        rows.append({"year": m["year"], "age": plan["age"] + k, "balance": P, "target": target, "T": T,
                     "base": base, "bonus": bonus, "spend": spend, "spendActual": spendActual,
                     "status": status, "realReturn": realReturn, "nominalReturn": nominalReturn,
                     "endBalance": endBalance, "failed": spendActual < F - EPS, "ranOut": unpaid > EPS})
        retPrev2 = retPrev
        retPrev = nominalReturn if basis == "nominal" else realReturn
        basePrev, spendPrev, P = base, spend, endBalance
    return rows


def run(plan: dict, sm: dict, years: list[int] | None = None) -> dict[int, list[dict]]:
    H0 = plan["horizon"]
    ys = years if years is not None else R.start_years(DATA, H0)
    return {y: simulate(plan, market(y, H0), sm) for y in ys}


# Start years that failed somewhere in the grid come first, so the floor search stops early.
HARD = [1906, 1907, 1929, 1965, 1966, 1968, 1937, 1911, 1912, 1905, 1901, 1910, 1915, 1928, 1930]


def never_fails(plan: dict, sm: dict) -> bool:
    H0 = plan["horizon"]
    ys = R.start_years(DATA, H0)
    order = [y for y in HARD if y in ys] + [y for y in ys if y not in HARD]
    for y in order:
        if any(r["failed"] for r in simulate(plan, market(y, H0), sm)):
            return False
    return True


def highest_floor(plan: dict, sm: dict, step: float = 100.0) -> tuple[float, bool]:
    """rule.highest_floor with the smoother: bisection between 0 and the first-year target."""
    top = math.floor(R.first_year_target(plan) / step)
    ok = lambda i: never_fails({**plan, "floor": i * step}, sm)  # noqa: E731
    if ok(top):
        return top * step, True
    lo, hi = 0, top
    while hi - lo > 1:
        mid = (lo + hi) // 2
        if ok(mid):
            lo = mid
        else:
            hi = mid
    return lo * step, False


# ---------------------------------------------------------------------------------------------
# Measures
# ---------------------------------------------------------------------------------------------

def disc_level(sp: list[float], rate: float = 0.04) -> float:
    pv = sum(x / (1 + rate) ** k for k, x in enumerate(sp))
    return pv / sum(1 / (1 + rate) ** k for k in range(len(sp)))


def measures(paths: dict[int, list[dict]], plan: dict, base_paths: dict | None = None) -> dict:
    F = plan["floor"]
    ys = sorted(paths)
    P = R.percentile
    failed, touched, floor_years = [], 0, 0
    worst_cut, worst_at, dd_list, life, life_d, first10, last10, end = [], [], [], [], [], [], [], []
    worst_nf = []  # worst cut in a year the floor was still paid (run-out years left out)
    drift_max, drift_years, drift_starts, cuts20 = 0.0, 0, 0, 0
    for y in ys:
        rows = paths[y]
        sp = [r["spendActual"] for r in rows]
        if any(r["failed"] for r in rows):
            failed.append(y)
        t = sum(1 for x in sp if x <= F + EPS) if F > 0 else 0
        touched += t > 0
        floor_years += t
        wc, wat, wnf = 0.0, None, 0.0
        for k in range(1, len(sp)):
            if sp[k - 1] > 0:
                c = 1.0 - sp[k] / sp[k - 1]
                if c > wc:
                    wc, wat = c, rows[k]["year"]
                if not rows[k]["failed"]:
                    wnf = max(wnf, c)
                cuts20 += c >= 0.20 - 1e-12
        worst_nf.append(wnf)
        worst_cut.append(wc)
        worst_at.append(wat)
        peak, dd = sp[0], 0.0
        for x in sp:
            peak = max(peak, x)
            if peak > 0:
                dd = max(dd, 1.0 - x / peak)
        dd_list.append(dd)
        life.append(sum(sp) / len(sp))
        life_d.append(disc_level(sp))
        first10.append(sum(sp[:10]) / 10)
        last10.append(sum(sp[-10:]) / 10)
        end.append(rows[-1]["endBalance"])
        # drift: planned spending against what the rule without smoothing would plan from the same
        # balance, max(target, F). Above 1 means the smoother is holding spending up.
        any_d = False
        for r in rows:
            ref = max(r["target"], F)
            if ref > 0:
                q = r["spend"] / ref
                drift_max = max(drift_max, q)
                if q > 1.2 + 1e-12:
                    drift_years += 1
                    any_d = True
        drift_starts += any_d
    i = worst_cut.index(max(worst_cut))
    out = {
        "windows": len(ys), "failed": failed, "touched": touched, "floorYears": floor_years,
        "worstCut": worst_cut[i], "worstCutStart": ys[i], "worstCutYear": worst_at[i],
        "cutP90": P(worst_cut, 0.9), "worstCutNoFail": max(worst_nf), "cutNoFailP90": P(worst_nf, 0.9), "cuts20PerStart": cuts20 / len(ys),
        "maxFall": max(dd_list), "maxFallStart": ys[dd_list.index(max(dd_list))], "fallMedian": P(dd_list, 0.5),
        "lifeMedian": P(life, 0.5), "lifeP10": P(life, 0.1), "discP10": P(life_d, 0.1), "discMedian": P(life_d, 0.5),
        "first10Median": P(first10, 0.5), "last10Median": P(last10, 0.5), "last10P10": P(last10, 0.1),
        "endMedian": P(end, 0.5),
        "driftMax": drift_max, "driftYears": drift_years, "driftStarts": drift_starts,
    }
    if base_paths is not None:
        dl = [sum(r["spendActual"] for r in paths[y]) / sum(r["spendActual"] for r in base_paths[y]) - 1 for y in ys]
        dd_ = [disc_level([r["spendActual"] for r in paths[y]]) / disc_level([r["spendActual"] for r in base_paths[y]]) - 1
               for y in ys]
        out.update({"lifeVsNoneMean": sum(dl) / len(dl), "lifeVsNoneWorst": min(dl),
                    "discVsNoneMean": sum(dd_) / len(dd_), "discVsNoneWorst": min(dd_)})
    return out


def evaluate(plan: dict, sm: dict, hf: bool = True, base_paths: dict | None = None) -> dict:
    paths = run(plan, sm)
    m = measures(paths, plan, base_paths)
    if hf:
        m["highestFloor"], m["hfCapped"] = highest_floor(plan, sm)
    return m


# ---------------------------------------------------------------------------------------------
# Formatting
# ---------------------------------------------------------------------------------------------

def money(x):
    return f"${x:,.0f}"


def fails(m):
    f = m["failed"]
    if not f:
        return "0"
    s = ", ".join(str(y) for y in f[:6]) + (" ..." if len(f) > 6 else "")
    return f"{len(f)} ({s})"


def hf_s(m):
    return money(m["highestFloor"]) + (" (cap)" if m.get("hfCapped") else "") if "highestFloor" in m else ""


FULL_HDR = ("| Smoother | Fail (start years) | Highest floor | Touch (floor-years) | Worst cut | p90 cut | "
            "Worst cut, floor paid | "
            "Largest fall from peak | Life median | Life p10 | Disc. 4% p10 | First 10 median | "
            "Last 10 median | Median end | Drift max | Years >1.2x (starts) |")
FULL_SEP = "|" + " --- |" * 16


def full_row(name, m):
    return (f"| {name} | {fails(m)} | {hf_s(m)} | {m['touched']} ({m['floorYears']}) | "
            f"{m['worstCut']:.1%} ({m['worstCutStart']}, {m['worstCutYear']}) | {m['cutP90']:.1%} | "
            f"{m['worstCutNoFail']:.1%} | "
            f"{m['maxFall']:.1%} ({m['maxFallStart']}) | {money(m['lifeMedian'])} | {money(m['lifeP10'])} | "
            f"{money(m['discP10'])} | {money(m['first10Median'])} | {money(m['last10Median'])} | "
            f"{money(m['endMedian'])} | {m['driftMax']:.2f} | {m['driftYears']} ({m['driftStarts']}) |")


class Report:
    def __init__(self):
        self.lines: list[str] = []
        self.data: dict = {}

    def h(self, t):
        self.p(f"\n## {t}\n")

    def p(self, s=""):
        print(s, flush=True)
        self.lines.append(s)


# ---------------------------------------------------------------------------------------------
# Sections
# ---------------------------------------------------------------------------------------------

def plan_default(ss=True, **kw) -> dict:
    # Rule 1.0.0's defaults: B5 replaces the collar step itself and was run before rule 1.1.0.
    return Hn.make_plan_100(age=kw.pop("age", 40), plan_to=kw.pop("plan_to", 100), ss=ss, **kw)


def section_check(rep: Report):
    rep.h("Identity checks")
    n = 0
    for ss in (True, False):
        for shock_on in (False, True):
            plan = plan_default(ss, shock={"enabled": shock_on})
            ys = R.start_years(DATA, plan["horizon"])[::4] + [1906, 1929, 1951, 1966]
            cells = [(d, u) for d in DOWNS for u in UPS]
            for d, u in cells:
                # limitToAvailable False: the collar as B5 tested it (rule 1.1.0 also stops the limit
                # at the money available, which changes only planned amounts in years it ran out)
                eng = R.clone(plan, collar={"enabled": True, "maxCut": 1.0 if d is None else d,
                                            "maxRaise": 1e18 if u is None else u, "limitToAvailable": False})
                sm = sm_collar(d, u)
                for y in ys:
                    a = R.simulate_combined(eng, market(y, plan["horizon"]))
                    b = simulate(plan, market(y, plan["horizon"]), sm)
                    for ra, rb in zip(a, b):
                        for key in ("target", "base", "spend", "spendActual", "endBalance"):
                            assert abs(ra[key] - rb[key]) <= 1e-9 * max(1.0, abs(ra[key])), (d, u, y, key)
                        assert ra["failed"] == rb["failed"] and ra["status"] == rb["status"]
                    n += 1
            g = R.clone(plan, guardrails={"enabled": True})
            for y in ys:
                a = R.simulate_combined(g, market(y, plan["horizon"]))
                b = simulate(plan, market(y, plan["horizon"]), sm_guardrails())
                assert all(abs(ra["spend"] - rb["spend"]) <= 1e-9 * ra["spend"] for ra, rb in zip(a, b))
                n += 1
    # the baseline reproduces the published default figures (spec section 8 table, D36)
    plan = plan_default(True)
    m = evaluate(plan, sm_none())
    assert m["failed"] == [] and m["highestFloor"] == 31_500, m
    assert round(m["worstCut"], 3) == 0.390 and m["worstCutStart"] == 1951 and m["worstCutYear"] == 2009
    m2 = measures(run(plan_default(False), sm_none()), plan_default(False))
    assert m2["failed"] == [1906, 1907], m2["failed"]
    rep.p(f"simulate() equals rule.simulate_combined on {n} (cell, start year, set-up) paths; the "
          f"baseline gives highest floor $31,500, worst cut 39.0% (1951, 2009), failures without SS 1906, 1907.")


def section_grid(rep: Report):
    rep.h("Grid on the default plan (age 40 to 100, $1,000,000, $30,000 floor, fee 0.10%, shock off)")
    res = {}
    for ss in (True, False):
        plan = plan_default(ss)
        base = run(plan, sm_none())
        rep.p(f"\n### Social Security {'on' if ss else 'off'}: every cell\n")
        rep.p(FULL_HDR.replace("Smoother", "Down / up"))
        rep.p(FULL_SEP)
        for d in DOWNS:
            for u in UPS:
                t0 = time.time()
                m = evaluate(plan, sm_collar(d, u), base_paths=base)
                res[f"{'ss' if ss else 'noss'}|{d}|{u}"] = m
                rep.p(full_row(f"-{pct(d)} / +{pct(u)}", m))
        # compact matrices
        for title, fn in (
            ("Failing start years", lambda m: str(len(m["failed"]))),
            ("Highest floor that never failed", lambda m: f"{m['highestFloor'] / 1000:.1f}k"),
            ("Floor-years", lambda m: str(m["floorYears"])),
            ("Largest one-year cut", lambda m: f"{m['worstCut']:.1%}"),
            ("90th-percentile worst cut", lambda m: f"{m['cutP90']:.1%}"),
            ("Largest one-year cut in a year the floor was paid", lambda m: f"{m['worstCutNoFail']:.1%}"),
            ("Largest fall from earlier peak spending", lambda m: f"{m['maxFall']:.1%}"),
            ("Median ending balance", lambda m: money(m["endMedian"])),
            ("Lifetime spending, 10th percentile", lambda m: money(m["lifeP10"])),
            ("Lifetime spending, discounted at 4%, 10th percentile", lambda m: money(m["discP10"])),
            ("Median spending, first 10 years", lambda m: money(m["first10Median"])),
            ("Median spending, last 10 years", lambda m: money(m["last10Median"])),
            ("Worst drift (planned spending / max(target, floor))", lambda m: f"{m['driftMax']:.2f}"),
        ):
            rep.p(f"\n#### {title}, SS {'on' if ss else 'off'} (rows: down limit; columns: up limit)\n")
            rep.p("| down \\ up | " + " | ".join(pct(u) for u in UPS) + " |")
            rep.p("|" + " --- |" * (len(UPS) + 1))
            for d in DOWNS:
                rep.p(f"| {pct(d)} | " + " | ".join(fn(res[f"{'ss' if ss else 'noss'}|{d}|{u}"]) for u in UPS) + " |")
    rep.data["grid"] = res


def alternatives():
    return [
        sm_none(),
        # the collar as specified, and Vanguard's two published settings
        sm_collar(0.03, 0.05), sm_collar(0.025, 0.05), sm_collar(0.015, 0.05),
        # one side only
        sm_collar(0.10, None), sm_collar(0.15, None), sm_collar(0.20, None),
        sm_collar(None, 0.05), sm_collar(None, 0.10),
        # wide two-sided
        sm_collar(0.10, 0.05), sm_collar(0.15, 0.05), sm_collar(0.20, 0.05), sm_collar(0.15, 0.10),
        # (a) down limit with a safety valve
        sm_valve(0.03, 0.05, 1.2), sm_valve(0.03, None, 1.2), sm_valve(0.03, None, 1.1),
        sm_valve(0.03, None, 1.3), sm_valve(0.05, None, 1.2), sm_valve(0.10, None, 1.2),
        sm_valve(0.10, None, 1.1), sm_valve(0.10, 0.05, 1.2), sm_valve(0.03, None, 1.2, "release"),
        # (c) averaging
        sm_mix(0.3), sm_mix(0.5), sm_mix(0.7),
        # (d) the engine's guardrails
        sm_guardrails(),
    ]


def section_alt(rep: Report):
    rep.h("Alternatives on the default plan")
    res = {}
    for ss in (True, False):
        plan = plan_default(ss)
        base = run(plan, sm_none())
        rep.p(f"\n### Social Security {'on' if ss else 'off'}\n")
        rep.p(FULL_HDR)
        rep.p(FULL_SEP)
        for sm in alternatives():
            m = evaluate(plan, sm, base_paths=base)
            res[f"{'ss' if ss else 'noss'}|{sm['name']}"] = m
            rep.p(full_row(sm["name"], m))
        rep.p("\nLifetime spending against `none`, start year by start year (mean / worst start), "
              "undiscounted and discounted at 4%:\n")
        rep.p("| Smoother | Undiscounted mean | Undiscounted worst | Disc. 4% mean | Disc. 4% worst |")
        rep.p("| --- | --- | --- | --- | --- |")
        for sm in alternatives()[1:]:
            m = res[f"{'ss' if ss else 'noss'}|{sm['name']}"]
            rep.p(f"| {sm['name']} | {m['lifeVsNoneMean']:+.2%} | {m['lifeVsNoneWorst']:+.2%} | "
                  f"{m['discVsNoneMean']:+.2%} | {m['discVsNoneWorst']:+.2%} |")
    rep.data["alt"] = res


def candidates():
    return [sm_none(), sm_collar(0.03, 0.05), sm_collar(None, 0.05), sm_collar(0.10, None),
            sm_collar(0.15, None), sm_collar(0.20, None), sm_collar(0.10, 0.05), sm_collar(0.15, 0.05),
            sm_collar(0.25, None), sm_collar(0.20, 0.05), sm_collar(0.20, 0.10), sm_valve(0.10, None, 1.2),
            sm_mix(0.5)]


def situations():
    S = []
    S.append(("default (40, SS)", dict(ss=True)))
    S.append(("default, no SS", dict(ss=False)))
    S.append(("haircut 1 pt", dict(ss=True, haircut=0.01)))
    S.append(("haircut 2 pts", dict(ss=True, haircut=0.02)))
    S.append(("haircut 1 pt, no SS", dict(ss=False, haircut=0.01)))
    S.append(("fee 0", dict(ss=True, fee=0.0)))
    S.append(("fee 0.5%", dict(ss=True, fee=0.005)))
    S.append(("floor $25,000", dict(ss=True, floor=25_000.0)))
    S.append(("floor $35,000", dict(ss=True, floor=35_000.0)))
    S.append(("age 55 to 100", dict(ss=True, age=55)))
    S.append(("age 65 to 100", dict(ss=True, age=65)))
    S.append(("age 65 to 95", dict(ss=True, age=65, plan_to=95)))
    S.append(("age 65 to 95, no SS", dict(ss=False, age=65, plan_to=95)))
    S.append(("stocks 80%", dict(ss=True, stockShare=0.8)))
    S.append(("stocks 60%", dict(ss=True, stockShare=0.6)))
    S.append(("shock rule on (graduated)", dict(ss=True, shock={"enabled": True})))
    return S


ROB_HDR = ("| Situation | Smoother | Fail | Highest floor | Floor-years | Worst cut | p90 cut | Life p10 | "
           "Disc. 4% p10 | First 10 median | Last 10 median | Drift max |")


def section_robust(rep: Report):
    rep.h("Robustness of the candidates")
    res = {}
    rep.p(ROB_HDR)
    rep.p("|" + " --- |" * 12)
    for sname, kw in situations():
        kw = dict(kw)
        plan = plan_default(kw.pop("ss"), **kw)
        for sm in candidates():
            m = evaluate(plan, sm)
            res[f"{sname}|{sm['name']}"] = m
            rep.p(f"| {sname} | {sm['name']} | {fails(m)} | {hf_s(m)} | {m['floorYears']} | {m['worstCut']:.1%} | "
                  f"{m['cutP90']:.1%} | {money(m['lifeP10'])} | {money(m['discP10'])} | {money(m['first10Median'])} | "
                  f"{money(m['last10Median'])} | {m['driftMax']:.2f} |")
    # each candidate at its own highest floor (default plan, SS on)
    rep.p("\n### Each candidate at its own highest floor (default plan, SS on)\n")
    rep.p("| Smoother | Own highest floor | Touch (floor-years) | Worst cut | p90 cut | Life p10 | Disc. 4% p10 | "
          "Last 10 median | Drift max |")
    rep.p("|" + " --- |" * 9)
    for sm in candidates():
        hf = res[f"default (40, SS)|{sm['name']}"]["highestFloor"]
        plan = plan_default(True, floor=hf)
        m = measures(run(plan, sm), plan)
        res[f"own floor|{sm['name']}"] = {**m, "floor": hf}
        rep.p(f"| {sm['name']} | {money(hf)} | {m['touched']} ({m['floorYears']}) | {m['worstCut']:.1%} | "
              f"{m['cutP90']:.1%} | {money(m['lifeP10'])} | {money(m['discP10'])} | {money(m['last10Median'])} | "
              f"{m['driftMax']:.2f} |")
    rep.data["robust"] = res


def section_monotone(rep: Report):
    """The floor solver assumes failures only grow with the floor; check by scan for the candidates."""
    rep.h("Monotonicity of failures in the floor (scan, every $100)")
    for ss in (True, False):
        for sm in candidates():
            plan = plan_default(ss)
            hf, _ = highest_floor(plan, sm)
            lo = int(hf) - 3000
            bad = []
            first_fail = None
            for F in range(lo, int(hf) + 3100, 100):
                ok = never_fails({**plan, "floor": float(F)}, sm)
                if not ok and first_fail is None:
                    first_fail = F
                if ok and first_fail is not None:
                    bad.append(F)
            rep.p(f"- SS {'on' if ss else 'off'}, {sm['name']}: solver ${hf:,.0f}; scan ${lo:,}-${int(hf) + 3000:,}: "
                  f"first failing floor ${first_fail:,}" + (f"; NON-MONOTONE at {bad}" if bad else "; monotone"))


PATH_WINDOWS = [(1929, 1929, 1942), (1966, 1966, 1984), (1951, 2005, 2016), (1906, 1906, 1922)]


def section_paths(rep: Report):
    rep.h("Year-by-year paths around the crashes (default plan, SS on; actual spending)")
    sms = [sm_none(), sm_collar(0.03, 0.05), sm_collar(None, 0.05), sm_collar(0.20, None),
           sm_collar(0.15, None), sm_collar(0.20, 0.05), sm_mix(0.5)]
    short = ["none", "-3/+5", "none/+5", "-20/none", "-15/none", "-20/+5", "mix 50/50"]
    plan = plan_default(True)
    for y0, a, b in PATH_WINDOWS:
        paths = {sm["name"]: simulate(plan, market(y0, plan["horizon"]), sm) for sm in sms}
        rep.p(f"\n### Start year {y0}, calendar years {a}-{b}\n")
        rep.p("| Year | Age | Mix real return | Target (none) | " + " | ".join(short) + " |")
        rep.p("|" + " --- |" * (4 + len(short)))
        base = paths["none"]
        for k, r in enumerate(base):
            if a <= r["year"] <= b:
                cells = []
                for sm in sms:
                    rr = paths[sm["name"]][k]
                    cells.append(money(rr["spendActual"]) + ("*" if rr["failed"] else ""))
                rep.p(f"| {r['year']} | {r['age']} | {r['realReturn']:+.1%} | {money(r['target'])} | " + " | ".join(cells) + " |")
        rep.p("\nWhole path: lifetime average / ending balance / worst cut / floor-years\n")
        rep.p("| Smoother | Lifetime average | Ending balance | Worst cut | Floor-years | Failed |")
        rep.p("| --- | --- | --- | --- | --- | --- |")
        for sm, s in zip(sms, short):
            rows = paths[sm["name"]]
            sp = [r["spendActual"] for r in rows]
            wc = max([1 - sp[k] / sp[k - 1] for k in range(1, len(sp)) if sp[k - 1] > 0] + [0.0])
            rep.p(f"| {s} | {money(sum(sp) / len(sp))} | {money(rows[-1]['endBalance'])} | {wc:.1%} | "
                  f"{sum(1 for x in sp if x <= plan['floor'] + EPS)} | {any(r['failed'] for r in rows)} |")


def section_catchup(rep: Report):
    """Where the cap on rises binds: in years when spending is still recovering from a fall, or in
    ordinary rising years? A year is 'recovering' when spending at the start of it is 10% or more
    below the highest earlier spending of the same path."""
    rep.h("Where the cap on rises binds (default plan)")
    rep.p("| SS | Smoother | Years capped (share of all years) | Of which recovering | Spending held below its own target, "
          "average per year | Of which in recovering years | Median withheld in a capped recovering year |")
    rep.p("|" + " --- |" * 7)
    for ss in (True, False):
        plan = plan_default(ss)
        for sm in (sm_collar(None, 0.05), sm_collar(None, 0.10), sm_collar(0.20, 0.05), sm_collar(0.20, 0.10)):
            n_years = capped = capped_rec = 0
            w_all = w_rec = 0.0
            rec_gaps = []
            for y, rows in run(plan, sm).items():
                peak = None
                for k, r in enumerate(rows):
                    n_years += 1
                    prev = rows[k - 1]["spend"] if k else None
                    recovering = peak is not None and prev is not None and prev <= 0.9 * peak
                    own = max(r["target"], plan["floor"])
                    if r["spend"] < own - EPS:
                        gap = own - r["spend"]
                        capped += 1
                        w_all += gap
                        if recovering:
                            capped_rec += 1
                            w_rec += gap
                            rec_gaps.append(gap / own)
                    peak = r["spend"] if peak is None else max(peak, r["spend"])
            rep.p(f"| {'on' if ss else 'off'} | {sm['name']} | {capped} ({capped / n_years:.0%}) | "
                  f"{capped_rec} ({capped_rec / max(capped, 1):.0%}) | {money(w_all / n_years)} | {w_rec / max(w_all, 1):.0%} | "
                  f"{R.percentile(rec_gaps, 0.5) if rec_gaps else 0:.1%} |")


def section_mechanism(rep: Report):
    """Why tight down limits fail: when the first failure comes, and what the fixed-return path does."""
    rep.h("Mechanism: age at the first failed year, and the fixed-return path")
    rep.p("| SS | Smoother | Failing start years | First failed year at age 40-59 | 60-69 | 70-79 | 80-89 | 90-99 |")
    rep.p("|" + " --- |" * 8)
    for ss in (True, False):
        plan = plan_default(ss)
        for sm in (sm_collar(0.03, 0.05), sm_collar(0.03, None), sm_collar(0.05, None), sm_collar(0.05, 0.05),
                   sm_collar(0.10, None), sm_collar(0.15, None), sm_collar(0.20, None)):
            bands = {b: 0 for b in ("40-59", "60-69", "70-79", "80-89", "90-99")}
            n = 0
            for rows in run(plan, sm).values():
                ages = [r["age"] for r in rows if r["failed"]]
                if ages:
                    n += 1
                    a0 = ages[0]
                    bands["40-59" if a0 < 60 else f"{a0 // 10 * 10}-{a0 // 10 * 10 + 9}"] += 1
            rep.p(f"| {'on' if ss else 'off'} | {sm['name']} | {n} | " + " | ".join(str(v) for v in bands.values()) + " |")
    rep.p("\nFixed-return path (every year returns the rule's own r; spec section 10), SS on: planned spending "
          "at ages 88-99 and the balance left at 100.\n")
    plan = plan_default(True)
    r = R.assumed_return(plan["capeUS"], plan["capeEx"], plan["wUS"], 1.0, plan["rBond"], plan["fee"])["r"]
    mkt = [{"year": None, "rUS": r + plan["fee"], "rEx": r + plan["fee"], "rBond": 0.0, "inflation": 0.0,
            "capeUS": plan["capeUS"], "capeEx": plan["capeEx"]} for _ in range(plan["horizon"])]
    ref = R.run_fixed(plan)
    rep.p("| Smoother | " + " | ".join(str(a) for a in range(88, 100)) + " | Left at 100 |")
    rep.p("|" + " --- |" * 14)
    for sm in (sm_none(), sm_collar(0.03, 0.05), sm_collar(0.05, None), sm_collar(0.075, None), sm_collar(0.25, None)):
        rows = simulate(plan, mkt, sm)
        if sm["kind"] == "none":  # same path as the engine's fixed path
            assert all(abs(a["spend"] - b["spend"]) < 1e-6 for a, b in zip(rows, ref))
        rep.p(f"| {sm['name']} | " + " | ".join(money(x["spend"]) for x in rows[48:]) + f" | {money(rows[-1]['endBalance'])} |")


SECTIONS = {"check": section_check, "grid": section_grid, "alt": section_alt, "robust": section_robust,
            "monotone": section_monotone, "paths": section_paths,
            "catchup": section_catchup, "mechanism": section_mechanism}


def main(argv):
    ap = argparse.ArgumentParser()
    ap.add_argument("--check", action="store_true")
    ap.add_argument("--only", choices=list(SECTIONS), action="append")
    a = ap.parse_args(argv)
    names = ["check"] if a.check else (a.only or list(SECTIONS))
    rep = Report()
    rep.p("# B5 collar: tables (generated by research/partb/b5_collar.py)")
    t0 = time.time()
    for n in names:
        SECTIONS[n](rep)
        print(f"[{n} done, {time.time() - t0:.0f} s]", file=sys.stderr, flush=True)
    OUT.mkdir(parents=True, exist_ok=True)
    suffix = "" if (not a.only and not a.check) else "-" + "-".join(names)
    (OUT / f"b5-collar{suffix}.md").write_text("\n".join(rep.lines) + "\n")
    (OUT / f"b5-collar{suffix}.json").write_text(json.dumps(rep.data, indent=1, default=str) + "\n")
    return 0


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
