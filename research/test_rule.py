"""Unit tests for research/rule.py.

Run: research/.venv/bin/python -I -m pytest -q research/test_rule.py
"""

from __future__ import annotations

import math
import sys
from pathlib import Path

import numpy as np
import pytest

sys.path.insert(0, str(Path(__file__).resolve().parent))
import harness as Hn  # noqa: E402
import rule as R  # noqa: E402

DATA = R.load_returns()
CENT = 0.01


def ty(**kw) -> dict:
    """A this-year input dict: the default plan plus overrides."""
    p = R.default_plan(**{k: v for k, v in kw.items() if k in R.default_plan()})
    for k, v in kw.items():
        if k not in p:
            p[k] = v
    return p


# --- section 3, 6: the formula ------------------------------------------------------------------

def test_factor_known_values():
    assert round(R.annuity_factor(0.04, 60), 4) == 0.0425  # 4.25% of wealth, 60 years
    assert round(R.annuity_factor(0.04, 30), 4) == 0.0556  # 5.56%, 30 years


def test_factor_zero_rate_limit():
    assert R.annuity_factor(0.0, 25) == 1 / 25
    assert R.annuity_factor(5e-10, 25) == 1 / 25
    # continuity: a tiny positive r is close to 1/H
    assert abs(R.annuity_factor(1e-6, 25) - 1 / 25) < 1e-6


def test_factor_pays_out_exactly():
    # A start-of-year annuity of factor*W for H years at rate r leaves exactly zero.
    r, H, W = 0.037, 23, 1000.0
    pay = W * R.annuity_factor(r, H)
    bal = W
    for _ in range(H):
        bal = (bal - pay) * (1 + r)
    assert abs(bal) < 1e-9


def test_brief_numeric_check():
    a = R.assumed_return(39.8, 21.5, 0.6, 1.0, 0.02, 0.0)
    assert round(a["ey"], 5) == 0.03368
    assert round(a["rVal"], 5) == 0.03434
    assert round(a["r"], 5) == 0.03967
    r = a["r"]
    assert abs(1_000_000 * R.annuity_factor(r, 60) - 42_249.84) < CENT
    ss = R.social_security(40, 70)  # 1800 * 12 * 0.8 from age 67, for life
    assert ss[26] == 0 and ss[27] == 17_280 and ss[69] == 17_280
    pv = R.present_value(r, 60, ss, [0.0] * 70, 0)
    assert abs(pv - 114_537.72) < CENT
    assert abs((1_000_000 + pv) * R.annuity_factor(r, 60) - 47_089.04) < CENT
    # The plan's $42,273 / $47,109 correspond to r = 3.97004%.
    r2 = 0.0397004
    assert round(1_000_000 * R.annuity_factor(r2, 60)) == 42_273
    assert round((1_000_000 + R.present_value(r2, 60, ss, [0.0] * 70, 0)) * R.annuity_factor(r2, 60)) == 47_109


def test_this_year_default_matches_formula():
    d = R.this_year(ty(fee=0.0, income=R.social_security(40, 70)))
    assert abs(d["target"] - 47_089.04) < CENT
    assert d["base"] == 30_000 and abs(d["bonus"] - 17_089.04) < CENT and d["status"] == "normal"


def test_assumed_return_clamps_fee_bonds_override():
    lo = R.assumed_return(100.0, 100.0, 0.6, 1.0, 0.02, 0.0)  # ey = 1%: rVal clamps at 3%
    assert lo["rVal"] == 0.03 and abs(lo["r"] - 0.0375) < 1e-15
    hi = R.assumed_return(5.0, 5.0, 0.6, 1.0, 0.02, 0.0)  # ey = 20%: rVal clamps at 7%
    assert hi["rVal"] == 0.07 and abs(hi["r"] - 0.0575) < 1e-15
    mix = R.assumed_return(39.8, 21.5, 0.6, 0.6, 0.02, 0.001)
    assert abs(mix["r"] - (0.6 * 0.039670007011803204 + 0.4 * 0.02 - 0.001)) < 1e-15
    ov = R.assumed_return(39.8, 21.5, 0.6, 0.6, 0.02, 0.001, override=0.035)
    assert abs(ov["r"] - 0.034) < 1e-15
    none = R.assumed_return(39.8, 21.5, 0.6, 1.0, 0.02, 0.0, signal="none")
    assert none["r"] == 0.045


def test_present_value_conventions():
    inc = [100.0, 100.0, 100.0]
    one = [0.0, -50.0, 0.0, 999.0]
    pv = R.present_value(0.1, 3, inc, one, 0)
    assert abs(pv - (100 + 50 / 1.1 + 100 / 1.21)) < 1e-12  # j = 0 undiscounted, index 3 outside H
    assert R.present_value(0.0, 3, inc, one, 0) == 250.0
    assert abs(R.present_value(0.1, 2, inc, one, 1) - (50 + 100 / 1.1)) < 1e-12  # start at k = 1


