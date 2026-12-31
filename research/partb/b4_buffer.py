"""Research brief B4: a cash buffer beside the portfolio, spent when stocks are more than 10% below
their peak.

    research/.venv/bin/python -I research/partb/b4_buffer.py            # everything (about 1.5 minutes)
    research/.venv/bin/python -I research/partb/b4_buffer.py --quick    # no highest-floor searches
    research/.venv/bin/python -I research/partb/b4_buffer.py --check    # only the zero-buffer identity check

Writes research/out/partb/b4-buffer.txt and b4-buffer.json.

The buffer, precisely
---------------------
- Size: `size` years of the floor F (default 2, the brief's version), or of last year's base
  (`unit="base"`; it starts at F because the first base is F). Target in today's dollars.
- Where it comes from: the same $1,000,000. The buffer is carved out at the start; the rest is the
  invested portfolio (100% stocks, 60/40 US/ex-US, fee and haircut as usual).
- Return: the data file's US bill series (`bill`, JST short rate deflated by CPI; not a Treasury bill
  before the 1920s), or 0% real (`cash="zero"`). No fee and no haircut on the buffer.
- What the rule sees (`mode`):
    counted  the rule's P is invested + buffer (the reader enters everything they have). The buffer
             changes only where the money sits and what it earns, not the rule's arithmetic.
    outside  the rule's P is the invested portfolio only; the buffer is extra and not planned on.
- Trigger, tested at the start of each year before the withdrawal (`trigger`):
    balance-real     invested start balance more than 10% below the highest earlier start-of-year
                     invested balance since retiring, in today's dollars (the brief's version)
    balance-nominal  the same in dollars of the day (what a statement shows)
    index-nominal    the 60/40 stock total-return index (before fees, dollars of the day) more than
                     10% below its highest earlier January level, history from 1871 (what "stocks
                     are 10% below their peak" means in a newspaper)
    never            control: the buffer is held in cash and never spent (except as below)
- Spending: in a triggered year the year's withdrawal comes from the buffer first, the rest from the
  portfolio. In any year, if the portfolio cannot pay, the buffer pays what is left (nobody would
  fail with cash in hand).
- Refill: in a year when the trigger's measure is at or above its earlier peak (a new high), the
  buffer is topped up to its target from the portfolio, before the decision. The balance triggers
  record the peak after the refill, so a refill does not itself start a later trigger.
- Year 0 has no earlier balance, so the balance triggers cannot fire in year 0. The index trigger can
  (a 1930 retiree already sees stocks below the 1929 high).

With size 0 this loop reproduces rule.simulate_combined exactly; --check asserts it.
"""

from __future__ import annotations

import argparse
import json
import math
import sys
from concurrent.futures import ProcessPoolExecutor
from pathlib import Path

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE.parent))
import rule as R  # noqa: E402
import harness as Hn  # noqa: E402

OUT = HERE.parent / "out" / "partb"
AGES = [40, 55, 65]
HAIRCUTS = [0.0, 0.01, 0.02]
FEE = 0.001
DROP = 0.10

BASE = {"size": 0.0, "unit": "floor", "mode": "counted", "trigger": "balance-real", "cash": "bill"}
VARIANTS = {
    "none": {},
    "1y": {"size": 1},
    "2y (brief)": {"size": 2},
    "3y": {"size": 3},
    "5y": {"size": 5},
    "2y never spent": {"size": 2, "trigger": "never"},
    "2y nominal balance": {"size": 2, "trigger": "balance-nominal"},
    "2y index": {"size": 2, "trigger": "index-nominal"},
    "5y index": {"size": 5, "trigger": "index-nominal"},
    "2y cash 0%": {"size": 2, "cash": "zero"},
    "2y of base": {"size": 2, "unit": "base"},
    "2y outside": {"size": 2, "mode": "outside"},
    "2y outside never": {"size": 2, "mode": "outside", "trigger": "never"},
}


