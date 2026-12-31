"""B1 mechanism: why the shock rule helps or does not.

    research/.venv/bin/python -I research/partb/b1_mechanism.py      # -> research/out/b1/mechanism.txt

1. Which calendar years trigger a shock (fall >= 20%, fall >= 30%) on each basis and data set.
2. The mix's real return in the shock year itself (the year the bonus is withheld) against all years.
   Withheld bonus stays in the portfolio and earns that year's return, so the rule gains only if
   the years right after a fall pay more than average.
3. The worst cuts of `off` and `cliff`, and how much of the cliff's worst cut the rule itself adds.
4. Worked paths around 1929-1940 and 1973-1976 for a few start years.
5. Where cliff-drawdown differs from cliff (year by year).
"""

import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
import b1_lib as L  # noqa: E402

R, Hn = L.R, L.Hn
LINES = []


def say(s=""):
    print(s)
    LINES.append(s)


def mix_real(d, y, fee=0.001, hc=0.0):
    return 0.6 * d["usStock"][y] + 0.4 * d["exUsStock"][y] - fee - hc


def main() -> int:
    for ds in ("gdp", "equal"):
        d = L.load(ds)
        ys = list(range(1881, 2021))
        say(f"== {ds}: years after which the rule acts (fee 0.10%, haircut 0) ==")
        allr = [mix_real(d, y) for y in ys]
        say(f"  all years 1882-2020: mean real return of the mix {sum(allr[1:]) / len(allr[1:]):.2%}")
        for basis in ("nominal", "real"):
            def ret(y):
                r = mix_real(d, y)
                return (1 + r) * (1 + d["inflation"][y]) - 1 if basis == "nominal" else r
            f20 = [y for y in ys if ret(y) <= -0.20]
            f30 = [y for y in ys if ret(y) <= -0.30]
            f10 = [y for y in ys if ret(y) <= -0.10]
            nxt = [mix_real(d, y + 1) for y in f20 if y + 1 <= 2020]
            nxt2 = [mix_real(d, y + 2) for y in f30 if y + 2 <= 2020]
            nxt10 = [mix_real(d, y + 1) for y in f10 if y + 1 <= 2020]
            say(f"  {basis}: falls >= 20% in {f20}")
            say(f"           falls >= 30% in {f30}")
            say(f"    real return the year after a >= 20% fall (shock year): mean {sum(nxt) / len(nxt):.2%}, "
                f"n={len(nxt)}: " + ", ".join(f"{y + 1} {mix_real(d, y + 1):+.0%}" for y in f20 if y < 2020))
            say(f"    real return two years after a >= 30% fall (recovery year): mean "
                f"{sum(nxt2) / len(nxt2):.2%}, n={len(nxt2)}")
            say(f"    real return the year after a >= 10% fall: mean {sum(nxt10) / len(nxt10):.2%}, n={len(nxt10)}")
        say()

    sit = {"dataset": "gdp", "age": 40, "ss": True, "haircut": 0.0}
    d = L.load("gdp")
    say("== Worked paths (age 40, SS on, fee 0.10%, haircut 0, GDP data): actual spending by year ==")
    names = ["off", "cliff/nominal", "graduated/nominal", "half/nominal", "cliff/real"]
    for y0, window in ((1921, range(1928, 1942)), (1929, range(1929, 1942)), (1906, range(1913, 1924)),
                       (1966, range(1972, 1980)), (1960, range(1972, 1980))):
        paths = {n: R.simulate(L.plan_for(sit, L.VARIANTS[n]), R.historical_market(d, y0, 60)) for n in names}
        say(f"  start {y0}")
        say("    year  mixReal  " + "  ".join(f"{n:>18}" for n in names))
        for row_i, row in enumerate(paths["off"]):
            if row["year"] in window:
                cells = []
                for n in names:
                    r = paths[n][row_i]
                    cells.append(f"{r['spendActual']:>11,.0f} {r['status'][:3]:>6}")
                say(f"    {row['year']}  {row['realReturn']:+.1%}  " + "  ".join(cells))
        tot = {n: sum(r["spendActual"] for r in paths[n]) for n in names}
        say("    lifetime total vs off: " + ", ".join(f"{n} {tot[n] / tot['off'] - 1:+.2%}" for n in names[1:]))
        say("    end balance: " + ", ".join(f"{n} ${paths[n][-1]['endBalance']:,.0f}" for n in names))
    say()

    say("== Worst cut, off against cliff/nominal, and the rule's own share of it ==")
    for s in ({"dataset": "gdp", "age": 40, "ss": True, "haircut": 0.0},
              {"dataset": "gdp", "age": 65, "ss": True, "haircut": 0.0},
              {"dataset": "gdp", "age": 40, "ss": False, "haircut": 0.01}):
        for n in ("off", "cliff/nominal", "graduated/nominal", "half/nominal"):
            res = Hn.run(L.plan_for(s, L.VARIANTS[n]), L.load(s["dataset"]))
            lf = res["summary"]["risk"]["largestFall"]
            # worst cut excluding the fall to zero of a failing path
            cuts = []
            for y, rows in res["paths"].items():
                for k in range(1, len(rows)):
                    a, b = rows[k - 1]["spendActual"], rows[k]["spendActual"]
                    if a > 0 and not rows[k]["failed"]:
                        cuts.append((1 - b / a, y, rows[k]["year"]))
            cuts.sort(reverse=True)
            say(f"  {L.sit_key(s)} {n:>18}: worst {lf['fall']:.1%} (start {lf['startYear']}, {lf['year']}); "
                f"worst without failure {cuts[0][0]:.1%} ({cuts[0][1]}, {cuts[0][2]}); "
                f"10th worst {cuts[9][0]:.1%}")
    say()

    say("== cliff-drawdown against cliff: years whose status differs (age 40, SS on, haircut 0) ==")
    for basis in ("nominal", "real"):
        for ds in ("gdp", "equal"):
            dd = L.load(ds)
            a = Hn.run(L.plan_for({**sit, "dataset": ds}, L.VARIANTS[f"cliff/{basis}"]), dd)["paths"]
            b = Hn.run(L.plan_for({**sit, "dataset": ds}, L.VARIANTS[f"cliff-drawdown/{basis}"]), dd)["paths"]
            diff = {}
            for y in a:
                for ra, rb in zip(a[y], b[y]):
                    if ra["status"] != rb["status"]:
                        key = (ra["year"], ra["status"], rb["status"])
                        diff[key] = diff.get(key, 0) + 1
            say(f"  {basis}/{ds}: " + (", ".join(f"{k[0]} {k[1]}->{k[2]} x{v}" for k, v in sorted(diff.items()))
                                       or "no differences"))

    (L.OUT / "mechanism.txt").write_text("\n".join(LINES) + "\n")
    return 0


if __name__ == "__main__":
    sys.exit(main())