def test_years_left_minimum():
    assert R.years_left(60, 0) == 60 and R.years_left(60, 50) == 10 and R.years_left(60, 59) == 10
    assert R.years_left(5, 0) == 10


def test_income_stream_ages():
    s = R.income_stream(40, 70, 24_000, 40, 55)  # ages 40..54
    assert s[:15] == [24_000] * 15 and s[15] == 0
    assert sum(R.income_stream(60, 10, 1, 62, None, 0.5)) == 4.0


# --- section 7: base and bonus ------------------------------------------------------------------

def test_base_first_year_is_floor():
    assert R.base_and_bonus(47_000, 30_000, None) == (30_000, 17_000)
    assert R.base_and_bonus(25_000, 30_000, None) == (30_000, 0.0)  # T < F: spend the floor


def test_base_stays_level_by_default():
    assert R.base_and_bonus(60_000, 30_000, 30_000) == (30_000, 30_000)  # rule 1.2.0


def test_base_can_grow_capped_at_two_thirds():
    b, _ = R.base_and_bonus(60_000, 30_000, 30_000, 0.04)
    assert abs(b - 31_200) < 1e-9  # 2/3 * 60,000 = 40,000 does not bind
    b, _ = R.base_and_bonus(46_000, 30_000, 30_000, 0.04)
    assert abs(b - 30_666.666666666668) < 1e-6  # 2/3 * 46,000 binds
    b, _ = R.base_and_bonus(40_000, 30_000, 30_000, 0.04)
    assert b == 30_000  # 2/3 * T below basePrev: base holds


def test_base_cut_and_floor():
    assert R.base_and_bonus(33_000, 30_000, 35_000) == (33_000, 0.0)
    assert R.base_and_bonus(20_000, 30_000, 35_000) == (30_000, 0.0)


def test_base_carried_below_this_years_floor_is_raised_to_it():
    # January mode: $2.5m, floor $75,000 (3%), last year's base $30,000 (today's dollars). The base
    # is raised to the floor instead of growing to $31,200, so the year does not fail.
    T_ok = 106_000.0
    assert R.base_and_bonus(T_ok, 75_000.0, 30_000.0) == (75_000.0, 31_000.0)
    assert R.base_and_bonus(60_000.0, 75_000.0, 30_000.0) == (75_000.0, 0.0)  # T below the floor: spend F
    plan = Hn.make_plan(portfolio=2_500_000.0, fee=0.001, basePrev=30_000.0 * 1.068, retPrev=0.05,
                        age=41, plan_to=100)
    assert plan["floor"] == 75_000.0
    d = R.this_year({**plan, "horizon": 59})
    assert d["base"] == 75_000.0 and d["spend"] >= 75_000.0
    # Whole historical run from this January: before the fix every start year failed in year 0. Now
    # only 1906 fails (at 94: Social Security is small beside a $75,000 floor), as without January values.
    jan = R.clone(plan, horizon=59, january={"basePrev": 30_000.0 * 1.068, "retPrev": 0.05})
    paths = R.run_historical(jan, DATA)
    assert not any(rows[0]["failed"] for rows in paths.values())
    assert [y for y, rows in paths.items() if any(r["failed"] for r in rows)] == [1906]
    first = R.run_historical(R.clone(plan, horizon=59), DATA)
    assert [y for y, rows in first.items() if any(r["failed"] for r in rows)] == [1906]


def test_floor_off_is_plain_amortisation():
    b, bonus = R.base_and_bonus(41_000, 0.0, None)
    assert b == 0 and bonus == 41_000
    b, bonus = R.base_and_bonus(39_000, 0.0, 0.0)
    assert b == 0 and bonus == 39_000


# --- section 8: shock -------------------------------------------------------------------------

SHOCK = {"enabled": True, "bunker": 0.2, "deep": 0.3, "recoveryShare": 0.5, "basis": "nominal", "variant": "cliff"}


def test_shock_cliff():
    f = lambda a, b: R.shock_status(SHOCK, 30_000, a, b)  # noqa: E731
    assert f(None, None) == ("normal", 1.0)
    assert f(-0.19999, None) == ("normal", 1.0)
    assert f(-0.20, None) == ("shock", 0.0)
    assert f(-0.35, None) == ("shock", 0.0)
    assert f(0.05, -0.30) == ("recovery", 0.5)
    assert f(0.05, -0.29) == ("normal", 1.0)
    assert f(-0.25, -0.40) == ("shock", 0.0)  # a new shock takes precedence
    assert R.shock_status(SHOCK, 0.0, -0.5, None) == ("normal", 1.0)  # floor off: shock off
    assert R.shock_status({**SHOCK, "enabled": False}, 30_000, -0.5, None) == ("normal", 1.0)


