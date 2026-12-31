"""B3: how well did each valuation signal predict the next 10 and 20 years' real return?

For each January y (1881 on) and horizon n (10, 20), compare a signal known in January y with the
annualised (geometric) real return of years y .. y+n-1, for US stocks, ex-US stocks and the 60/40
mix (rebalanced yearly). Fee 0, no haircut. Needs research/out/b3/valuation_ex.csv.

Statistics per (signal, target, horizon):
  n            start years with a full window (overlapping; about n/horizon independent ones)
  corr, R2     in-sample correlation and R-squared of realised on the signal
  slope, t_NW  OLS slope of realised on the signal, Newey-West t-statistic (Bartlett, lag = horizon)
  bias         mean(forecast - realised), for signals that are return forecasts (the rule's rStock)
  rmse         root mean square error of the forecast as a return level
  oosR2        real-time test (Goyal-Welch): at y, fit realised ~ signal on windows already complete
               (start <= y - horizon, at least 20), forecast y; compare with the expanding mean of
               the same completed windows. oosR2 = 1 - SSE(model) / SSE(mean). Positive = the
               signal beat the historical average in real time.
Subperiods: start years 1881-1939 and 1940 on.

    research/.venv/bin/python -I research/partb/b3_forecast.py    # -> research/out/b3/forecast.{json,txt}
"""

from __future__ import annotations

import json
import math
import sys
from pathlib import Path

import numpy as np

sys.path.insert(0, str(Path(__file__).resolve().parent))
import b3_lib as L  # noqa: E402

R = L.R
HORIZONS = (10, 20)


def annualised(xs: list[float]) -> float:
    g = 1.0
    for x in xs:
        g *= 1.0 + x
    return g ** (1.0 / len(xs)) - 1.0


def nw_t(x: np.ndarray, y: np.ndarray, lag: int) -> tuple[float, float]:
    X = np.column_stack([np.ones_like(x), x])
    beta, *_ = np.linalg.lstsq(X, y, rcond=None)
    u = y - X @ beta
    n = len(y)
    S = (X * u[:, None]).T @ (X * u[:, None])
    for l in range(1, lag + 1):
        w = 1.0 - l / (lag + 1.0)
        G = (X[l:] * u[l:, None]).T @ (X[:-l] * u[:-l, None])
        S += w * (G + G.T)
    XtX_inv = np.linalg.inv(X.T @ X)
    V = XtX_inv @ S @ XtX_inv
    return float(beta[1]), float(beta[1] / math.sqrt(V[1, 1]))


def oos_r2(years: list[int], sig: dict, real: dict, h: int, min_obs: int = 20) -> tuple[float | None, int]:
    sse_m = sse_c = 0.0
    cnt = 0
    for y in years:
        past = [s for s in years if s <= y - h]
        if len(past) < min_obs:
            continue
        x = np.array([sig[s] for s in past])
        t = np.array([real[s] for s in past])
        b, a = np.polyfit(x, t, 1)
        f = a + b * sig[y]
        sse_m += (real[y] - f) ** 2
        sse_c += (real[y] - t.mean()) ** 2
        cnt += 1
    return (1.0 - sse_m / sse_c if cnt else None), cnt


def stats(years: list[int], sig: dict, real: dict, h: int, is_forecast: bool) -> dict:
    x = np.array([sig[y] for y in years])
    t = np.array([real[y] for y in years])
    corr = float(np.corrcoef(x, t)[0, 1])
    slope, tnw = nw_t(x, t, h)
    out = {"n": len(years), "corr": corr, "R2": corr ** 2, "slope": slope, "tNW": tnw,
           "meanSignal": float(x.mean()), "meanRealised": float(t.mean())}
    if is_forecast:
        out["bias"] = float((x - t).mean())
        out["rmse"] = float(np.sqrt(((x - t) ** 2).mean()))
    oos, cnt = oos_r2(years, sig, real, h)
    out["oosR2"], out["oosN"] = oos, cnt
    return out