def stock_index(data: dict) -> dict:
    """Nominal 60/40 stock total-return index at the start (January) of each year, 1871 = 1."""
    lvl, out = 1.0, {}
    for y in range(data["firstYear"], data["lastYear"] + 2):
        out[y] = lvl
        if y <= data["lastYear"]:
            real = 0.6 * data["usStock"][y] + 0.4 * data["exUsStock"][y]
            lvl *= (1 + real) * (1 + data["inflation"][y])
    return out


def simulate_buffer(plan: dict, market: list[dict], buf: dict, index: dict) -> list[dict]:
    """simulate_combined (rule.py) with a cash buffer. Same rows plus buffer fields."""
    H0, F, wUS = plan["horizon"], plan["floor"], plan["wUS"]
    wEx = 1.0 - wUS
    basePrev = spendPrev = retPrev = retPrev2 = peak = None
    dd = plan["shock"].get("drawdown", 0.20)
    basis = plan["shock"].get("basis", "nominal")
    size, trig = buf["size"], buf["trigger"]
    B = size * F
    P = plan["portfolio"] - B                     # invested portfolio
    cpi = 1.0                                     # dollars of the day per today's dollar
    bal_peak = None                               # earlier peak of the trigger's balance measure
    rows = []
    for k, m in enumerate(market):
        s = R.stock_share(plan, k)
        y = m["year"]
        # --- trigger and refill (start of year, before the decision)
        if trig in ("balance-real", "balance-nominal"):
            meas = P if trig == "balance-real" else P * cpi
            triggered = bal_peak is not None and meas < (1 - DROP) * bal_peak
            at_peak = bal_peak is None or meas >= bal_peak
        elif trig == "index-nominal":
            earlier = max(index[yy] for yy in range(index_first, y))
            triggered = index[y] < (1 - DROP) * earlier
            at_peak = index[y] >= earlier
        else:
            triggered, at_peak = False, False
        target_buf = size * (F if buf["unit"] == "floor" or basePrev is None else basePrev)
        refill = 0.0
        if at_peak and k > 0 and B < target_buf and size > 0:
            refill = min(target_buf - B, P)
            P -= refill
            B += refill
        if trig in ("balance-real", "balance-nominal"):
            meas = P if trig == "balance-real" else P * cpi
            bal_peak = meas if bal_peak is None else max(bal_peak, meas)
        # --- the rule's decision
        P_rule = P + B if buf["mode"] == "counted" else P
        capeU, capeE, signal = R._valuation(plan, m)
        in_dd = peak is not None and P_rule <= (1.0 - dd) * peak
        d = R.decide({
            "P": P_rule, "H": R.years_left(H0, k), "capeUS": capeU, "capeEx": capeE, "wUS": wUS, "s": s,
            "rBond": plan["rBond"], "fee": plan["fee"], "override": plan.get("returnOverride"),
            "signal": signal, "income": plan["income"], "oneOff": plan["oneOff"], "k": k, "F": F,
            "tilt": plan["tilt"], "baseGrowth": plan["baseGrowth"], "baseCapShare": plan["baseCapShare"],
            "shock": plan["shock"], "collar": plan["collar"], "guardrails": plan["guardrails"],
            "basePrev": basePrev, "spendPrev": spendPrev, "retPrev": retPrev, "retPrev2": retPrev2,
            "inDrawdown": in_dd,
        })
        inc, one = R.at(plan["income"], k), R.at(plan["oneOff"], k)
        need = d["spend"] - inc - one
        # --- pay: buffer first when triggered; buffer as last resort otherwise
        from_buf = from_port = 0.0
        if need <= 0:
            from_port = need                           # surplus goes to the portfolio
        else:
            if triggered:
                from_buf = min(need, B)
            from_port = min(need - from_buf, P)
            rest = need - from_buf - from_port
            if rest > 0:
                extra = min(rest, B - from_buf)
                from_buf += extra
        withdrawal = from_buf + from_port
        shortfall = need - withdrawal if need > 0 else 0.0
        spendActual = d["spend"] - shortfall
        failed = spendActual < F - R.MONEY_EPS
        realReturn = (s * (wUS * m["rUS"] + wEx * m["rEx"]) + (1.0 - s) * m["rBond"]
                      - plan["fee"] - plan["haircut"])
        nominalReturn = (1.0 + realReturn) * (1.0 + m["inflation"]) - 1.0
        cash_r = m["bill"] if buf["cash"] == "bill" else 0.0
        P_end = (P - from_port) * (1.0 + realReturn)
        B_end = (B - from_buf) * (1.0 + cash_r)
        rows.append({
            "year": y, "age": plan["age"] + k, "balance": P_rule, "invested": P, "buffer": B, "r": d["r"],
            "target": d["target"], "base": d["base"], "bonus": d["bonus"], "spend": d["spend"],
            "spendActual": spendActual, "withdrawal": withdrawal, "fromBuffer": from_buf, "refill": refill,
            "triggered": triggered, "income": inc, "status": d["status"], "realReturn": realReturn,
            "nominalReturn": nominalReturn, "endBalance": P_end + B_end, "endInvested": P_end,
            "endBuffer": B_end, "failed": failed,
        })
        # The shock rule tests the invested portfolio's return (what the statement shows).
        peak = P_rule if peak is None else max(peak, P_rule)
        retPrev2 = retPrev
        retPrev = nominalReturn if basis == "nominal" else realReturn
        basePrev, spendPrev = d["base"], d["spend"]
        P, B = P_end, B_end
        cpi *= 1.0 + m["inflation"]
    return rows


