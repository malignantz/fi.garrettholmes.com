"""B3 (valuation signal): shared set-up. Wraps research/rule.py and research/harness.py; edits neither.

    formula(...)      context manager: temporarily replaces rule.assumed_return with a version whose
                      constants are parameters (intercept, slope, clamp, anchor, anchor weight,
                      constant for signal "none"). With the defaults it is identical to the spec.
    load_data(name)   returns.json with valuationEx from one proxy construction (b3_signal.py output)
    SITUATIONS        the brief's set-ups: ages 40/55/65 x haircut 0/1 point, fee 0.10%, SS on;
                      plus age 40 without Social Security
    run_variant(...)  one variant in one situation -> the brief's measures (+ highest floor if asked)
"""

from __future__ import annotations

import contextlib
import csv
import json
import sys
from pathlib import Path

HERE = Path(__file__).resolve().parent
RESEARCH = HERE.parent
sys.path.insert(0, str(RESEARCH))
sys.path.insert(0, str(HERE))
import rule as R  # noqa: E402
import harness as Hn  # noqa: E402

OUT = RESEARCH / "out" / "b3"
VALUATION_CSV = OUT / "valuation_ex.csv"

SPEC = {"a": 0.0175, "b": 0.5, "lo": 0.03, "hi": 0.07, "anchor": 0.045, "wAnchor": 0.5, "none": 0.045}

# Today's inputs (src/data/defaults.json, dated Dec/Nov 2026) for the "first-year figure today" column.
TODAY = {"capeUS": 38.33, "capeEx": 19.12}

SITUATIONS = [
    {"name": "40, hc 0", "age": 40, "haircut": 0.0, "ss": True},
    {"name": "40, hc 1", "age": 40, "haircut": 0.01, "ss": True},
    {"name": "55, hc 0", "age": 55, "haircut": 0.0, "ss": True},
    {"name": "55, hc 1", "age": 55, "haircut": 0.01, "ss": True},
    {"name": "65, hc 0", "age": 65, "haircut": 0.0, "ss": True},
    {"name": "65, hc 1", "age": 65, "haircut": 0.01, "ss": True},
    {"name": "40, hc 0, no SS", "age": 40, "haircut": 0.0, "ss": False},
]

_ORIGINAL = R.assumed_return


def make_assumed_return(p: dict):
    a, b, lo, hi, anchor, wA, none = (p["a"], p["b"], p["lo"], p["hi"], p["anchor"], p["wAnchor"], p["none"])

    def assumed_return(capeUS, capeEx, wUS, s, rBond, fee, override=None, signal="us"):
        wEx = 1.0 - wUS
        if override is not None:
            ey = rVal = rStock = None
            rGross = override
        else:
            if signal == "none":
                ey = rVal = None
                rStock = none
            else:
                ey = wUS / capeUS + wEx / capeEx
                rVal = R.clamp(a + b * ey, lo, hi)
                rStock = wA * anchor + (1.0 - wA) * rVal
            rGross = s * rStock + (1.0 - s) * rBond
        return {"ey": ey, "rVal": rVal, "rStock": rStock, "rGross": rGross, "r": rGross - fee}
    return assumed_return


@contextlib.contextmanager
def formula(**params):
    p = {**SPEC, **params}
    R.assumed_return = make_assumed_return(p)
    try:
        yield p
    finally:
        R.assumed_return = _ORIGINAL


def read_valuation_csv() -> dict[int, dict]:
    with open(VALUATION_CSV) as f:
        return {int(r["year"]): r for r in csv.DictReader(f)}


def load_data(construction: str | None = None, smooth: int = 5) -> dict:
    """Shipped data, plus valuationEx (rounded to 2 places, like capeUS) from one construction."""
    data = R.load_returns()
    if construction is None:
        return data
    import b3_signal as S
    col = S.key_for(construction, smooth)
    rows = read_valuation_csv()
    d = dict(data)
    d["valuationEx"] = {y: (round(float(rows[y][col]), 2) if y in rows and rows[y][col] else None)
                        for y in range(data["firstYear"], data["lastYear"] + 1)}
    return d


def plan_for(sit: dict, signal: str, **over) -> dict:
    return Hn.make_brief_plan(age=sit["age"], ss=sit["ss"], fee=0.001, haircut=sit["haircut"],
                        valuationSignal=signal, capeUS=TODAY["capeUS"], capeEx=TODAY["capeEx"], **over)


def run_variant(variant: dict, sit: dict, data_cache: dict, highest_floor: bool = False) -> dict:
    """variant: {"name", "signal", "construction"?, "smooth"?, "formula"?: {...}}"""
    key = (variant.get("construction"), variant.get("smooth", 5))
    if key not in data_cache:
        data_cache[key] = load_data(*key)
    data = data_cache[key]
    with formula(**variant.get("formula", {})):
        plan = plan_for(sit, variant["signal"])
        res = Hn.run(plan, data)
        m = dict(res["measures"])
        m["firstYearToday"] = R.first_year_target(plan)
        rs = [row["r"] for rows in res["paths"].values() for row in rows[:1]]
        m["rFirstYearMean"] = sum(rs) / len(rs)
        if highest_floor:
            m["highestFloor"] = R.highest_floor(plan, data)["floor"]
    return m