def main() -> int:
    data = R.load_returns()
    val = L.read_valuation_csv()
    last = data["lastYear"]
    us = data["usStock"]
    ex = data["exUsStock"]
    mix = {y: 0.6 * us[y] + 0.4 * ex[y] for y in us}
    years_all = list(range(1881, last + 1))
    cape = {y: data["capeUS"][y] for y in years_all}
    f = lambda col: {y: float(val[y][col]) for y in years_all}  # noqa: E731
    vex = {"relative": f("vexRelative_s5"), "scaled-expanding": f("vexScaledExpanding_s5"),
           "scaled-full": f("vexScaledFull_s5")}
    dyex = f("dyEx_s5")
    sp = lambda ey: R.clamp(0.0175 + 0.5 * ey, 0.03, 0.07)  # noqa: E731
    rstock = lambda ey: (0.045 + sp(ey)) / 2  # noqa: E731
    signals = {
        # (target, name): (signal dict, is a return forecast)
        ("US", "US 1/CAPE"): ({y: 1 / cape[y] for y in years_all}, False),
        ("US", "rule rStock from US CAPE"): ({y: rstock(1 / cape[y]) for y in years_all}, True),
        ("US", "constant 4.5%"): ({y: 0.045 for y in years_all}, True),
        ("ex-US", "US 1/CAPE (what signal us assumes)"): ({y: 1 / cape[y] for y in years_all}, False),
        ("ex-US", "ex-US dividend yield, 5y"): (dyex, False),
        ("ex-US", "proxy EY, relative (main)"): ({y: 1 / vex["relative"][y] for y in years_all}, False),
        ("ex-US", "proxy EY, scaled expanding k"): ({y: 1 / vex["scaled-expanding"][y] for y in years_all}, False),
        ("ex-US", "rule rStock from proxy (relative)"): ({y: rstock(1 / vex["relative"][y]) for y in years_all}, True),
        ("ex-US", "constant 4.5%"): ({y: 0.045 for y in years_all}, True),
        ("60/40", "rule rStock, signal us"): ({y: rstock(1 / cape[y]) for y in years_all}, True),
        ("60/40", "rule rStock, signal blended (relative)"):
            ({y: rstock(0.6 / cape[y] + 0.4 / vex["relative"][y]) for y in years_all}, True),
        ("60/40", "rule rStock, blended (scaled expanding)"):
            ({y: rstock(0.6 / cape[y] + 0.4 / vex["scaled-expanding"][y]) for y in years_all}, True),
        ("60/40", "weighted EY, signal us (1/CAPE)"): ({y: 1 / cape[y] for y in years_all}, False),
        ("60/40", "weighted EY, blended (relative)"):
            ({y: 0.6 / cape[y] + 0.4 / vex["relative"][y] for y in years_all}, False),
        ("60/40", "constant 4.5% (signal none)"): ({y: 0.045 for y in years_all}, True),
        ("60/40", "constant 4.77% (none, long-run level)"): ({y: 0.0477 for y in years_all}, True),
    }
    targets = {"US": us, "ex-US": ex, "60/40": mix}
    out, lines = {}, []
    for h in HORIZONS:
        starts = [y for y in years_all if y + h - 1 <= last]
        real = {t: {y: annualised([s[y + k] for k in range(h)]) for y in starts} for t, s in targets.items()}
        lines += [f"## {h}-year horizon (start years {starts[0]}-{starts[-1]}, {len(starts)} overlapping windows)", "",
                  "| Target | Signal | corr | R2 | slope | t (NW) | R2 1881-1939 | R2 1940+ | mean signal | mean realised | bias | RMSE | real-time R2 vs mean |",
                  "| --- | --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |"]
        for (tgt, name), (sig, is_f) in signals.items():
            const = len(set(sig.values())) == 1
            if const:
                t = np.array([real[tgt][y] for y in starts])
                st = {"n": len(starts), "meanSignal": sig[starts[0]], "meanRealised": float(t.mean()),
                      "bias": float((sig[starts[0]] - t).mean()),
                      "rmse": float(np.sqrt(((sig[starts[0]] - t) ** 2).mean()))}
                sub = {}
            else:
                st = stats(starts, sig, real[tgt], h, is_f)
                sub = {}
                for lab, ys in (("early", [y for y in starts if y <= 1939]), ("late", [y for y in starts if y >= 1940])):
                    x = np.array([sig[y] for y in ys]); t = np.array([real[tgt][y] for y in ys])
                    c = float(np.corrcoef(x, t)[0, 1])
                    sub[lab] = {"n": len(ys), "corr": c, "R2": c * c}
                st["sub"] = sub
            out.setdefault(str(h), {}).setdefault(tgt, {})[name] = st
            g = lambda k, fmt="{:.2f}": (fmt.format(st[k]) if st.get(k) is not None else "-")  # noqa: E731
            s_e = f"{sub['early']['R2']:.2f}" if sub else "-"
            s_l = f"{sub['late']['R2']:.2f}" if sub else "-"
            lines.append(f"| {tgt} | {name} | {g('corr')} | {g('R2')} | {g('slope')} | {g('tNW')} | {s_e} | {s_l} | "
                         f"{g('meanSignal', '{:.2%}')} | {g('meanRealised', '{:.2%}')} | {g('bias', '{:+.2%}')} | "
                         f"{g('rmse', '{:.2%}')} | {g('oosR2')} |")
        lines.append("")
    # how often the clamp binds under signal us (January 1881-2020)
    lo = [y for y in years_all if 0.0175 + 0.5 / cape[y] < 0.03]
    hi = [y for y in years_all if 0.0175 + 0.5 / cape[y] > 0.07]
    lines += [f"Clamp under signal us, January 1881-{last}: floor 3% binds in {len(lo)} years {lo}; "
              f"ceiling 7% binds in {len(hi)} years {hi}.", ""]
    rs = [rstock(1 / cape[y]) for y in years_all]
    lines += [f"rStock under signal us, 1881-{last}: mean {np.mean(rs):.2%}, min {min(rs):.2%}, max {max(rs):.2%}, "
              f"sd {np.std(rs):.2%}.", ""]
    # correlation of the two ex-US proxies with US CAPE (how independent is the proxy?)
    for k in ("relative", "scaled-expanding"):
        c = np.corrcoef([1 / cape[y] for y in years_all], [1 / vex[k][y] for y in years_all])[0, 1]
        lines.append(f"Correlation of 1/CAPE_US with ex-US proxy EY ({k}), January 1881-{last}: {c:.2f}")
    out["clamp"] = {"low": lo, "high": hi}
    L.OUT.mkdir(parents=True, exist_ok=True)
    (L.OUT / "forecast.json").write_text(json.dumps(out, indent=1) + "\n")
    (L.OUT / "forecast.txt").write_text("\n".join(lines) + "\n")
    print("\n".join(lines))
    return 0


if __name__ == "__main__":
    sys.exit(main())
