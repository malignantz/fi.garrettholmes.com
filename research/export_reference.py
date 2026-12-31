"""Export the reference files the TypeScript engine is tested against.

Usage (from the repo root, after build_series.py):
    research/.venv/bin/python -I research/export_reference.py

Writes (all numbers at full double precision; never edit these files by hand):

Every file carries "ruleVersion" (rule.RULE_VERSION; tests/reference.test.ts checks it against
src/engine/VERSION.ts).

tests/reference/paths.json      {"generated", "ruleVersion", "dataFile", "cases": [case]}
    case = {"name", "kind": "historical" | "fixed", "startYear" (historical only),
            "partial" (historical only: true when the window runs past 2020, so rows has fewer than
            `horizon` entries; section 10 allows this for named-year replays),
            "inputs": {... docs/spec/data-format.md inputs ...}, "rows": [row]}
    Combined-rule rows have the section 12 keys: year, age, balance, r, H, pv, target, base, bonus,
    spend, spendActual, withdrawal, income, oneOff, status, realReturn, nominalReturn, endBalance,
    failed, ranOut. Comparison-rule rows (rule fixed / vanguard / gk / vpw) have: year, age, balance,
    scheduled (the rule's own amount), withdrawal (scheduled, limited to the money available),
    income, oneOff, spend (= withdrawal + income), spendActual (= spend), status ("normal"),
    realReturn, nominalReturn, endBalance, failed, ranOut (= failed).
    Inputs every case carries: capeUS / capeEx (today's values, 39.8 / 21.5; used by the fixed path
    and the this-year cases, ignored by historical paths, which use the January US CAPE of each
    simulated year for both); income / oneOff arrays of horizon + 10 entries.

tests/reference/this-year.json  {"generated", "ruleVersion", "cases": [case]}
    case = {"name", "inputs": {... as above, plus optional basePrev, spendPrev, retPrev, retPrev2,
            peak; `horizon` is the years left as entered, H = max(horizon, 10); stockShare is a
            number ...}, "expected": {r, H, pv, target, base, bonus, spend, withdrawal, status},
            "expectedExtra": {T (target after collar and guardrails), bonusShare, ey, rVal}}

tests/reference/summary-default.json   the default plan (fee 0.10%, Social Security on) over all
    81 sixty-year start years, shock rule off (the rule 1.0.0 default):
    {"generated", "ruleVersion", "inputs", "windows", "startYears": [...],
     "byAge": [{"age", "spend": {"p10","p50","p90"}, "balance": {"p10","p50","p90"}}],
     "risk": {"touchedFloor": [{"startYear","years"}], "failed": [{"startYear","years","firstAge"}],
              "largestFall": {"fall","startYear","age","year","from","to"},
              "shockCounts": [{"startYear","shock","recovery"}],
              "lowestSpend": {"spend","startYear","age","year"}},
     "decades": [{"band": "40s", "p10", "p50", "ages"}],
     "perStartYear": [{"startYear","minSpend","maxCut","failedYears","floorYears","shock","recovery",
                       "endBalance","lifetimeRealReturn"}],
     "solvers": {"highestFloor": {"floor","capped","startYearsTested"},
                 "portfolioNeededFor30000": {"portfolio","startYearsTested"}}}
    Percentiles: linear interpolation between order statistics (numpy default). Spending is actual
    spending (spendActual); balance is the start-of-year balance. "Touched the floor" is
    spendActual <= floor + 0.005. largestFall is over k >= 1 of 1 - spendActual[k] / spendActual[k-1].
"""

from __future__ import annotations

import datetime as dt
import json
import math
import sys
from pathlib import Path

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE))
import harness as Hn  # noqa: E402
import rule as R  # noqa: E402

ROOT = HERE.parent
REF = ROOT / "tests" / "reference"
TODAY = dt.date.today().isoformat()
ON = {"enabled": True}  # shock rule switched on; the variant then defaults to graduated (nominal)