def test_shock_variants():
    g = {**SHOCK, "variant": "graduated"}
    assert R.shock_status(g, 1, -0.10, None) == ("normal", 1.0)
    assert R.shock_status(g, 1, -0.20, None)[1] == pytest.approx(0.5)
    assert R.shock_status(g, 1, -0.25, None)[1] == pytest.approx(0.25)
    assert R.shock_status(g, 1, -0.30, None) == ("shock", 0.0)
    assert R.shock_status(g, 1, -0.12, -0.4)[0] == "recovery"  # 0.9 > 0.5: the recovery share binds
    h = {**SHOCK, "variant": "half"}
    assert R.shock_status(h, 1, -0.2, None) == ("shock", 0.5)
    assert R.shock_status(h, 1, -0.3, None) == ("shock", 0.0)
    assert R.shock_status(h, 1, 0.1, -0.3) == ("recovery", 0.5)
    d = {**SHOCK, "variant": "cliff-drawdown"}
    assert R.shock_status(d, 1, -0.25, None, in_drawdown=False) == ("normal", 1.0)
    assert R.shock_status(d, 1, -0.25, None, in_drawdown=True) == ("shock", 0.0)
    assert R.shock_status({**SHOCK, "variant": "off"}, 1, -0.5, -0.5) == ("normal", 1.0)


def test_shock_defaults_rule_1_1_0():
    # Off by default; switched on, the variant is graduated on the nominal basis (spec section 8).
    sh = R.default_plan()["shock"]
    assert sh["enabled"] is False and sh["variant"] == "graduated" and sh["basis"] == "nominal"
    assert R.shock_status(sh, 30_000, -0.5, -0.5) == ("normal", 1.0)
    on = {**sh, "enabled": True}
    assert R.shock_status(on, 30_000, -0.15, None) == ("shock", pytest.approx(0.75))
    assert R.shock_status(on, 30_000, -0.35, None) == ("shock", 0.0)
    assert R.shock_status(on, 30_000, 0.10, -0.35) == ("recovery", 0.5)
    assert R.shock_status({k: v for k, v in on.items() if k != "variant"}, 30_000, -0.25, None)[1] == pytest.approx(0.25)
    assert R.RULE_VERSION == "1.3.0"


# --- section 6: collar and guardrails ---------------------------------------------------------

def test_collar():
    # The two-sided collar (sandbox constants 3% / 5%).
    c = {"enabled": True, "maxRaise": 0.05, "maxCut": 0.03}
    assert R.apply_collar(50_000, None, c) == 50_000
    assert R.apply_collar(50_000, 40_000, c) == pytest.approx(42_000)
    assert R.apply_collar(30_000, 40_000, c) == pytest.approx(38_800)
    assert R.apply_collar(40_500, 40_000, c) == 40_500


def test_limit_on_cuts_rule_1_1_0():
    """Section 6, rule 1.1.0: on by default, 25% limit on cuts, no cap on rises; the limit never
    holds spending above the money available this year, A."""
    c = R.default_plan()["collar"]
    assert c == {"enabled": True, "maxCut": 0.25, "maxRaise": None}
    assert R.apply_collar(30_000, None, c) == 30_000                     # first year: the plain target
    assert R.apply_collar(30_000, 48_000, c) == pytest.approx(36_000)    # held at 75% of last year
    assert R.apply_collar(37_000, 48_000, c) == 37_000                   # a cut of less than 25%: not touched
    assert R.apply_collar(500_000, 48_000, c) == 500_000                 # rises are never capped
    assert R.apply_collar(30_000, 48_000, c, available=33_000) == 33_000  # stopped at what there is
    assert R.apply_collar(30_000, 48_000, c, available=20_000) == 30_000  # never below the target
    assert R.apply_collar(30_000, 48_000, {**c, "limitToAvailable": False}, available=20_000) == pytest.approx(36_000)
    assert R.apply_collar(30_000, 48_000, {**c, "enabled": False}) == 30_000
    assert R.apply_collar(30_000, 48_000, {**c, "maxCut": None}) == 30_000  # no limit on either side
    up = {"enabled": True, "maxCut": None, "maxRaise": 0.05}
    assert R.apply_collar(60_000, 48_000, up) == pytest.approx(50_400) and R.apply_collar(1_000, 48_000, up) == 1_000
    # Through decide(): spending = max(target, floor, 75% of last year), the floor still wins upward.
    plan = R.default_plan(portfolio=600_000.0, age=45, horizon=55, basePrev=31_000.0, spendPrev=52_000.0)
    d = R.this_year(plan)
    assert d["target"] < 39_000 and d["T"] == pytest.approx(39_000) and d["spend"] == pytest.approx(39_000)
    low = R.this_year(R.clone(plan, spendPrev=36_000.0))  # 75% of 36,000 = 27,000 < floor 30,000
    assert low["target"] < 27_000 and low["spend"] == 30_000
    off = R.this_year(R.clone(plan, collar={"enabled": False}))
    assert off["spend"] == pytest.approx(max(off["target"], 30_000))
    # With the shock rule on, the limit acts on the total before the shock rule withholds the bonus:
    # the shock rule's cut is not stopped by the limit (spec section 8).
    sh = R.this_year(R.clone(plan, shock={"enabled": True}, retPrev=-0.35))
    assert sh["T"] == pytest.approx(39_000) and sh["status"] == "shock" and sh["spend"] == pytest.approx(sh["base"])
    assert sh["spend"] < 0.75 * 52_000


