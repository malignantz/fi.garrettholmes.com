"""B1 sanity check: reproduce the claims-check figures for the default case before trusting variants.

    research/.venv/bin/python -I research/partb/b1_sanity.py
"""

import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
import b1_lib as L  # noqa: E402

R, Hn = L.R, L.Hn

EXPECT = [
    # (label, situation, variant, expected)
    ("fee 0, SS on, cliff/nominal", {"dataset": "gdp", "age": 40, "ss": True, "haircut": 0.0, "fee": 0.0},
     "cliff/nominal", "no failures, 23 touched (83), highest floor $31,900, worst cut 65.9% (1921)"),
    ("fee 0, SS on, cliff/real", {"dataset": "gdp", "age": 40, "ss": True, "haircut": 0.0, "fee": 0.0},
     "cliff/real", "no failures, 24 touched (77), $31,900, worst cut 64.6% (1933), shock/rec 3.73/1.48"),
    ("fee 0, SS off, cliff/nominal", {"dataset": "gdp", "age": 40, "ss": False, "haircut": 0.0, "fee": 0.0},
     "cliff/nominal", "fails 1906, 41 touched (420), $28,700"),
    ("fee 0.10%, SS on, cliff/nominal", {"dataset": "gdp", "age": 40, "ss": True, "haircut": 0.0},
     "cliff/nominal", "none, 25 (98), $31,500, cut 65.3%, lifetime p10/median $42,765/$66,166"),
    ("fee 0.10%, SS off, cliff/nominal", {"dataset": "gdp", "age": 40, "ss": False, "haircut": 0.0},
     "cliff/nominal", "1906, 1907; 43 (457); $28,300; lifetime $37,287/$61,345"),
    ("fee 0, SS on, equal-weighted", {"dataset": "equal", "age": 40, "ss": True, "haircut": 0.0, "fee": 0.0},
     "cliff/nominal", "highest floor $36,300 (claims-check sensitivity)"),
]


def main() -> int:
    for label, sit, var, exp in EXPECT:
        m = L.run_one(sit, var, with_floor_search=True)["measures"]
        print(f"{label}\n  expected: {exp}\n  got:      failed {m['failedStartYears'] or 'none'}, touched "
              f"{m['touchedFloor']} ({m['floorYears']}), highest floor ${m['highestFloor']:,.0f}, worst cut "
              f"{m['worstCut']:.1%} ({m['worstCutStartYear']}), shock/rec {m['shockYearsPerStart']:.2f}/"
              f"{m['recoveryYearsPerStart']:.2f}, lifetime ${m['lifetimeP10']:,.0f}/${m['lifetimeMedian']:,.0f}")
    return 0


if __name__ == "__main__":
    sys.exit(main())
