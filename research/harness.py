"""Experiment harness on top of research/rule.py, for the claims check and the Part B variants.

Library use (from research/, or with research/ on sys.path):

    import rule as R, harness as Hn
    data = R.load_returns()
    plan = Hn.make_plan(age=55, fee=0.001, haircut=0.01, ss=True,
                        shock={"variant": "graduated", "basis": "real"})
    res = Hn.run(plan, data)          # {"paths", "summary", "measures"}
    print(Hn.fmt_measures(res["measures"]))

Command line (prints the Part B measures for one variant):

    research/.venv/bin/python -I research/harness.py --age 55 --haircut 0.01 \
        --shock graduated --basis real
    research/.venv/bin/python -I research/harness.py --glide 60:1,75:0.7
    research/.venv/bin/python -I research/harness.py --rule gk --json

`make_plan` builds the brief's common set-up with the rule-v1.1.0 defaults: $1,000,000, plan to age
100, 60/40 US/ex-US, 100% stocks, floor 3% of the portfolio, Social Security $1,800/month at 67
counted at 80% (when ss=True), fee 0.10% (override with fee=0.0 for the plan's own no-fee runs),
shock rule off (`graduated` on the nominal basis when switched on), limit on cuts on at 25% with no
cap on rises (spec section 6).

`make_plan_100` is the same with rule 1.0.0's defaults (no limit on cuts). B1 and B5 use it, so
their published figures reproduce unchanged.

`make_brief_plan` is `make_plan_100` with the shock rule the research brief assumed: `cliff` on the
nominal basis, switched on. The claims check and the Part B scripts (B2-B4) use it, so their
published figures reproduce unchanged after the shock and collar defaults changed.
"""

from __future__ import annotations

import argparse
import json
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
import rule as R  # noqa: E402


def make_plan(age: int = 40, plan_to: int = 100, portfolio: float = 1_000_000.0, ss: bool = True,
              ss_monthly: float = 1800.0, ss_age: int = 67, ss_share: float = 0.8,
              floor: float | None = None, **overrides) -> dict:
    """Default plan for an age, with Social Security as a for-life stream. Extra keyword arguments
    override plan keys (nested dicts such as shock= are merged)."""
    horizon = max(plan_to - age, 10)
    n = horizon + 10
    income = R.social_security(age, n, ss_monthly, ss_age, ss_share) if ss else [0.0] * n
    plan = R.default_plan(age=age, horizon=horizon, portfolio=portfolio, income=income,
                          floor=0.03 * portfolio if floor is None else floor)
    return R.clone(plan, **overrides)


RULE_100_COLLAR = {"enabled": False}  # rule 1.0.0: the collar was off and not offered


def make_plan_100(**kw) -> dict:
    """make_plan with rule 1.0.0's defaults: no limit on cuts. A `collar` override is merged on top."""
    collar = {**RULE_100_COLLAR, **(kw.pop("collar", None) or {})}
    return make_plan(collar=collar, **kw)


BRIEF_SHOCK = {"enabled": True, "variant": "cliff", "basis": "nominal"}


def make_brief_plan(**kw) -> dict:
    """make_plan_100 with the research brief's shock rule (cliff, nominal, on). A `shock` override is
    merged on top, so shock={"basis": "real"} gives cliff on the real basis."""
    shock = {**BRIEF_SHOCK, **(kw.pop("shock", None) or {})}
    return make_plan_100(shock=shock, **kw)


def measures(paths: dict[int, list[dict]], plan: dict) -> dict:
    """Part B common measures (research brief), across start years."""
    F = plan["floor"]
    ys = sorted(paths)
    lifetime, first10, worst_cut, end_bal, shocks, recov = [], [], [], [], [], []
    abs_changes = []
    failed_years, touched_years, floor_years = [], [], 0
    lowest = None
    for y in ys:
        rows = paths[y]
        sp = [r["spendActual"] for r in rows]
        lifetime.append(sum(sp) / len(sp))
        first10.append(sum(sp[:10]) / min(10, len(sp)))
        cut = 0.0
        for k in range(1, len(sp)):
            if sp[k - 1] > 0:
                ch = sp[k] / sp[k - 1] - 1.0
                abs_changes.append(abs(ch))
                cut = max(cut, -ch)
        worst_cut.append(cut)
        end_bal.append(rows[-1]["endBalance"])
        shocks.append(sum(1 for r in rows if r["status"] == "shock"))
        recov.append(sum(1 for r in rows if r["status"] == "recovery"))
        if any(r["failed"] for r in rows):
            failed_years.append(y)
        t = sum(1 for s in sp if s <= F + R.MONEY_EPS) if F > 0 else 0
        if t:
            touched_years.append(y)
            floor_years += t
        m = min(sp)
        if lowest is None or m < lowest[0]:
            lowest = (m, y, rows[sp.index(m)]["age"])
    return {
        "windows": len(ys),
        "failed": len(failed_years), "failedStartYears": failed_years,
        "touchedFloor": len(touched_years), "floorYears": floor_years, "touchedStartYears": touched_years,
        "lowestSpend": lowest[0], "lowestSpendStartYear": lowest[1], "lowestSpendAge": lowest[2],
        "lifetimeP10": R.percentile(lifetime, 0.1), "lifetimeMedian": R.percentile(lifetime, 0.5),
        "firstDecadeP10": R.percentile(first10, 0.1), "firstDecadeMedian": R.percentile(first10, 0.5),
        "worstCut": max(worst_cut), "worstCutStartYear": ys[worst_cut.index(max(worst_cut))],
        "cutP90": R.percentile(worst_cut, 0.9),
        "meanAbsChange": sum(abs_changes) / len(abs_changes) if abs_changes else 0.0,
        "shockYearsPerStart": sum(shocks) / len(shocks), "recoveryYearsPerStart": sum(recov) / len(recov),
        "medianEndBalance": R.percentile(end_bal, 0.5),
    }