def _path(rets):
    return [{"year": 2000 + i, "rUS": r, "rEx": r, "rBond": 0.0, "inflation": 0.0, "capeUS": 20.0,
             "capeEx": 20.0} for i, r in enumerate(rets)]


def _check_collar_path(plan, rets, d, u):
    """Every year of a simulated path against section 6 to 9 written out by hand."""
    rows = R.simulate(plan, _path(rets))
    F = plan["floor"]
    assert rows[0]["spend"] == pytest.approx(max(rows[0]["target"], F))  # first year: no collar
    seen = set()
    basePrev = rows[0]["base"]
    for k in range(1, len(rows)):
        t, sp = rows[k]["target"], rows[k - 1]["spend"]
        A = max(rows[k]["balance"] + rows[k]["income"] + rows[k]["oneOff"], 0.0)
        lo = min(sp * (1 - d), A) if d is not None else -math.inf
        col = max(t, lo)
        if u is not None:
            col = min(col, sp * (1 + u))
        assert rows[k]["spend"] == pytest.approx(max(col, F), abs=1e-9)
        assert rows[k]["base"] == pytest.approx(R.base_and_bonus(col, F, basePrev)[0], abs=1e-9)
        basePrev = rows[k]["base"]
        if d is not None and t < col and col == pytest.approx(sp * (1 - d)):
            seen.add("down")
        if d is not None and t < col and A < sp * (1 - d):
            seen.add("money")
        if u is not None and col == pytest.approx(sp * (1 + u)) and t > col:
            seen.add("up")
        if col < F:
            seen.add("floor")
        if rows[k]["ranOut"]:
            seen.add("ranOut")
    return rows, seen


def test_collar_in_simulation_floor_first_year_and_ran_out():
    """Spec sections 6, 7 and 9 with the collar on (shock off): the collar acts on the target, the
    base and bonus are worked out from the collared value, so planned spending is
    max(collar(target), F); the first year is the plain target; spendPrev is last year's planned
    spending; the limit on cuts stops at the money available (rule 1.1.0), so once the portfolio is
    empty only the floor can make planned spending exceed what is there."""
    c = {"enabled": True, "maxRaise": 0.05, "maxCut": 0.03}

    # A crash with the down limit holding spending above a falling target until the money runs out.
    plan = R.default_plan(horizon=15, age=70, portfolio=600_000.0, floor=30_000.0, fee=0.0, collar=c)
    rows, seen = _check_collar_path(plan, [-0.5, -0.3, 0.0, 0.6, 0.6, 0.6, 0.0, -0.6, -0.6, -0.6, 0, 0, 0, 0, 0], 0.03, 0.05)
    assert {"down", "money", "ranOut"} <= seen
    assert rows[1]["spend"] == pytest.approx(0.97 * rows[0]["spend"])  # target 25,422; spending 51,475
    k = next(i for i, r in enumerate(rows) if r["failed"])
    assert rows[k]["balance"] == 0 and rows[k]["spendActual"] == 0
    assert rows[k]["spend"] == 30_000 and rows[k + 1]["spend"] == 30_000  # the floor, not 97% of last year
    j = max(i for i in range(k) if rows[i]["balance"] > 0)                # the year the money ran down
    assert rows[j]["spend"] == pytest.approx(rows[j]["balance"]) and not rows[j]["ranOut"]
    # Target below the floor: the floor holds spending at F (the collar would allow 0.97 F); then a
    # large gain is capped at 5% above last year's spending, which was the floor.
    plan = R.default_plan(horizon=15, age=70, portfolio=300_000.0, floor=30_000.0, fee=0.0, collar=c)
    rows, seen = _check_collar_path(plan, [-0.2, 1.5, 0.0, 0.0, 0.0], 0.03, 0.05)
    assert {"floor", "up"} <= seen
    assert rows[1]["spend"] == 30_000 and rows[1]["target"] < 30_000
    assert rows[2]["spend"] == pytest.approx(31_500) and rows[2]["target"] > 31_500


