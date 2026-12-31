"""B3 sanity check: the default case against docs/research/claims-check.md, through the B3 wrapper.

    research/.venv/bin/python -I research/partb/b3_sanity.py
"""

from __future__ import annotations

import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
import b3_lib as L  # noqa: E402

R, Hn = L.R, L.Hn


def main() -> int:
    data = R.load_returns()
    ok = True
    for fee, exp in ((0.0, {"failed": 0, "touchedFloor": 23, "floorYears": 83, "worstCut": 0.659, "hf": 31_900}),
                     (0.001, {"failed": 0, "touchedFloor": 25, "floorYears": 98, "worstCut": 0.653, "hf": 31_500,
                              "lifetimeP10": 42_765, "lifetimeMedian": 66_166})):
        plan = Hn.make_brief_plan(age=40, fee=fee, haircut=0.0)
        base = Hn.run(plan, data)["measures"]
        with L.formula():
            wrapped = Hn.run(plan, data)["measures"]
            hf = R.highest_floor(plan, data)["floor"]
        same = base == wrapped
        print(f"fee {fee}: wrapper identical to rule.py: {same}")
        print("  " + Hn.fmt_measures(wrapped) + f", highest floor ${hf:,.0f}")
        checks = [wrapped["failed"] == exp["failed"], wrapped["touchedFloor"] == exp["touchedFloor"],
                  wrapped["floorYears"] == exp["floorYears"], round(wrapped["worstCut"], 3) == exp["worstCut"],
                  hf == exp["hf"]]
        if "lifetimeP10" in exp:
            checks += [round(wrapped["lifetimeP10"]) == exp["lifetimeP10"],
                       round(wrapped["lifetimeMedian"]) == exp["lifetimeMedian"]]
        print(f"  matches claims-check.md: {all(checks)}")
        ok = ok and same and all(checks)
    # signal none in rule.py vs the wrapper
    plan = Hn.make_brief_plan(age=40, valuationSignal="none")
    a = Hn.run(plan, data)["measures"]
    with L.formula():
        b = Hn.run(plan, data)["measures"]
    print(f"signal none: wrapper identical to rule.py: {a == b}")
    ok = ok and a == b
    print("SANITY OK" if ok else "SANITY FAILED")
    return 0 if ok else 1


if __name__ == "__main__":
    sys.exit(main())
