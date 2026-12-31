"""B3 backtest: signal variants (us / blended / none) and the formula-constant sensitivity, across the
brief's situations. Needs research/out/b3/valuation_ex.csv (run b3_signal.py first).

    research/.venv/bin/python -I research/partb/b3_backtest.py      # -> research/out/b3/backtest.{json,txt}
"""

from __future__ import annotations

import json
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
import b3_lib as L  # noqa: E402

R = L.R


def long_run_us_rstock() -> float:
    """Mean of the spec's rStock under signal `us` over January 1881-2020 (fee 0)."""
    data = R.load_returns()
    xs = []
    for y in range(1881, 2021):
        c = data["capeUS"][y]
        xs.append(R.assumed_return(c, c, 0.6, 1.0, 0.02, 0.0)["rStock"])
    return sum(xs) / len(xs)


def signal_variants(lr: float) -> list[dict]:
    return [
        {"name": "us (spec)", "signal": "us"},
        {"name": "blended: relative, 5y (main)", "signal": "blended", "construction": "relative", "smooth": 5},
        {"name": "blended: relative, 1y", "signal": "blended", "construction": "relative", "smooth": 1},
        {"name": "blended: relative, 10y", "signal": "blended", "construction": "relative", "smooth": 10},
        {"name": "blended: scaled, full-sample k", "signal": "blended", "construction": "scaled-full", "smooth": 5},
        {"name": "blended: scaled, expanding k", "signal": "blended", "construction": "scaled-expanding", "smooth": 5},
        {"name": "none 4.5% (spec anchor)", "signal": "none", "formula": {"none": 0.045}},
        {"name": f"none {lr:.2%} (long-run mean of us rStock)", "signal": "none", "formula": {"none": round(lr, 4)}},
        {"name": "none 4.0% (cautious: today's live rStock)", "signal": "none", "formula": {"none": 0.040}},
        {"name": "none 3.5% (more cautious)", "signal": "none", "formula": {"none": 0.035}},
        {"name": "none 6.3% (realised 1881-2020 mix, hindsight)", "signal": "none", "formula": {"none": 0.063}},
    ]


def sensitivity_variants() -> list[dict]:
    v = lambda name, **f: {"name": name, "signal": "us", "formula": f}  # noqa: E731
    return [
        v("spec: 1.75% + 0.5 EY, clamp 3-7%, half 4.5%"),
        v("intercept 1.25%", a=0.0125),
        v("intercept 2.25%", a=0.0225),
        v("slope 0.4", b=0.4),
        v("slope 0.6", b=0.6),
        v("slope 1.0 (1.75% + EY)", b=1.0),
        v("no clamp", lo=-1.0, hi=1.0),
        v("clamp 2-8%", lo=0.02, hi=0.08),
        v("clamp 3.5-6%", lo=0.035, hi=0.06),
        v("valuation term only (no anchor)", wAnchor=0.0),
        v("anchor weight 0.25", wAnchor=0.25),
        v("anchor weight 0.75", wAnchor=0.75),
        v("anchor 4.0%", anchor=0.040),
        v("anchor 5.0%", anchor=0.050),
        v("anchor only (= none 4.5%)", wAnchor=1.0),
    ]


COLS = [("failed", "fail", "{:d}"), ("touchedFloor", "touch", "{:d}"), ("floorYears", "flr-yrs", "{:d}"),
        ("lowestSpend", "lowest", "${:,.0f}"), ("lifetimeP10", "life p10", "${:,.0f}"),
        ("lifetimeMedian", "life med", "${:,.0f}"), ("firstDecadeP10", "dec1 p10", "${:,.0f}"),
        ("firstDecadeMedian", "dec1 med", "${:,.0f}"), ("worstCut", "worst cut", "{:.1%}"),
        ("cutP90", "p90 cut", "{:.1%}"), ("meanAbsChange", "mean|chg|", "{:.2%}"),
        ("shockYearsPerStart", "shock/st", "{:.2f}"), ("medianEndBalance", "med end", "${:,.0f}"),
        ("firstYearToday", "today", "${:,.0f}")]


def table(rows: list[tuple[str, dict]], with_hf: bool) -> str:
    cols = COLS + ([("highestFloor", "hi floor", "${:,.0f}")] if with_hf else [])
    head = "| Variant | " + " | ".join(c[1] for c in cols) + " |"
    sep = "| --- | " + " | ".join("---:" for _ in cols) + " |"
    lines = [head, sep]
    for name, m in rows:
        cells = []
        for k, _, f in cols:
            cells.append(f.format(m[k]))
        lines.append(f"| {name} | " + " | ".join(cells) + " |")
    return "\n".join(lines)


def main() -> int:
    lr = long_run_us_rstock()
    cache: dict = {}
    out = {"longRunUsRStock": lr, "signal": {}, "sensitivity": {}}
    text = [f"Long-run mean of us rStock (Jan 1881-2020, before fee): {lr:.4%}", ""]
    for group, variants in (("signal", signal_variants(lr)), ("sensitivity", sensitivity_variants())):
        for sit in L.SITUATIONS:
            hf = sit["name"] in ("40, hc 0", "40, hc 1")
            rows = []
            for v in variants:
                m = L.run_variant(v, sit, cache, highest_floor=hf)
                out[group].setdefault(sit["name"], {})[v["name"]] = m
                rows.append((v["name"], m))
            text += [f"## {group}: {sit['name']} ({rows[0][1]['windows']} start years)", "", table(rows, hf), ""]
            print(f"done {group} {sit['name']}", flush=True)
    L.OUT.mkdir(parents=True, exist_ok=True)
    (L.OUT / "backtest.json").write_text(json.dumps(out, indent=1, default=str) + "\n")
    (L.OUT / "backtest.txt").write_text("\n".join(text) + "\n")
    print("\n".join(text))
    return 0


if __name__ == "__main__":
    sys.exit(main())