def test_limit_on_cuts_in_simulation():
    """Rule 1.1.0 defaults (25% down, no cap up) on hand-made paths: binding, meeting the floor,
    running down to the money available, and never capping a rise."""
    plan = R.default_plan(horizon=15, age=70, portfolio=800_000.0, floor=30_000.0, fee=0.0)
    rows, seen = _check_collar_path(plan, [-0.6, 0.0, 3.0, -0.7, -0.7, -0.7, -0.7, 0, 0, 0, 0, 0], 0.25, None)
    assert {"down", "floor", "ranOut"} <= seen
    assert rows[1]["spend"] == pytest.approx(0.75 * rows[0]["spend"]) and rows[1]["target"] < rows[1]["spend"]
    assert rows[3]["spend"] == pytest.approx(rows[3]["target"]) and rows[3]["spend"] > 1.25 * rows[2]["spend"]
    # Floor off: the limit runs the portfolio down to nothing and stops there; no year runs out.
    plan = R.default_plan(horizon=15, age=70, portfolio=500_000.0, floor=0.0, fee=0.0)
    rows, seen = _check_collar_path(plan, [-0.9, -0.9, -0.9, 0, 0, 0], 0.25, None)
    assert "money" in seen and "ranOut" not in seen
    assert all(r["spendActual"] == pytest.approx(r["spend"]) for r in rows)


def test_guardrails():
    g = {"enabled": True, "upper": 1.25, "lower": 0.8, "cut": 0.1, "raise": 0.15}
    # c = 38,800 (collar held spending up) vs target 30,000: above 1.25x, cut 10% but not below target
    assert R.apply_guardrails(30_000, 38_800, 40_000, g) == pytest.approx(36_000)
    assert R.apply_guardrails(34_000, 38_800, 40_000, g) == 38_800  # 38,800 < 1.25 * 34,000: no cut
    # c = 42,000 vs target 60,000: below 0.8x, raise to min(0.8 target, 1.15 spendPrev)
    assert R.apply_guardrails(60_000, 42_000, 40_000, g) == pytest.approx(46_000)
    assert R.apply_guardrails(55_000, 42_000, 40_000, g) == pytest.approx(44_000)


def test_guardrails_with_collar_off_compare_last_years_spending():
    # Rule 1.0.0 (spec section 6, question 1): with the collar off the guardrails test c = spendPrev.
    g = {"enabled": True, "upper": 1.25, "lower": 0.8, "cut": 0.1, "raise": 0.15}
    off = {"enabled": False, "maxRaise": 0.05, "maxCut": 0.03}
    on = {"enabled": True, "maxRaise": 0.05, "maxCut": 0.03}
    assert R.guardrail_input(30_000, 30_000, 40_000, off) == 40_000
    assert R.guardrail_input(30_000, 38_800, 40_000, on) == 38_800
    assert R.guardrail_input(30_000, 30_000, None, off) == 30_000  # first year: target
    # 40,000 > 1.25 * 30,000: cut 10% from last year's spending, not below target
    assert R.apply_guardrails(30_000, R.guardrail_input(30_000, 30_000, 40_000, off), 40_000, g) == pytest.approx(36_000)
    # inside the band spending holds at last year's level
    assert R.apply_guardrails(36_000, R.guardrail_input(36_000, 36_000, 40_000, off), 40_000, g) == 40_000
    # 40,000 < 0.8 * 55,000: raise to min(0.8 target, 1.15 spendPrev)
    assert R.apply_guardrails(55_000, R.guardrail_input(55_000, 55_000, 40_000, off), 40_000, g) == pytest.approx(44_000)
    # Through decide(): guardrails alone now change spending.
    plan = R.default_plan(portfolio=900_000.0, age=41, horizon=59, basePrev=30_000.0, spendPrev=60_000.0,
                          collar={"enabled": False})
    plain = R.this_year(plan)
    guarded = R.this_year(R.clone(plan, guardrails={"enabled": True}))
    assert guarded["T"] == pytest.approx(max(plain["target"], 54_000))
    assert guarded["T"] != plain["T"]


# --- section 9: one simulated year by hand ----------------------------------------------------