def base(**kw) -> dict:
    """The reference default plan: $1,000,000, age 40, horizon 60, floor 30,000, fee 0.001,
    Social Security 17,280 a year from index 27 (age 67) for life, shock rule off (rule 1.0.0)."""
    age = kw.pop("age", 40)
    horizon = kw.pop("horizon", 60)
    ss = kw.pop("ss", True)
    n = horizon + 10
    income = R.social_security(age, n) if ss else [0.0] * n
    plan = R.default_plan(age=age, horizon=horizon, income=income)
    return R.clone(plan, **kw)


def check_finite(obj):
    if isinstance(obj, float):
        assert math.isfinite(obj), obj
    elif isinstance(obj, dict):
        for v in obj.values():
            check_finite(v)
    elif isinstance(obj, list):
        for v in obj:
            check_finite(v)


def hist(name, plan, y0, data):
    rows = R.simulate(plan, R.historical_market(data, y0, plan["horizon"]))
    # Section 10: a named-year replay may run a partial window (data end in 2020), labelled partial.
    return {"name": name, "kind": "historical", "startYear": y0, "partial": len(rows) < plan["horizon"],
            "inputs": plan, "rows": rows}


def fixed(name, plan):
    return {"name": name, "kind": "fixed", "inputs": plan, "rows": R.run_fixed(plan)}


def path_cases(data) -> list[dict]:
    cases = []
    for y in (1881, 1906, 1929, 1937, 1961):
        cases.append(hist(f"default-{y}", base(), y, data))
    for y in (1929, 1966, 1973, 1986):
        cases.append(hist(f"age65-h35-{y}", base(age=65, horizon=35), y, data))
    for y in (1929, 1966):
        cases.append(hist(f"haircut01-{y}", base(haircut=0.01), y, data))
    # Shock rule: off by default; switched on, the default variant is graduated (nominal).
    for y in (1921, 1929, 1966):
        cases.append(hist(f"shock-on-graduated-{y}", base(shock=ON), y, data))
    cases.append(hist("shock-graduated-real-1966", base(shock={**ON, "basis": "real"}), 1966, data))
    for y in (1921, 1929):
        cases.append(hist(f"shock-cliff-{y}", base(shock={**ON, "variant": "cliff"}), y, data))
    for y in (1929, 1966):
        cases.append(hist(f"shock-cliff-real-{y}", base(shock={**ON, "variant": "cliff", "basis": "real"}), y, data))
    for v in ("half", "cliff-drawdown", "off"):
        cases.append(hist(f"shock-{v}-1929", base(shock={**ON, "variant": v}), 1929, data))
    cases.append(hist("floor-off-shock-on-1929", base(floor=0.0, shock=ON), 1929, data))
    cases.append(hist("tilt105-1966", base(tilt=1.05), 1966, data))
    cases.append(hist("floor-off-1929", base(floor=0.0), 1929, data))
    cases.append(hist("override035-1966", base(returnOverride=0.035), 1966, data))
    for y in (1929, 1966):
        cases.append(hist(f"stocks60-{y}", base(stockShare=0.6), y, data))
    cases.append(hist("glide-60to75-1929", base(stockShare=R.glide(40, 60, [(60, 1.0), (75, 0.7)])), 1929, data))
    one = [0.0] * 70
    one[10] = 200_000.0
    one[3] = -60_000.0
    cases.append(hist("oneoffs-1966", base(oneOff=one), 1966, data))
    inc = R.add_arrays(R.social_security(40, 70), R.income_stream(40, 70, 24_000.0, 40, 55))
    cases.append(hist("income-ends-1937", base(income=inc), 1937, data))
    cases.append(hist("collar-1966", base(collar={"enabled": True}), 1966, data))
    for y in (1929, 1966):  # guardrails alone compare with last year's spending (rule 1.0.0)
        cases.append(hist(f"guardrails-{y}", base(guardrails={"enabled": True}), y, data))
    cases.append(hist("collar-guardrails-1929", base(collar={"enabled": True}, guardrails={"enabled": True}), 1929, data))
    cases.append(hist("age92-h10-1973", base(age=92, horizon=10), 1973, data))
    cases.append(hist("age85-h15-1929", base(age=85, horizon=15), 1929, data))
    for y in (1929, 1966):
        cases.append(hist(f"floor60000-fails-{y}", base(floor=60_000.0), y, data))
    cases.append(hist("no-ss-fee0-1906", base(ss=False, fee=0.0), 1906, data))
    # A one-off cost larger than the portfolio with no floor: never fails, reported as ran out (rule 1.0.0).
    big = [0.0] * 70
    big[10] = -1_500_000.0
    cases.append(hist("oneoff-exceeds-portfolio-floor-off-1929", base(floor=0.0, oneOff=big), 1929, data))
    cases.append(hist("oneoff-exceeds-portfolio-floor-on-1929", base(oneOff=big), 1929, data))
    cases.append(fixed("fixed-default", base()))
    cases.append(fixed("fixed-tilt105", base(tilt=1.05)))
    cases.append(fixed("fixed-no-ss", base(ss=False)))
    for rule in ("fixed", "vanguard", "gk", "vpw"):
        for y in (1929, 1966, 1921):
            plan = base(rule=rule, ruleParams=dict(R.COMPARISON_DEFAULTS[rule]))
            cases.append(hist(f"{rule}-{y}", plan, y, data))
    cases.append(hist("gk-cap006-1966", base(rule="gk", ruleParams={**R.COMPARISON_DEFAULTS["gk"], "inflationCap": 0.06}),
                      1966, data))
    cases.append(hist("vpw-stocks60-age65-1966",
                      base(rule="vpw", ruleParams=dict(R.COMPARISON_DEFAULTS["vpw"]), stockShare=0.6, age=65, horizon=35),
                      1966, data))
    cases.append(fixed("fixed-path-gk", base(rule="gk", ruleParams=dict(R.COMPARISON_DEFAULTS["gk"]))))
    return cases