index_first = 1871


def run_buffer(plan: dict, data: dict, buf: dict, index: dict, years=None) -> dict:
    H0 = plan["horizon"]
    ys = years if years is not None else R.start_years(data, H0)
    return {y: simulate_buffer(plan, R.historical_market(data, y, H0), buf, index) for y in ys}


def never_fails(plan, data, buf, index, ys) -> bool:
    for y in ys:
        if any(r["failed"] for r in simulate_buffer(plan, R.historical_market(data, y, plan["horizon"]), buf, index)):
            return False
    return True


def highest_floor(plan, data, buf, index, step=100.0) -> float:
    """Bisection as rule.highest_floor; the buffer follows F (size x F)."""
    ys = R.start_years(data, plan["horizon"])
    top = math.floor(R.first_year_target(plan) / step)
    ok = lambda i: never_fails({**plan, "floor": i * step}, data, buf, index, ys)  # noqa: E731
    if ok(top):
        return top * step
    lo, hi = 0, top
    while hi - lo > 1:
        mid = (lo + hi) // 2
        if ok(mid):
            lo = mid
        else:
            hi = mid
    return lo * step


def buffer_stats(paths: dict) -> dict:
    trig, used, refills, empty_when_needed, paid_share = [], [], [], 0, []
    for rows in paths.values():
        trig.append(sum(1 for r in rows if r["triggered"]))
        used.append(sum(1 for r in rows if r["fromBuffer"] > 0))
        refills.append(sum(1 for r in rows if r["refill"] > 0))
        if any(r["triggered"] and r["buffer"] <= 0.005 for r in rows):
            empty_when_needed += 1
        tot_w = sum(r["withdrawal"] for r in rows if r["withdrawal"] > 0)
        paid_share.append(sum(r["fromBuffer"] for r in rows) / tot_w if tot_w else 0.0)
    n = len(paths)
    return {"triggerYearsPerStart": sum(trig) / n, "bufferYearsPerStart": sum(used) / n,
            "refillsPerStart": sum(refills) / n, "startYearsBufferEmptyWhenTriggered": empty_when_needed,
            "bufferShareOfWithdrawals": sum(paid_share) / n,
            "medianEndBuffer": R.percentile([rows[-1]["endBuffer"] for rows in paths.values()], 0.5)}


def one_case(args):
    name, age, ss, hc, with_floor = args
    data = R.load_returns()
    idx = stock_index(data)
    buf = {**BASE, **VARIANTS[name]}
    plan = Hn.make_brief_plan(age=age, ss=ss, fee=FEE, haircut=hc)
    paths = run_buffer(plan, data, buf, idx)
    m = Hn.measures(paths, plan)
    m.update(buffer_stats(paths))
    if with_floor:
        m["highestFloor"] = highest_floor(plan, data, buf, idx)
    m.update({"variant": name, "age": age, "ss": ss, "haircut": hc})
    return m