def test_single_year_by_hand():
    plan = R.default_plan(horizon=10, age=90, portfolio=100_000.0, floor=8_000.0, fee=0.001, haircut=0.005,
                          income=[2_000.0] * 20, oneOff=[-1_000.0] + [0.0] * 19)
    m = [{"year": 1999, "rUS": 0.10, "rEx": -0.05, "rBond": 0.03, "inflation": 0.02, "capeUS": 25.0, "capeEx": 25.0}]
    row = R.simulate(plan, m)[0]
    ey = 1 / 25
    r = (0.045 + (0.0175 + 0.5 * ey)) / 2 - 0.001
    pv = sum((2_000 + (-1_000 if j == 0 else 0)) / (1 + r) ** j for j in range(10))
    target = (100_000 + pv) * r / ((1 - (1 + r) ** -10) * (1 + r))
    assert row["r"] == pytest.approx(r, abs=1e-15)
    assert row["pv"] == pytest.approx(pv, abs=1e-9)
    assert row["target"] == pytest.approx(target, abs=1e-9)
    assert row["base"] == 8_000 and row["spend"] == pytest.approx(target)
    need = target - 2_000 + 1_000
    assert row["withdrawal"] == pytest.approx(need)
    real = 0.6 * 0.10 + 0.4 * -0.05 - 0.001 - 0.005
    assert row["realReturn"] == pytest.approx(real, abs=1e-15)
    assert row["nominalReturn"] == pytest.approx((1 + real) * 1.02 - 1, abs=1e-15)
    assert row["endBalance"] == pytest.approx((100_000 - need) * (1 + real))


def test_failure_and_surplus():
    # Portfolio too small for the floor: shortfall, failed, balance 0 afterwards.
    plan = R.default_plan(horizon=10, age=90, portfolio=5_000.0, floor=8_000.0, fee=0.0,
                          income=[1_000.0] * 20, shock={"enabled": False})
    m = [{"year": 2000 + i, "rUS": 0.0, "rEx": 0.0, "rBond": 0.0, "inflation": 0.0, "capeUS": 20.0,
          "capeEx": 20.0} for i in range(3)]
    rows = R.simulate(plan, m)
    assert rows[0]["spend"] == 8_000 and rows[0]["withdrawal"] == 5_000
    assert rows[0]["spendActual"] == 6_000 and rows[0]["failed"]
    assert rows[1]["balance"] == 0 and rows[1]["spendActual"] == 1_000 and rows[1]["failed"]
    # A one-off arriving this year exceeds spending net of income: the surplus goes to the portfolio.
    plan2 = R.default_plan(horizon=10, age=90, portfolio=0.0, floor=0.0, fee=0.0, income=[50_000.0] * 20,
                           oneOff=[100_000.0] + [0.0] * 19, shock={"enabled": False})
    row = R.simulate(plan2, m)[0]
    assert row["withdrawal"] < 0 and row["endBalance"] == pytest.approx(-row["withdrawal"])


def test_one_off_cost_larger_than_portfolio_with_no_floor():
    # Rule 1.0.0 (spec section 9, question 16): the unpaid part of a cost is not spending, so a plan
    # with no floor never fails; the year is reported as ran out of money.
    m = [{"year": 2000 + i, "rUS": 0.0, "rEx": 0.0, "rBond": 0.0, "inflation": 0.0, "capeUS": 20.0,
          "capeEx": 20.0} for i in range(3)]
    one = [-200_000.0] + [0.0] * 19
    plan = R.default_plan(horizon=10, age=90, portfolio=50_000.0, floor=0.0, fee=0.0, income=[30_000.0] * 20,
                          oneOff=one)
    rows = R.simulate(plan, m)
    r0 = rows[0]
    assert r0["spend"] == 0.0  # the cost takes more than there is; later income is not spent early (1.3.0)
    assert r0["withdrawal"] == 50_000 and r0["spendActual"] == 0.0  # before 1.0.0: about -132,000
    assert not r0["failed"] and r0["ranOut"]
    assert not any(r["failed"] for r in rows) and all(r["spendActual"] >= 0 for r in rows)
    assert rows[1]["balance"] == 0 and rows[1]["spendActual"] == pytest.approx(30_000)
    # With planned spending of 0 (wealth below zero) the unpaid cost is still reported.
    plan0 = R.clone(plan, income=[0.0] * 20)
    r = R.simulate(plan0, m)[0]
    assert r["spend"] == 0 and r["spendActual"] == 0 and not r["failed"] and r["ranOut"]
    # With a floor the same year fails.
    rf = R.simulate(R.clone(plan, floor=8_000.0), m)[0]
    assert rf["failed"] and rf["ranOut"] and rf["spendActual"] == 0.0
    # An ordinary year neither fails nor runs out.
    ok = R.simulate(R.clone(plan, oneOff=[0.0] * 20, portfolio=500_000.0), m)[0]
    assert not ok["ranOut"] and not ok["failed"]