def ty(name, **kw) -> dict:
    """A this-year case. Keyword arguments override the reference default plan; extra keys
    (basePrev, spendPrev, retPrev, retPrev2, peak) are added to the inputs."""
    extra = {k: kw.pop(k) for k in list(kw) if k in ("basePrev", "spendPrev", "retPrev", "retPrev2", "peak")}
    inputs = {**base(**kw), **extra}
    d = R.this_year(inputs)
    expected = {k: d[k] for k in ("r", "H", "pv", "target", "base", "bonus", "spend", "withdrawal", "status")}
    extra_out = {"T": d["T"], "bonusShare": d["bonusShare"], "ey": d["ey"], "rVal": d["rVal"]}
    return {"name": name, "inputs": inputs, "expected": expected, "expectedExtra": extra_out}


def this_year_cases() -> list[dict]:
    c = []
    c.append(ty("acceptance-no-ss-fee0", ss=False, fee=0.0))                 # target 42,249.84
    c.append(ty("acceptance-ss-fee0", fee=0.0))                              # target 47,089.04
    c.append(ty("first-year-default"))
    c.append(ty("first-year-no-ss", ss=False))
    c.append(ty("later-base-grows-4pct", portfolio=1_300_000.0, basePrev=30_000.0, spendPrev=50_000.0,
                retPrev=0.12, retPrev2=0.08, age=41, horizon=59))
    c.append(ty("later-base-capped-two-thirds", portfolio=1_000_000.0, basePrev=30_000.0, retPrev=0.05, age=41, horizon=59))
    c.append(ty("later-base-held-above-two-thirds", portfolio=1_000_000.0, basePrev=35_000.0, retPrev=0.05, age=41, horizon=59))
    c.append(ty("later-base-cut", portfolio=700_000.0, basePrev=40_000.0, retPrev=-0.1, age=45, horizon=55))
    c.append(ty("january-base-below-floor", portfolio=2_500_000.0, floor=75_000.0, basePrev=30_000.0, retPrev=0.05,
                age=41, horizon=59))  # base raised to the floor (spec section 7)
    c.append(ty("later-T-below-floor", portfolio=450_000.0, basePrev=30_000.0, retPrev=-0.15, age=45, horizon=55))
    CLIFF = {**ON, "variant": "cliff"}
    c.append(ty("cliff-nominal-25pct", shock=CLIFF, portfolio=800_000.0, basePrev=31_000.0, retPrev=-0.25, retPrev2=0.1,
                age=45, horizon=55))
    c.append(ty("cliff-exactly-20pct", shock=CLIFF, portfolio=800_000.0, basePrev=31_000.0, retPrev=-0.20, age=45, horizon=55))
    c.append(ty("cliff-recovery", shock=CLIFF, portfolio=800_000.0, basePrev=31_000.0, retPrev=0.06, retPrev2=-0.35,
                age=45, horizon=55))
    c.append(ty("cliff-shock-over-recovery", shock=CLIFF, portfolio=700_000.0, basePrev=31_000.0, retPrev=-0.22,
                retPrev2=-0.40, age=45, horizon=55))
    c.append(ty("shock-off-by-default", portfolio=800_000.0, basePrev=31_000.0, retPrev=-0.25, age=45, horizon=55))
    for pct in (10, 15, 25, 30, 35):
        c.append(ty(f"graduated-{pct}pct", shock=ON, portfolio=800_000.0, basePrev=31_000.0, retPrev=-pct / 100,
                    age=45, horizon=55))
    c.append(ty("graduated-recovery", shock=ON, portfolio=800_000.0, basePrev=31_000.0, retPrev=0.06, retPrev2=-0.35,
                age=45, horizon=55))
    c.append(ty("graduated-small-fall-in-recovery", shock=ON, portfolio=800_000.0, basePrev=31_000.0, retPrev=-0.12,
                retPrev2=-0.40, age=45, horizon=55))
    c.append(ty("graduated-shock-over-recovery", shock=ON, portfolio=700_000.0, basePrev=31_000.0, retPrev=-0.25,
                retPrev2=-0.40, age=45, horizon=55))
    c.append(ty("floor-off-no-shock", shock=ON, portfolio=800_000.0, floor=0.0, basePrev=0.0, retPrev=-0.30,
                age=45, horizon=55))
    c.append(ty("override-035", returnOverride=0.035))
    c.append(ty("override-with-bonds", returnOverride=0.035, stockShare=0.6))
    c.append(ty("bonds-60-40", stockShare=0.6))
    c.append(ty("bonds-rbond-025-fee-005", stockShare=0.8, rBond=0.025, fee=0.005))
    one = [0.0] * 70
    one[0] = -20_000.0
    one[5] = 150_000.0
    c.append(ty("one-offs", oneOff=one))
    one2 = [0.0] * 70
    one2[0] = 120_000.0
    c.append(ty("one-off-surplus-this-year", oneOff=one2, portfolio=50_000.0))
    one3 = [0.0] * 70
    one3[0] = -1_200_000.0
    c.append(ty("one-off-cost-exceeds-portfolio-floor-off", oneOff=one3, floor=0.0))
    c.append(ty("two-person-horizon-52", age=45, horizon=52))
    c.append(ty("horizon-below-minimum", age=94, horizon=6))
    c.append(ty("age65-ss-now-soon", age=65, horizon=35))
    c.append(ty("collar-raise-capped", collar={"enabled": True}, basePrev=30_000.0, spendPrev=40_000.0, retPrev=0.2,
                portfolio=1_200_000.0, age=41, horizon=59))
    c.append(ty("collar-cut-capped", collar={"enabled": True}, basePrev=30_000.0, spendPrev=52_000.0, retPrev=-0.1,
                portfolio=900_000.0, age=41, horizon=59))
    for name, sp in (("cut", 60_000.0), ("hold", 45_000.0), ("raise", 30_000.0)):  # collar off: c = spendPrev
        c.append(ty(f"guardrails-only-{name}", guardrails={"enabled": True}, basePrev=30_000.0, spendPrev=sp,
                    retPrev=-0.1, portfolio=900_000.0, age=41, horizon=59))
    c.append(ty("collar-guardrails-cut", collar={"enabled": True}, guardrails={"enabled": True}, basePrev=30_000.0,
                spendPrev=60_000.0, retPrev=-0.1, portfolio=900_000.0, age=41, horizon=59))
    c.append(ty("collar-guardrails-raise", collar={"enabled": True}, guardrails={"enabled": True}, basePrev=30_000.0,
                spendPrev=35_000.0, retPrev=0.3, portfolio=1_600_000.0, age=41, horizon=59))
    c.append(ty("tilt-110", tilt=1.10))
    c.append(ty("graduated-20pct", shock=ON, portfolio=800_000.0, basePrev=31_000.0,
                retPrev=-0.20, age=45, horizon=55))
    c.append(ty("half-25pct", shock={**ON, "variant": "half"}, portfolio=800_000.0, basePrev=31_000.0, retPrev=-0.25,
                age=45, horizon=55))
    c.append(ty("cliff-drawdown-in", shock={**ON, "variant": "cliff-drawdown"}, portfolio=750_000.0, basePrev=31_000.0,
                retPrev=-0.25, peak=1_000_000.0, age=45, horizon=55))
    c.append(ty("cliff-drawdown-out", shock={**ON, "variant": "cliff-drawdown"}, portfolio=850_000.0, basePrev=31_000.0,
                retPrev=-0.25, peak=1_000_000.0, age=45, horizon=55))
    return c


