"""B1 (shock rule): shared set-up for the B1 scripts. Wraps research/rule.py and research/harness.py;
changes neither.

    situations()  the grid of set-ups (age, Social Security, haircut, ex-US construction), fee 0.10%
    VARIANTS      the shock variants: the brief's five on both bases, plus parameter variations
    run_one()     one variant in one situation -> the brief's measures plus B1's reader measures
"""

from __future__ import annotations

import csv
import json
import sys
from pathlib import Path

HERE = Path(__file__).resolve().parent
RESEARCH = HERE.parent
sys.path.insert(0, str(RESEARCH))
import rule as R  # noqa: E402
import harness as Hn  # noqa: E402

ROOT = RESEARCH.parent
OUT = RESEARCH / "out" / "b1"
SERIES_CSV = RESEARCH / "out" / "series.csv"
EQUAL_JSON = OUT / "returns-exus-equal.json"

AGES = (40, 55, 65)
HAIRCUTS = (0.0, 0.01, 0.02)
DATASETS = ("gdp", "equal")


# ---------------------------------------------------------------------------------------------
# Data
# ---------------------------------------------------------------------------------------------

def write_equal_json() -> Path:
    """returns.json with exUsStock replaced by the equal-weighted ex-US series of series.csv,
    rounded to 6 places like the shipped file. Written to research/out/b1/ (never src/data/)."""
    OUT.mkdir(parents=True, exist_ok=True)
    raw = json.loads(R.RETURNS_JSON.read_text())
    with open(SERIES_CSV) as f:
        rows = {int(r["year"]): r for r in csv.DictReader(f)}
    first = raw["firstYear"]
    raw["exUsStock"] = [round(float(rows[first + i]["exUsEqual"]), 6) for i in range(len(raw["exUsStock"]))]
    raw["meta"] = {**raw["meta"], "notes": "B1 research copy: exUsStock is the EQUAL-weighted ex-US series "
                   "(research/out/series.csv exUsEqual). Not the shipped data."}
    EQUAL_JSON.write_text(json.dumps(raw) + "\n")
    return EQUAL_JSON


_DATA: dict = {}


def load(dataset: str) -> dict:
    if dataset not in _DATA:
        if dataset == "gdp":
            _DATA[dataset] = R.load_returns()
        elif dataset == "equal":
            if not EQUAL_JSON.exists():
                write_equal_json()
            _DATA[dataset] = R.load_returns(EQUAL_JSON)
        else:
            raise ValueError(dataset)
    return _DATA[dataset]


# ---------------------------------------------------------------------------------------------
# Situations and variants
# ---------------------------------------------------------------------------------------------

def situations(datasets=DATASETS) -> list[dict]:
    out = []
    for ds in datasets:
        for age in AGES:
            for ss in (True, False):
                for hc in HAIRCUTS:
                    out.append({"dataset": ds, "age": age, "ss": ss, "haircut": hc, "fee": 0.001})
    return out


def sit_key(s: dict) -> str:
    return f"{s['dataset']}|{s['age']}|{'ss' if s['ss'] else 'noss'}|{s['haircut']:.2f}|{s.get('fee', 0.001):.4f}"


def _v(name, variant, basis, **params):
    return {"name": name, "shock": {"variant": variant, "basis": basis, "enabled": variant != "off", **params}}


CORE = ["off"] + [f"{v}/{b}" for v in ("cliff", "graduated", "half", "cliff-drawdown") for b in ("nominal", "real")]


def variants() -> list[dict]:
    vs = [_v("off", "off", "nominal")]
    for v in ("cliff", "graduated", "half", "cliff-drawdown"):
        for b in ("nominal", "real"):
            vs.append(_v(f"{v}/{b}", v, b))
    # parameter variations, both bases
    for b in ("nominal", "real"):
        vs += [
            _v(f"cliff bunker 0.15/{b}", "cliff", b, bunker=0.15),
            _v(f"cliff bunker 0.25/{b}", "cliff", b, bunker=0.25),
            _v(f"cliff bunker 0.30/{b}", "cliff", b, bunker=0.30),
            _v(f"cliff deep 0.40/{b}", "cliff", b, deep=0.40),
            _v(f"cliff no recovery year/{b}", "cliff", b, recoveryShare=1.0),
            _v(f"cliff recovery 0/{b}", "cliff", b, recoveryShare=0.0),
            _v(f"graduated start 0.05/{b}", "graduated", b, gradStart=0.05),
            _v(f"graduated start 0.20/{b}", "graduated", b, gradStart=0.20),
            _v(f"graduated deep 0.40/{b}", "graduated", b, deep=0.40),
            _v(f"graduated no recovery year/{b}", "graduated", b, recoveryShare=1.0),
            _v(f"half share 0.25/{b}", "half", b, halfShare=0.25),
            _v(f"half share 0.75/{b}", "half", b, halfShare=0.75),
            _v(f"cliff-drawdown 0.10/{b}", "cliff-drawdown", b, drawdown=0.10),
            _v(f"cliff-drawdown 0.30/{b}", "cliff-drawdown", b, drawdown=0.30),
        ]
    return vs


VARIANTS = {v["name"]: v for v in variants()}