def test_money_that_has_not_arrived_is_not_spent():
    # Rule 1.3.0, spec section 6: 50,000 a year from year 5, 10,000 in the portfolio, r = 2%.
    income = [0.0] * 5 + [50_000.0] * 40
    lim = R.arrival_limit(10_000.0, 0.02, 0.025, 30, income, [0.0] * 45, None, 0, 1.0, 40_000.0)
    assert lim["years"] == 5 and lim["wealth"] == 10_000
    assert lim["wealth"] * lim["factor"] == pytest.approx(10_000 * R.annuity_factor(0.02, 5), abs=1e-9)
    # Level income from the first year, and a portfolio that carries the plan, are not limited.
    assert R.arrival_limit(0.0, 0.02, 0.025, 30, [50_000.0] * 45, [0.0] * 45, None, 0, 1.0, 50_000.0) is None
    full = (2_000_000.0 + R.present_value(0.02, 30, income, [0.0] * 45, 0)) * R.annuity_factor(0.02, 30)
    assert R.arrival_limit(2_000_000.0, 0.02, 0.025, 30, income, [0.0] * 45, None, 0, 1.0, full) is None
    # A fixed-dollar income is discounted at r and g together and divided by the price level.
    nom = [0.0, 0.0, 10_000.0] + [0.0] * 10
    lim = R.arrival_limit(0.0, 0.02, 0.03, 10, [0.0] * 6 + [90_000.0], [0.0] * 13, nom, 0, 2.0, 50_000.0)
    assert lim["years"] == 1 and lim["wealth"] == 0.0
    # On every path, with no floor and no one-off costs, the plan never runs out of money.
    data = R.load_returns()
    for p in (100_000.0, 300_000.0):
        plan = R.default_plan(portfolio=p, floor=0.0)
        for rows in R.run_historical(plan, data, [1906, 1929, 1961]).values():
            assert not any(r["ranOut"] for r in rows)


def test_shock_uses_previous_year_return_and_basis():
    plan = R.default_plan(horizon=20, age=60, fee=0.0, shock={"enabled": True, "variant": "cliff"})
    m = [{"year": 2000 + i, "rUS": r, "rEx": r, "rBond": 0.0, "inflation": 0.10, "capeUS": 20.0, "capeEx": 20.0}
         for i, r in enumerate([-0.25, 0.05, 0.05])]
    # real -25%, nominal (0.75 * 1.10) - 1 = -17.5%: shock on real basis only
    nom = R.simulate(plan, m)
    real = R.simulate(R.clone(plan, shock={"basis": "real"}), m)
    assert [r["status"] for r in nom] == ["normal", "normal", "normal"]
    assert [r["status"] for r in real] == ["normal", "shock", "normal"]


# --- section 10: fixed-return path --------------------------------------------------------------

@pytest.mark.parametrize("ss", [False, True])
def test_fixed_path_level_at_tilt_one(ss):
    plan = Hn.make_plan(ss=ss, fee=0.001)
    rows = R.run_fixed(plan)
    H0 = plan["horizon"]
    level = rows[0]["spend"]
    for r in rows[: H0 - 9]:  # k = 0 .. H0-10: H = H0 - k, the annuity is exact
        assert abs(r["spend"] - level) < CENT
        assert r["status"] == "normal"
    # After that H is held at 10 years, so the total falls (see spec-questions.md).
    assert rows[H0 - 8]["spend"] < level - 1


def test_fixed_path_rises_with_tilt():
    rows = R.run_fixed(Hn.make_plan(ss=False, fee=0.001, tilt=1.05))
    assert rows[0]["spend"] > rows[20]["spend"]  # tilt front-loads spending


# --- comparison rules -------------------------------------------------------------------------

def _flat_market(n, r=0.0, infl=0.0):
    return [{"year": 2000 + i, "rUS": r, "rEx": r, "rBond": r, "inflation": infl, "capeUS": 20.0, "capeEx": 20.0}
            for i in range(n)]


def test_fixed_rule():
    plan = R.default_plan(rule="fixed", horizon=30, fee=0.0)
    rows = R.simulate(plan, _flat_market(30))
    assert all(r["withdrawal"] == 40_000 for r in rows[:25])
    assert rows[25]["failed"] and rows[25]["withdrawal"] == 0  # 25 * 40,000 = 1,000,000


def test_vanguard_rule():
    plan = R.default_plan(rule="vanguard", horizon=30, fee=0.0)
    m = _flat_market(3)
    m[0]["rUS"] = m[0]["rEx"] = 0.5
    rows = R.simulate(plan, m)
    assert rows[0]["withdrawal"] == 40_000
    assert rows[1]["withdrawal"] == pytest.approx(42_000)  # 4% of 1.44m = 57,600 capped at +5%
    m2 = _flat_market(3)
    m2[0]["rUS"] = m2[0]["rEx"] = -0.5
    rows = R.simulate(plan, m2)
    assert rows[1]["withdrawal"] == pytest.approx(39_000)  # 4% of 480,000 floored at -2.5%