def check_identity() -> None:
    data = R.load_returns()
    idx = stock_index(data)
    n = 0
    for age in (40, 65):
        for ss in (True, False):
            for hc in (0.0, 0.02):
                plan = Hn.make_brief_plan(age=age, ss=ss, fee=FEE, haircut=hc)
                ref = R.run_historical(plan, data)
                for trig in ("balance-real", "index-nominal", "never"):
                    got = run_buffer(plan, data, {**BASE, "trigger": trig}, idx)
                    for y in ref:
                        for a, b in zip(ref[y], got[y]):
                            for key in ("spendActual", "endBalance", "withdrawal", "base", "status", "failed"):
                                va, vb = a[key], b[key]
                                assert (va == vb) if isinstance(va, (str, bool)) else abs(va - vb) < 1e-6, (age, ss, hc, trig, y, key, va, vb)
                            n += 1
    print(f"identity check: size 0 reproduces rule.simulate_combined on {n} rows")


def money(x):
    return f"${x:,.0f}"


def table(rows, with_floor):
    head = ["Variant", "Fail", "Touch (yrs)", "Lowest", "Life p10", "Life med", "Dec1 p10", "Dec1 med",
            "Cut max", "Cut p90", "Mean |chg|", "End med", "Trig/Used/Refill per start", "Buf share", "Empty when trig"]
    if with_floor:
        head.insert(1, "Highest floor")
    L = ["| " + " | ".join(head) + " |", "|" + " --- |" * len(head)]
    for m in rows:
        c = [m["variant"], str(m["failed"]), f"{m['touchedFloor']} ({m['floorYears']})", money(m["lowestSpend"]),
             money(m["lifetimeP10"]), money(m["lifetimeMedian"]), money(m["firstDecadeP10"]),
             money(m["firstDecadeMedian"]), f"{m['worstCut']:.1%}", f"{m['cutP90']:.1%}", f"{m['meanAbsChange']:.1%}",
             money(m["medianEndBalance"]),
             f"{m['triggerYearsPerStart']:.1f}/{m['bufferYearsPerStart']:.1f}/{m['refillsPerStart']:.1f}",
             f"{m['bufferShareOfWithdrawals']:.1%}", str(m["startYearsBufferEmptyWhenTriggered"])]
        if with_floor:
            c.insert(1, money(m["highestFloor"]))
        L.append("| " + " | ".join(c) + " |")
    return "\n".join(L)


def summary_tables(results, with_floor) -> str:
    """Tables 2 and 3 of docs/research/b4-cash-buffer.md."""
    g = lambda a, s, h, v: next(m for m in results if m["age"] == a and m["ss"] == s and m["haircut"] == h and m["variant"] == v)  # noqa: E731
    sits = [(a, s, h) for a in AGES for s in (True, False) for h in HAIRCUTS]
    L = []
    if with_floor:
        vs = ["none", "2y (brief)", "5y", "2y nominal balance", "2y index", "2y never spent", "2y outside"]
        L += ["## Summary: highest floor (failing start years)", "| Age | SS | Haircut | " + " | ".join(vs) + " |",
              "|" + " --- |" * (3 + len(vs))]
        for a, s, h in sits:
            L.append(f"| {a} | {'on' if s else 'off'} | {h * 100:.0f} | " + " | ".join(
                f"{money(g(a, s, h, v)['highestFloor'])} ({g(a, s, h, v)['failed']})" for v in vs) + " |")
        L.append("")
    L += ["## Summary: change against no buffer over the 18 situations",
          "| Variant | Highest floor (range, median) | Failing start years | Life p10 | Life median | Largest cut, points (where neither ran out) |",
          "| --- | --- | --- | --- | --- | --- |"]
    for v in VARIANTS:
        if v == "none":
            continue
        dh, df, dp, dm, dc = [], [], [], [], []
        for a, s, h in sits:
            n, m = g(a, s, h, "none"), g(a, s, h, v)
            if with_floor:
                dh.append(m["highestFloor"] - n["highestFloor"])
            df.append(m["failed"] - n["failed"])
            dp.append(m["lifetimeP10"] / n["lifetimeP10"] - 1)
            dm.append(m["lifetimeMedian"] / n["lifetimeMedian"] - 1)
            if n["worstCut"] < 0.999 and m["worstCut"] < 0.999:
                dc.append((m["worstCut"] - n["worstCut"]) * 100)
        hf = f"{min(dh):+,.0f} to {max(dh):+,.0f}, {sorted(dh)[len(dh) // 2]:+,.0f}" if dh else "not run"
        L.append(f"| {v} | {hf} | fewer in {sum(x < 0 for x in df)}, more in {sum(x > 0 for x in df)} | "
                 f"{min(dp):+.1%} to {max(dp):+.1%} | {min(dm):+.1%} to {max(dm):+.1%} | {min(dc):+.1f} to {max(dc):+.1f} |")
    return "\n".join(L)


