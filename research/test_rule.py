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


def test_base_grows_four_percent_capped_at_two_thirds():
    b, _ = R.base_and_bonus(60_000, 30_000, 30_000)
    assert abs(b - 31_200) < 1e-9  # 2/3 * 60,000 = 40,000 does not bind
    b, _ = R.base_and_bonus(46_000, 30_000, 30_000)
    assert abs(b - 30_666.666666666668) < 1e-6  # 2/3 * 46,000 binds
    b, _ = R.base_and_bonus(40_000, 30_000, 30_000)
    assert b == 30_000  # 2/3 * T below basePrev: base holds


def test_base_cut_and_floor():
    assert R.base_and_bonus(33_000, 30_000, 35_000) == (33_000, 0.0)
    assert R.base_and_bonus(20_000, 30_000, 35_000) == (30_000, 0.0)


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


# --- section 6: collar and guardrails ---------------------------------------------------------

def test_collar():
    c = {"enabled": True, "maxRaise": 0.05, "maxCut": 0.03}
    assert R.apply_collar(50_000, None, c) == 50_000
    assert R.apply_collar(50_000, 40_000, c) == pytest.approx(42_000)
    assert R.apply_collar(30_000, 40_000, c) == pytest.approx(38_800)
    assert R.apply_collar(40_500, 40_000, c) == 40_500


def test_guardrails():
    g = {"enabled": True, "upper": 1.25, "lower": 0.8, "cut": 0.1, "raise": 0.15}
    # c = 38,800 (collar held spending up) vs target 30,000: above 1.25x, cut 10% but not below target
    assert R.apply_guardrails(30_000, 38_800, 40_000, g) == pytest.approx(36_000)
    assert R.apply_guardrails(34_000, 38_800, 40_000, g) == 38_800  # 38,800 < 1.25 * 34,000: no cut
    # c = 42,000 vs target 60,000: below 0.8x, raise to min(0.8 target, 1.15 spendPrev)
    assert R.apply_guardrails(60_000, 42_000, 40_000, g) == pytest.approx(46_000)
    assert R.apply_guardrails(55_000, 42_000, 40_000, g) == pytest.approx(44_000)
    # collar off: c = target, so the guardrail tests never fire (spec as written)
    assert R.apply_guardrails(30_000, 30_000, 40_000, g) == 30_000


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


def test_shock_uses_previous_year_return_and_basis():
    plan = R.default_plan(horizon=20, age=60, fee=0.0)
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