def test_gk_rule():
    plan = R.default_plan(rule="gk", horizon=30, fee=0.0)
    m = _flat_market(3, infl=0.03)
    m[0]["rUS"] = m[0]["rEx"] = -0.30
    rows = R.simulate(plan, m)
    P1 = (1_000_000 - 40_000) * 0.7
    nom = 0.7 * 1.03 - 1
    assert rows[0]["nominalReturn"] == pytest.approx(nom)
    # rule 1: adj 3% nominal, real candidate = 40,000; nominal return < 0, adj > 0, 40,000 / P1 > 4%: freeze
    w = 40_000 / 1.03
    assert w / P1 > 1.2 * 0.04  # rule 2: cut 10%
    assert rows[1]["withdrawal"] == pytest.approx(w * 0.9)


def test_gk_deflation_and_cap():
    # Deflation after a losing year: adj = infl < 0, so no freeze; with no cap the real amount holds,
    # then rule 2 cuts because 40,000 / P1 > 4.8%.
    m = _flat_market(3, infl=-0.05)
    m[0]["rUS"] = m[0]["rEx"] = -0.30
    rows = R.simulate(R.default_plan(rule="gk", horizon=30, fee=0.0), m)
    assert rows[1]["withdrawal"] == pytest.approx(40_000 * 0.9)
    # Guyton 2004 variant: a 6% cap on the nominal rise; 10% inflation, good year, no guardrail fires.
    m = _flat_market(3, infl=0.10)
    rows = R.simulate(R.default_plan(rule="gk", horizon=30, fee=0.0, ruleParams={"inflationCap": 0.06}), m)
    assert rows[1]["withdrawal"] == pytest.approx(40_000 * 1.06 / 1.10)
    rows = R.simulate(R.default_plan(rule="gk", horizon=30, fee=0.0), m)
    assert rows[1]["withdrawal"] == pytest.approx(40_000)


def test_gk_final_years_no_cut():
    # H0 = 16: k = 0 has 16 years left; from k = 1 on (15 left) the capital preservation cut is skipped.
    m = _flat_market(3)
    m[0]["rUS"] = m[0]["rEx"] = -0.5
    rows = R.simulate(R.default_plan(rule="gk", horizon=16, fee=0.0), m)
    assert rows[1]["withdrawal"] == pytest.approx(40_000)
    rows = R.simulate(R.default_plan(rule="gk", horizon=17, fee=0.0), m)
    assert rows[1]["withdrawal"] == pytest.approx(36_000)


def test_vpw_rule():
    # Age 40, plan to 70 (horizon 30): VPW still works to age 100 (n = 60) and caps the rate at 10%.
    plan = R.default_plan(rule="vpw", horizon=30, age=40, fee=0.0)
    rows = R.simulate(plan, _flat_market(2))
    g = 0.05
    assert rows[0]["withdrawal"] == pytest.approx(1_000_000 * g / ((1 - (1 + g) ** -60) * (1 + g)))
    rows = R.simulate(R.default_plan(rule="vpw", horizon=10, age=92, fee=0.0), _flat_market(2))
    assert rows[0]["withdrawal"] == pytest.approx(100_000)  # n = 8 gives 14.7%: capped at 10%
    rows = R.simulate(R.default_plan(rule="vpw", horizon=60, age=40, fee=0.0, stockShare=0.0,
                                     ruleParams={"bondGrowth": 0.0}), _flat_market(2))
    assert rows[0]["withdrawal"] == pytest.approx(1_000_000 / 60)  # g = 0: rate = 1/n


# --- summaries and solvers ----------------------------------------------------------------------

def test_percentile_matches_numpy():
    rng = np.random.default_rng(1)
    for n in (1, 2, 5, 81):
        xs = list(rng.normal(size=n))
        for q in (0.1, 0.5, 0.9):
            assert R.percentile(xs, q) == pytest.approx(float(np.percentile(xs, q * 100)), abs=1e-12)


def test_data_file_shape():
    assert DATA["firstYear"] == 1871 and DATA["lastYear"] == 2020
    assert DATA["capeUS"][1880] is None and DATA["capeUS"][1881] == 18.47
    assert R.start_years(DATA, 60) == list(range(1881, 1962))


def test_solver_brackets():
    plan = Hn.make_plan(fee=0.001)
    res = R.highest_floor(plan, DATA)
    assert res["startYearsTested"] == 81
    f = res["floor"]
    assert R.never_fails(R.clone(plan, floor=f), DATA)
    assert not R.never_fails(R.clone(plan, floor=f + 100), DATA)