def plan_for(sit: dict, variant: dict, floor: float | None = None) -> dict:
    shock = {**R.default_plan()["shock"], **variant["shock"]}
    return Hn.make_plan_100(age=sit["age"], ss=sit["ss"], fee=sit.get("fee", 0.001), haircut=sit["haircut"],
                        floor=floor, shock=shock)


# ---------------------------------------------------------------------------------------------
# Measures
# ---------------------------------------------------------------------------------------------

def disc_level(rows: list[dict], rate: float = 0.04) -> float:
    """Spending discounted at `rate`, expressed as the level yearly amount with the same value."""
    pv = sum(r["spendActual"] / (1 + rate) ** k for k, r in enumerate(rows))
    ann = sum(1 / (1 + rate) ** k for k in range(len(rows)))
    return pv / ann


def reader_measures(paths: dict, base_paths: dict | None) -> dict:
    """What the reader experiences, beyond harness.measures."""
    ys = sorted(paths)
    n_years = sum(len(paths[y]) for y in ys)
    shock_years = sum(1 for y in ys for r in paths[y] if r["status"] == "shock")
    rec_years = sum(1 for y in ys for r in paths[y] if r["status"] == "recovery")
    starts_with_shock = sum(1 for y in ys if any(r["status"] == "shock" for r in paths[y]))
    cuts20 = cuts30 = 0
    shock_cuts = []
    worst_nf = 0.0
    for y in ys:
        sp = [r["spendActual"] for r in paths[y]]
        for k in range(1, len(sp)):
            if sp[k - 1] > 0:
                c = 1.0 - sp[k] / sp[k - 1]
                if not paths[y][k]["failed"]:
                    worst_nf = max(worst_nf, c)
                cuts20 += c >= 0.20
                cuts30 += c >= 0.30
                if paths[y][k]["status"] == "shock":
                    shock_cuts.append(c)
    out = {
        "shockYearShare": shock_years / n_years, "recoveryYearShare": rec_years / n_years,
        "startsWithShock": starts_with_shock / len(ys),
        "worstCutNoFail": worst_nf,
        "cuts20PerStart": cuts20 / len(ys), "cuts30PerStart": cuts30 / len(ys),
        "meanCutInShockYears": sum(shock_cuts) / len(shock_cuts) if shock_cuts else None,
        "endBalanceP10": R.percentile([paths[y][-1]["endBalance"] for y in ys], 0.1),
        "lifetimeTotalMedian": R.percentile([sum(r["spendActual"] for r in paths[y]) for y in ys], 0.5),
        # lifetime spending discounted at 4% real (about the rule's own r), as a level yearly amount:
        # undiscounted totals reward any rule that spends later, because withheld money earns a return
        "lifetimeDisc4P10": R.percentile([disc_level(paths[y]) for y in ys], 0.1),
        "lifetimeDisc4Median": R.percentile([disc_level(paths[y]) for y in ys], 0.5),
    }
    if base_paths is not None:
        d_tot, d_first10, d_end, d_disc = [], [], [], []
        for y in ys:
            a = sum(r["spendActual"] for r in paths[y])
            b = sum(r["spendActual"] for r in base_paths[y])
            d_tot.append(a / b - 1.0)
            a10 = sum(r["spendActual"] for r in paths[y][:10])
            b10 = sum(r["spendActual"] for r in base_paths[y][:10])
            d_first10.append(a10 / b10 - 1.0)
            d_end.append(paths[y][-1]["endBalance"] - base_paths[y][-1]["endBalance"])
            d_disc.append(disc_level(paths[y]) / disc_level(base_paths[y]) - 1.0)
        out.update({
            # lifetime spending versus `off`, start year by start year (negative = given up)
            "lifetimeVsOffMean": sum(d_tot) / len(d_tot), "lifetimeVsOffWorst": min(d_tot),
            "lifetimeVsOffBest": max(d_tot), "startsSpendingLess": sum(1 for d in d_tot if d < -1e-9) / len(ys),
            "first10VsOffMean": sum(d_first10) / len(d_first10), "first10VsOffWorst": min(d_first10),
            "endBalanceVsOffMedian": R.percentile(d_end, 0.5),
            "disc4VsOffMean": sum(d_disc) / len(d_disc), "disc4VsOffWorst": min(d_disc),
            "disc4VsOffBest": max(d_disc),
        })
    return out


def run_one(sit: dict, variant_name: str, with_floor_search: bool = False) -> dict:
    data = load(sit["dataset"])
    v = VARIANTS[variant_name]
    plan = plan_for(sit, v)
    res = Hn.run(plan, data)
    base = None
    if variant_name != "off":
        base = Hn.run(plan_for(sit, VARIANTS["off"]), data)["paths"]
    m = dict(res["measures"])
    m.update(reader_measures(res["paths"], base))
    lf = res["summary"]["risk"]["largestFall"]
    m["worstCutDetail"] = lf
    if with_floor_search:
        hf = R.highest_floor(plan, data)
        m["highestFloor"] = hf["floor"]
        m["highestFloorCapped"] = hf["capped"]
    return {"situation": sit, "variant": variant_name, "measures": m}