def run(plan: dict, data: dict, years: list[int] | None = None) -> dict:
    paths = R.run_historical(plan, data, years)
    return {"paths": paths, "summary": R.summarize(paths, plan), "measures": measures(paths, plan)}


def fmt_measures(m: dict) -> str:
    return (f"windows {m['windows']}, failed {m['failed']} {m['failedStartYears']}, "
            f"touched floor {m['touchedFloor']} ({m['floorYears']} floor-years), "
            f"lowest ${m['lowestSpend']:,.0f} ({m['lowestSpendStartYear']}, age {m['lowestSpendAge']}), "
            f"lifetime p10 ${m['lifetimeP10']:,.0f} median ${m['lifetimeMedian']:,.0f}, "
            f"first decade p10 ${m['firstDecadeP10']:,.0f} median ${m['firstDecadeMedian']:,.0f}, "
            f"worst cut {m['worstCut']:.1%} ({m['worstCutStartYear']}), p90 cut {m['cutP90']:.1%}, "
            f"mean |change| {m['meanAbsChange']:.2%}, shock/recovery years per start "
            f"{m['shockYearsPerStart']:.2f}/{m['recoveryYearsPerStart']:.2f}, "
            f"median end balance ${m['medianEndBalance']:,.0f}")


def main(argv: list[str]) -> int:
    ap = argparse.ArgumentParser(description="Run one variant of the combined rule (or a comparison rule).")
    ap.add_argument("--age", type=int, default=40)
    ap.add_argument("--plan-to", type=int, default=100)
    ap.add_argument("--portfolio", type=float, default=1_000_000.0)
    ap.add_argument("--floor", type=float, default=None, help="default 3%% of the portfolio; 0 = floor off")
    ap.add_argument("--no-ss", action="store_true")
    ap.add_argument("--fee", type=float, default=0.001)
    ap.add_argument("--haircut", type=float, default=0.0)
    ap.add_argument("--tilt", type=float, default=1.0)
    ap.add_argument("--override", type=float, default=None, help="return override (rGross)")
    ap.add_argument("--shock", default="off", choices=["cliff", "graduated", "half", "cliff-drawdown", "off"],
                    help="default off (rule 1.0.0); graduated is the variant offered when switched on")
    ap.add_argument("--basis", default="nominal", choices=["nominal", "real"])
    ap.add_argument("--stock-share", type=float, default=1.0)
    ap.add_argument("--glide", default=None, help="age:share points, e.g. 60:1,75:0.7")
    ap.add_argument("--signal", default="us", choices=["us", "blended", "none"])
    ap.add_argument("--collar", default="on", choices=["on", "off"],
                    help="limit on cuts (rule 1.1.0 default on, 25%%); off gives rule 1.0.0")
    ap.add_argument("--max-cut", type=float, default=0.25, help="limit on cuts (decimal), default 0.25")
    ap.add_argument("--guardrails", action="store_true")
    ap.add_argument("--rule", default="combined", choices=["combined", "fixed", "vanguard", "gk", "vpw"])
    ap.add_argument("--json", action="store_true")
    a = ap.parse_args(argv)
    plan = make_plan(age=a.age, plan_to=a.plan_to, portfolio=a.portfolio, ss=not a.no_ss, floor=a.floor,
                     fee=a.fee, haircut=a.haircut, tilt=a.tilt, returnOverride=a.override,
                     shock={"variant": a.shock, "basis": a.basis, "enabled": a.shock != "off"},
                     stockShare=a.stock_share, valuationSignal=a.signal, rule=a.rule,
                     collar={"enabled": a.collar == "on", "maxCut": a.max_cut}, guardrails={"enabled": a.guardrails})
    if a.glide:
        pts = [(int(p.split(":")[0]), float(p.split(":")[1])) for p in a.glide.split(",")]
        plan["stockShare"] = R.glide(plan["age"], plan["horizon"], pts)
    data = R.load_returns()
    res = run(plan, data)
    if a.json:
        print(json.dumps(res["measures"], indent=2))
    else:
        print(fmt_measures(res["measures"]))
    return 0


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