def summary_default(data) -> dict:
    plan = base()
    paths = R.run_historical(plan, data)
    s = R.summarize(paths, plan)
    per = []
    for y, rows in paths.items():
        sp = [r["spendActual"] for r in rows]
        cuts = [1 - sp[k] / sp[k - 1] for k in range(1, len(sp)) if sp[k - 1] > 0]
        per.append({
            "startYear": y, "minSpend": min(sp), "maxCut": max(cuts),
            "failedYears": sum(1 for r in rows if r["failed"]),
            "floorYears": sum(1 for x in sp if x <= plan["floor"] + R.MONEY_EPS),
            "shock": sum(1 for r in rows if r["status"] == "shock"),
            "recovery": sum(1 for r in rows if r["status"] == "recovery"),
            "endBalance": rows[-1]["endBalance"],
            "lifetimeRealReturn": math.exp(sum(math.log1p(r["realReturn"]) for r in rows) / len(rows)) - 1,
        })
    return {"generated": TODAY, "ruleVersion": R.RULE_VERSION, "inputs": plan, **s, "perStartYear": per,
            "solvers": {"highestFloor": R.highest_floor(plan, data),
                        "portfolioNeededFor30000": R.portfolio_needed(plan, data, 30_000.0)}}


def write(name: str, obj: dict) -> None:
    check_finite(obj)
    path = REF / name
    path.write_text(json.dumps(obj, indent=1) + "\n")
    print(f"wrote {path.relative_to(ROOT)} ({path.stat().st_size:,} bytes)")


def main() -> int:
    data = R.load_returns()
    REF.mkdir(parents=True, exist_ok=True)
    cases = path_cases(data)
    write("paths.json", {"generated": TODAY, "ruleVersion": R.RULE_VERSION, "dataFile": "src/data/returns.json",
                         "cases": cases})
    write("this-year.json", {"generated": TODAY, "ruleVersion": R.RULE_VERSION, "cases": this_year_cases()})
    write("summary-default.json", summary_default(data))
    print(f"{len(cases)} path cases")
    return 0


if __name__ == "__main__":
    sys.exit(main())