def timing_facts() -> str:
    """When the buffer is used, and three named start years (b4-cash-buffer.md, "Why it does so little")."""
    data = R.load_returns()
    idx = stock_index(data)
    L = ["## Timing (SS on, haircut 0)"]
    for age in (40, 65):
        plan = Hn.make_brief_plan(age=age, fee=FEE)
        for name in ("2y (brief)", "2y nominal balance", "2y index"):
            p = run_buffer(plan, data, {**BASE, **VARIANTS[name]}, idx)
            first = sorted(next((r["age"] - age for r in rows if r["fromBuffer"] > 0), 999) for rows in p.values())
            held = sum(sum(1 for r in rows if r["buffer"] > 1) / len(rows) for rows in p.values()) / len(p)
            by_dec = {}
            for rows in p.values():
                for r in rows:
                    by_dec.setdefault((r["age"] - age) // 10, []).append(r["triggered"])
            L.append(f"age {age}, {name}: median first use in year {first[len(first) // 2]}, buffer holds money in "
                     f"{held:.0%} of years, trigger on by decade of the plan "
                     + ", ".join(f"{sum(v) / len(v):.0%}" for _, v in sorted(by_dec.items())))
    plan = Hn.make_brief_plan(age=65, fee=FEE)
    for y in (1929, 1966, 1973):
        for name in ("none", "2y (brief)", "2y index"):
            rows = run_buffer(plan, data, {**BASE, **VARIANTS[name]}, idx, [y])[y]
            sp = [r["spendActual"] for r in rows]
            L.append(f"age 65, start {y}, {name}: lifetime average {money(sum(sp) / len(sp))}, lowest {money(min(sp))}, "
                     f"buffer paid in {[r['year'] for r in rows if r['fromBuffer'] > 0]}")
    return "\n".join(L)


def main(argv):
    ap = argparse.ArgumentParser()
    ap.add_argument("--quick", action="store_true")
    ap.add_argument("--check", action="store_true")
    ap.add_argument("--workers", type=int, default=4)
    a = ap.parse_args(argv)
    check_identity()
    if a.check:
        return 0
    jobs = [(v, age, ss, hc, not a.quick) for age in AGES for ss in (True, False) for hc in HAIRCUTS for v in VARIANTS]
    with ProcessPoolExecutor(max_workers=a.workers) as ex:
        results = list(ex.map(one_case, jobs))
    OUT.mkdir(parents=True, exist_ok=True)
    (OUT / "b4-buffer.json").write_text(json.dumps({"base": BASE, "variants": VARIANTS, "results": results}, indent=1))
    L = ["# B4 cash buffer: research/partb/b4_buffer.py output", ""]
    for age in AGES:
        for ss in (True, False):
            for hc in HAIRCUTS:
                rows = [m for m in results if m["age"] == age and m["ss"] == ss and m["haircut"] == hc]
                L.append(f"## Age {age}, SS {'on' if ss else 'off'}, haircut {hc:.0%}, fee 0.10% (windows {rows[0]['windows']})")
                L.append(table(rows, not a.quick))
                L.append("")
    L.append(summary_tables(results, not a.quick))
    L.append("")
    L.append(timing_facts())
    txt = "\n".join(L)
    (OUT / "b4-buffer.txt").write_text(txt)
    print(txt)
    return 0


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
