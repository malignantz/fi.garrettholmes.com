"""Reference implementation of docs/spec/rule-v1.md (the combined rule) and of the comparison rules
in docs/research/comparison-rules.md.

Pure functions on plain floats, lists and dicts (no pandas, no numpy), so it reads line for line
against the TypeScript engine in src/engine/. Section numbers in comments refer to rule-v1.md.

Market data always comes from src/data/returns.json (the rounded file), never from the raw sources,
so both implementations see identical numbers.

Plan inputs use the key names of docs/spec/data-format.md (`inputs` of a reference case). See
`default_plan()` for every key and its default. Keys this module adds beyond data-format.md, all
optional and all defaulting to the spec's behaviour (rule version 1.3.0):
    shock.variant         "graduated" (default when shock.enabled) | "cliff" | "half" | "cliff-drawdown" | "off"
    shock.gradStart       graduated: fall at which the bonus starts to shrink (0.10)
    shock.halfShare       half: share of the bonus paid after a fall >= bunker (0.5)
    shock.drawdown        cliff-drawdown: required fall below the earlier peak balance (0.20)
    valuationSignal       "us" (spec, US CAPE for both halves) | "blended" | "none" (rStock = 0.045)
    january               {"basePrev", "retPrev", "retPrev2", "spendPrev", "peak"}: last-year values
                          for year 0 (January mode, section 10)
    youngerAge            VPW only: the younger person's age now when there are two people (default `age`)
    collar.limitToAvailable  True (spec 1.1.0): the limit on cuts never holds spending above the money
                          available this year (P + income + one-off). False gives the collar as research
                          B5 tested it (rule 1.0.0's text); research use only, the engine has no such switch
"""

from __future__ import annotations

import copy
import json
import math
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
RETURNS_JSON = ROOT / "src" / "data" / "returns.json"

RULE_VERSION = "1.3.0"  # docs/spec/rule-v1.md; must equal RULE_VERSION in src/engine/VERSION.ts

MONEY_EPS = 0.005  # half a cent, sections 9 and 12
R_EPS = 1e-9       # section 3: |r| < 1e-9 is the r = 0 limit
ASSUMED_INFLATION = 0.025  # section 5: how fast prices are assumed to rise, for income that does not rise with them


# ---------------------------------------------------------------------------------------------
# Data
# ---------------------------------------------------------------------------------------------

def load_returns(path: str | Path = RETURNS_JSON) -> dict:
    """Load returns.json and index it by calendar year: data["usStock"][1929] etc."""
    with open(path) as f:
        raw = json.load(f)
    first, last = raw["firstYear"], raw["lastYear"]
    out = {"firstYear": first, "lastYear": last, "meta": raw["meta"]}
    for key in ("usStock", "exUsStock", "usBond", "bill", "inflation", "capeUS", "valuationEx"):
        if key in raw:
            arr = raw[key]
            assert len(arr) == last - first + 1, key
            out[key] = {first + i: v for i, v in enumerate(arr)}
    return out


# ---------------------------------------------------------------------------------------------
# Plan inputs
# ---------------------------------------------------------------------------------------------

def default_plan(**overrides) -> dict:
    """The site's default plan (rule-v1.md section 16: fee 0.10%, shock rule off and `graduated`
    when switched on, limit on cuts on at 25% with no cap on rises), with no Social Security and the
    reference CAPE values 39.8 / 21.5. Rule 1.0.0's defaults are the same with collar={"enabled": False}.

    Pass keyword overrides; nested dicts (shock, collar, guardrails) are merged key by key.
    `income` and `oneOff` default to zero arrays of length horizon + 10.
    """
    plan = {
        "rule": "combined",
        "ruleParams": {},
        "portfolio": 1_000_000.0,
        "age": 40,
        "horizon": 60,
        "capeUS": 39.8,
        "capeEx": 21.5,
        "wUS": 0.6,
        "stockShare": 1.0,
        "rBond": 0.02,
        "fee": 0.001,
        "haircut": 0.0,
        "returnOverride": None,
        "income": None,
        "oneOff": None,
        "floor": 30_000.0,
        "tilt": 1.0,
        "baseGrowth": 0.0,
        "baseCapShare": 2.0 / 3.0,
        "shock": {"enabled": False, "bunker": 0.2, "deep": 0.3, "recoveryShare": 0.5,
                  "basis": "nominal", "variant": "graduated"},
        # Section 6 (rule 1.1.0): a limit on cuts of 25%, no cap on rises (None = no limit that side).
        "collar": {"enabled": True, "maxCut": 0.25, "maxRaise": None},
        "guardrails": {"enabled": False, "upper": 1.25, "lower": 0.8, "cut": 0.1, "raise": 0.15},
    }
    for k, v in overrides.items():
        if isinstance(v, dict) and isinstance(plan.get(k), dict):
            plan[k] = {**plan[k], **v}
        else:
            plan[k] = v
    n = plan["horizon"] + 10
    if plan["income"] is None:
        plan["income"] = [0.0] * n
    if plan["oneOff"] is None:
        plan["oneOff"] = [0.0] * n
    return plan


def income_stream(age: int, n: int, amount: float, start_age: int, end_age: int | None = None,
                  counted_share: float = 1.0) -> list[float]:
    """Section 5: one recurring stream as a year-indexed array of length n (j = 0 .. n-1)."""
    out = []
    for j in range(n):
        a = age + j
        pays = start_age <= a and (end_age is None or a < end_age)
        out.append(amount * counted_share if pays else 0.0)
    return out


def social_security(age: int, n: int, monthly: float = 1800.0, claim_age: int = 67,
                    counted_share: float = 0.8) -> list[float]:
    """Section 5: Social Security as a for-life stream, 12 * monthly * counted share."""
    return income_stream(age, n, 12.0 * monthly, claim_age, None, counted_share)


def add_arrays(*arrays: list[float]) -> list[float]:
    n = max(len(a) for a in arrays)
    return [sum(a[j] if j < len(a) else 0.0 for a in arrays) for j in range(n)]


def at(arr: list[float], j: int) -> float:
    """Missing entries are 0 (data-format.md)."""
    return arr[j] if 0 <= j < len(arr) else 0.0


def stock_share(plan: dict, k: int) -> float:
    """Section 10: s in year k; a number, or an array of `horizon` numbers (glide)."""
    s = plan["stockShare"]
    if isinstance(s, (list, tuple)):
        return float(s[k]) if k < len(s) else float(s[-1])
    return float(s)


def glide(age: int, horizon: int, points: list[tuple[int, float]]) -> list[float]:
    """Stock-share array from (age, share) points: flat before the first and after the last,
    straight lines in between. Example: [(60, 1.0), (75, 0.7)]."""
    out = []
    for k in range(horizon):
        a = age + k
        if a <= points[0][0]:
            out.append(points[0][1])
        elif a >= points[-1][0]:
            out.append(points[-1][1])
        else:
            for (a0, s0), (a1, s1) in zip(points, points[1:]):
                if a0 <= a <= a1:
                    out.append(s0 + (s1 - s0) * (a - a0) / (a1 - a0))
                    break
    return out


# ---------------------------------------------------------------------------------------------
# Components of the combined rule (each a pure function, section 14)
# ---------------------------------------------------------------------------------------------

def clamp(x: float, lo: float, hi: float) -> float:
    return min(max(x, lo), hi)


def assumed_return(capeUS: float, capeEx: float, wUS: float, s: float, rBond: float, fee: float,
                   override: float | None = None, signal: str = "us") -> dict:
    """Section 3. Returns every intermediate so tests can check them."""
    wEx = 1.0 - wUS
    if override is not None:
        ey = rVal = rStock = None
        rGross = override
    else:
        if signal == "none":
            ey = rVal = None
            rStock = 0.045
        else:
            ey = wUS / capeUS + wEx / capeEx
            rVal = clamp(0.0175 + 0.5 * ey, 0.03, 0.07)
            rStock = (0.045 + rVal) / 2.0
        rGross = s * rStock + (1.0 - s) * rBond
    r = rGross - fee
    return {"ey": ey, "rVal": rVal, "rStock": rStock, "rGross": rGross, "r": r}


def years_left(H0: int, k: int) -> int:
    """Section 4: H in simulated year k."""
    return max(H0 - k, 10)


def annuity_factor(r: float, H: int) -> float:
    """Section 6: start-of-year annuity payment per dollar of wealth."""
    if abs(r) < R_EPS:
        return 1.0 / H
    return r / ((1.0 - (1.0 + r) ** (-H)) * (1.0 + r))


def present_value(r: float, H: int, income: list[float], oneOff: list[float], k: int) -> float:
    """Section 5: PV at the start of year k over j = 0 .. H-1; year j = 0 is not discounted."""
    pv = 0.0
    undiscounted = abs(r) < R_EPS
    for j in range(H):
        amt = at(income, k + j) + at(oneOff, k + j)
        pv += amt if undiscounted else amt / (1.0 + r) ** j
    return pv


def nominal_pv(r: float, g: float, H: int, nominal: list[float] | None, k: int, level: float) -> float:
    """Section 5: PV at the start of year k of income that does not rise with inflation. `level` is the
    price level at the start of year k (1 today); prices are assumed to rise g a year from there."""
    if not nominal:
        return 0.0
    return present_value((1.0 + r) * (1.0 + g) - 1.0, H, nominal, [], k) / level


ARRIVAL_EPS = 1e-6  # section 6: a shorter span counts only when its payment is lower by more than this


def arrival_limit(P: float, r: float, g: float, H: int, income: list[float], oneOff: list[float],
                  nominal: list[float] | None, k: int, level: float, plain: float) -> dict | None:
    """Section 6 (rule 1.3.0): money that has not arrived cannot be spent. For m = 1 .. H-1, W_m = max(P + the
    present value of years 0 .. m-1, 0) spread over m years gives t_m. Returns the span with the lowest t_m
    below `plain`, the payment over all H years, or None. Every m is tested here; the TypeScript engine tests
    only the years in which money arrives, which gives the same answer."""
    rn = (1.0 + r) * (1.0 + g) - 1.0
    best, limit, w = plain, None, P
    for m in range(1, H):
        j = m - 1
        x = at(income, k + j) + at(oneOff, k + j)
        n = at(nominal or [], k + j)
        w += x if abs(r) < R_EPS else x / (1.0 + r) ** j
        w += (n if abs(rn) < R_EPS else n / (1.0 + rn) ** j) / level
        factor = annuity_factor(r, m)
        t = max(w, 0.0) * factor
        if t < best - ARRIVAL_EPS:
            best, limit = t, {"years": m, "wealth": max(w, 0.0), "factor": factor}
    return limit


def real_income(plan: dict, k: int, level: float) -> float:
    """Section 5: income received in year k in today's dollars, fixed-dollar income included."""
    return at(plan["income"], k) + at(plan.get("incomeNominal") or [], k) / level


def next_level(plan: dict, m: dict, level: float) -> float:
    """Section 5: the price level a year later: that year's inflation, or the assumed rate on the
    fixed-return path."""
    g = plan.get("assumedInflation", ASSUMED_INFLATION) if m.get("fixed") else m["inflation"]
    return level * (1.0 + g)


def collar_floor(spendPrev: float | None, collar: dict, available: float | None = None) -> float | None:
    """Section 6: the lowest total the limit on cuts allows, min(spendPrev * (1 - maxCut), A), or None
    when the collar is off, has no limit on cuts, or there is no last year."""
    if not collar.get("enabled") or spendPrev is None or collar.get("maxCut") is None:
        return None
    lo = spendPrev * (1.0 - collar["maxCut"])
    if available is not None and collar.get("limitToAvailable", True):
        lo = min(lo, available)
    return lo


def apply_collar(target: float, spendPrev: float | None, collar: dict, available: float | None = None) -> float:
    """Section 6, collar c = min(max(target, min(spendPrev (1 - maxCut), A)), spendPrev (1 + maxRaise)).
    maxCut or maxRaise None: no limit on that side. `available` is A = max(P + income[k] + oneOff[k], 0)."""
    if not collar.get("enabled") or spendPrev is None:
        return target
    c = target
    lo = collar_floor(spendPrev, collar, available)
    if lo is not None:
        c = max(c, lo)
    if collar.get("maxRaise") is not None:
        c = min(c, spendPrev * (1.0 + collar["maxRaise"]))
    return c


def guardrail_input(target: float, c: float, spendPrev: float | None, collar: dict) -> float:
    """Section 6: the value the guardrails test. The collar's value when the collar is on;
    last year's spending when it is off (rule 1.0.0, spec question 1); target in a first year."""
    if collar.get("enabled") or spendPrev is None:
        return c
    return spendPrev


def apply_guardrails(target: float, c: float, spendPrev: float | None, g: dict) -> float:
    """Section 6, guardrails g. `c` is the value tested: see `guardrail_input`."""
    if not g.get("enabled") or spendPrev is None:
        return c
    if c > g["upper"] * target:
        return max(target, spendPrev * (1.0 - g["cut"]))
    if c < g["lower"] * target:
        return min(g["lower"] * target, spendPrev * (1.0 + g["raise"]))
    return c


def base_and_bonus(T: float, F: float, basePrev: float | None, growth: float = 0.0,
                   cap_share: float = 2.0 / 3.0) -> tuple[float, float]:
    """Section 7."""
    if basePrev is None:
        base = F
    elif T < basePrev:
        base = max(F, T)
    else:
        base = max(F, basePrev, min(basePrev * (1.0 + growth), cap_share * T))  # never below the floor
    bonus = max(T - base, 0.0)
    return base, bonus


def shock_status(shock: dict, F: float, retPrev: float | None, retPrev2: float | None,
                 in_drawdown: bool | None = None) -> tuple[str, float]:
    """Section 8 and the refinement variants of the research brief (B1).

    Returns (status, bonusShare): spend = base + bonusShare * bonus.
    The shock rule is off when the floor is off (F == 0), section 7.
    Variants:
      graduated       default when on: share falls linearly from 1 at a fall of gradStart to 0 at a
                      fall of deep; recovery share the year after a fall >= deep
      cliff           all or nothing: share 0 after a fall >= bunker; recovery share after deep
      half            share halfShare after a fall >= bunker, 0 after a fall >= deep; recovery after deep
      cliff-drawdown  cliff, applied only when in_drawdown (balance >= drawdown below earlier peak)
      off             always normal
    When both a fall rule and a recovery apply, the smaller share wins (for cliff this is exactly
    the spec's "a new shock takes precedence over a recovery year").
    """
    variant = shock.get("variant", "graduated")
    if not shock.get("enabled") or variant == "off" or F <= 0:
        return "normal", 1.0
    if variant == "cliff-drawdown" and not in_drawdown:
        return "normal", 1.0
    bunker, deep, rec = shock["bunker"], shock["deep"], shock["recoveryShare"]
    fall_share = 1.0
    if retPrev is not None:
        fall = -retPrev
        if variant in ("cliff", "cliff-drawdown"):
            if fall >= bunker:
                fall_share = 0.0
        elif variant == "graduated":
            lo = shock.get("gradStart", 0.10)
            if fall >= deep:
                fall_share = 0.0
            elif fall > lo:
                fall_share = 1.0 - (fall - lo) / (deep - lo)
        elif variant == "half":
            if fall >= deep:
                fall_share = 0.0
            elif fall >= bunker:
                fall_share = shock.get("halfShare", 0.5)
        else:
            raise ValueError(f"unknown shock variant {variant}")
    rec_share = 1.0
    if retPrev2 is not None and -retPrev2 >= deep:
        rec_share = rec
    if fall_share < 1.0 and fall_share <= rec_share:
        return "shock", fall_share
    if rec_share < 1.0:
        return "recovery", rec_share
    return "normal", 1.0


def decide(ctx: dict) -> dict:
    """One year's decision, sections 3-8.

    ctx keys: P, H, capeUS, capeEx, wUS, s, rBond, fee, override, signal, income, oneOff, k,
    F, tilt, baseGrowth, baseCapShare, shock, collar, guardrails, basePrev, spendPrev,
    retPrev, retPrev2, inDrawdown; optional incomeNominal, assumedInflation, level (price level).
    """
    ret = assumed_return(ctx["capeUS"], ctx["capeEx"], ctx["wUS"], ctx["s"], ctx["rBond"], ctx["fee"],
                         ctx.get("override"), ctx.get("signal", "us"))
    r = ret["r"]
    H = ctx["H"]
    level = ctx.get("level", 1.0)
    pv = present_value(r, H, ctx["income"], ctx["oneOff"], ctx["k"])
    infl = ctx.get("assumedInflation", ASSUMED_INFLATION)
    pv += nominal_pv(r, infl, H, ctx.get("incomeNominal"), ctx["k"], level)
    W = max(ctx["P"] + pv, 0.0)
    factor = annuity_factor(r, H)
    spendPrev = ctx.get("spendPrev")
    available = max(ctx["P"] + real_income(ctx, ctx["k"], level) + at(ctx["oneOff"], ctx["k"]), 0.0)
    arrival = arrival_limit(ctx["P"], r, infl, H, ctx["income"], ctx["oneOff"], ctx.get("incomeNominal"), ctx["k"],
                            level, W * factor)
    asked = (arrival["wealth"] * arrival["factor"] if arrival else W * factor) * ctx["tilt"]
    target = min(asked, available)
    c = apply_collar(target, spendPrev, ctx["collar"], available)
    g = ctx["guardrails"]
    T = apply_guardrails(target, guardrail_input(target, c, spendPrev, ctx["collar"]), spendPrev, g) if g.get("enabled") else c
    F = ctx["F"]
    base, bonus = base_and_bonus(T, F, ctx.get("basePrev"), ctx["baseGrowth"], ctx["baseCapShare"])
    status, share = shock_status(ctx["shock"], F, ctx.get("retPrev"), ctx.get("retPrev2"), ctx.get("inDrawdown"))
    spend = base + share * bonus
    return {**ret, "H": H, "pv": pv, "W": W, "factor": factor, "arrival": arrival, "target": target, "T": T,
            "base": base, "bonus": bonus, "status": status, "bonusShare": share, "spend": spend}


def this_year(inputs: dict) -> dict:
    """The site's "this year" answer: a single decision (k = 0) plus the withdrawal (section 9).

    inputs: as a reference case's inputs, with `horizon` = years left as entered (H = max(horizon, 10)),
    `stockShare` a number, and optional basePrev, spendPrev, retPrev, retPrev2, peak.
    """
    p = inputs
    P = p["portfolio"]
    peak = p.get("peak")
    in_dd = None
    if peak is not None:
        in_dd = P <= (1.0 - p["shock"].get("drawdown", 0.20)) * peak
    ctx = {
        "P": P, "H": max(p["horizon"], 10), "capeUS": p["capeUS"], "capeEx": p["capeEx"], "wUS": p["wUS"],
        "s": stock_share(p, 0), "rBond": p["rBond"], "fee": p["fee"], "override": p.get("returnOverride"),
        "signal": p.get("valuationSignal", "us"), "income": p["income"], "oneOff": p["oneOff"], "k": 0,
        "F": p["floor"], "tilt": p["tilt"], "baseGrowth": p["baseGrowth"], "baseCapShare": p["baseCapShare"],
        "shock": p["shock"], "collar": p["collar"], "guardrails": p["guardrails"],
        "basePrev": p.get("basePrev"), "spendPrev": p.get("spendPrev"),
        "retPrev": p.get("retPrev"), "retPrev2": p.get("retPrev2"), "inDrawdown": in_dd,
        "incomeNominal": p.get("incomeNominal"), "assumedInflation": p.get("assumedInflation", ASSUMED_INFLATION),
    }
    d = decide(ctx)
    need = d["spend"] - real_income(p, 0, 1.0) - at(p["oneOff"], 0)
    d["withdrawal"] = min(need, P)
    return d


# ---------------------------------------------------------------------------------------------
# Market paths
# ---------------------------------------------------------------------------------------------

def historical_market(data: dict, y0: int, n: int) -> list[dict]:
    """Per-year market inputs for start year y0 (section 10). Partial windows are cut short."""
    out = []
    for k in range(n):
        y = y0 + k
        if y > data["lastYear"]:
            break
        cape = data["capeUS"][y]
        if cape is None:
            raise ValueError(f"no CAPE for {y}; start years begin in 1881")
        out.append({"year": y, "rUS": data["usStock"][y], "rEx": data["exUsStock"][y],
                    "rBond": data["usBond"][y], "bill": data["bill"][y], "inflation": data["inflation"][y],
                    "capeUS": cape, "capeEx": cape,
                    "valuationEx": data.get("valuationEx", {}).get(y)})
    return out


def fixed_market(plan: dict) -> list[dict]:
    """Section 10 fixed-return path: real return = r each year, today's CAPE, no inflation."""
    return [{"year": None, "fixed": True, "capeUS": plan["capeUS"], "capeEx": plan["capeEx"],
             "inflation": 0.0} for _ in range(plan["horizon"])]


def start_years(data: dict, H0: int, first: int = 1881) -> list[int]:
    """Section 10: full windows only, 1881 .. lastYear - H0 + 1."""
    return list(range(first, data["lastYear"] - H0 + 2))


# ---------------------------------------------------------------------------------------------
# Simulation of the combined rule (sections 9 and 10)
# ---------------------------------------------------------------------------------------------

def _valuation(plan: dict, m: dict) -> tuple[float, float, str]:
    signal = plan.get("valuationSignal", "us")
    if m.get("fixed"):
        return m["capeUS"], m["capeEx"], signal
    if signal == "blended":
        if m.get("valuationEx") is None:
            raise ValueError("blended signal needs valuationEx in returns.json")
        return m["capeUS"], m["valuationEx"], signal
    return m["capeUS"], m["capeEx"], signal


def simulate_combined(plan: dict, market: list[dict], y0: int | None = None) -> list[dict]:
    """Run the combined rule over one market path. Returns one row per year (section 12)."""
    H0 = plan["horizon"]
    F = plan["floor"]
    wUS = plan["wUS"]
    wEx = 1.0 - wUS
    jan = plan.get("january") or {}
    basePrev = jan.get("basePrev")
    spendPrev = jan.get("spendPrev")
    retPrev = jan.get("retPrev")
    retPrev2 = jan.get("retPrev2")
    peak = jan.get("peak")
    dd = plan["shock"].get("drawdown", 0.20)
    basis = plan["shock"].get("basis", "nominal")
    P = plan["portfolio"]
    level = 1.0
    rows = []
    for k, m in enumerate(market):
        s = stock_share(plan, k)
        capeU, capeE, signal = _valuation(plan, m)
        in_dd = peak is not None and P <= (1.0 - dd) * peak
        d = decide({
            "P": P, "H": years_left(H0, k), "capeUS": capeU, "capeEx": capeE, "wUS": wUS, "s": s,
            "rBond": plan["rBond"], "fee": plan["fee"], "override": plan.get("returnOverride"),
            "signal": signal, "income": plan["income"], "oneOff": plan["oneOff"], "k": k, "F": F,
            "tilt": plan["tilt"], "baseGrowth": plan["baseGrowth"], "baseCapShare": plan["baseCapShare"],
            "shock": plan["shock"], "collar": plan["collar"], "guardrails": plan["guardrails"],
            "basePrev": basePrev, "spendPrev": spendPrev, "retPrev": retPrev, "retPrev2": retPrev2,
            "inDrawdown": in_dd, "incomeNominal": plan.get("incomeNominal"),
            "assumedInflation": plan.get("assumedInflation", ASSUMED_INFLATION), "level": level,
        })
        inc = real_income(plan, k, level)
        one = at(plan["oneOff"], k)
        need = d["spend"] - inc - one
        withdrawal = min(need, P)
        unpaid = need - withdrawal
        shortfall = min(unpaid, d["spend"])  # section 9: an unpaid cost beyond spending is not spending
        spendActual = d["spend"] - shortfall
        failed = spendActual < F - MONEY_EPS
        ranOut = unpaid > MONEY_EPS
        if m.get("fixed"):
            realReturn = d["r"]
        else:
            realReturn = (s * (wUS * m["rUS"] + wEx * m["rEx"]) + (1.0 - s) * m["rBond"]
                          - plan["fee"] - plan["haircut"])
        nominalReturn = (1.0 + realReturn) * (1.0 + m["inflation"]) - 1.0
        endBalance = (P - withdrawal) * (1.0 + realReturn)
        rows.append({
            "year": m["year"], "age": plan["age"] + k, "balance": P, "r": d["r"], "H": d["H"], "pv": d["pv"],
            "target": d["target"], "base": d["base"], "bonus": d["bonus"], "spend": d["spend"],
            "spendActual": spendActual, "withdrawal": withdrawal, "income": inc, "oneOff": one,
            "status": d["status"], "realReturn": realReturn, "nominalReturn": nominalReturn,
            "endBalance": endBalance, "failed": failed, "ranOut": ranOut,
        })
        # carry state into next year
        peak = P if peak is None else max(peak, P)
        retPrev2 = retPrev
        retPrev = nominalReturn if basis == "nominal" else realReturn
        basePrev = d["base"]
        spendPrev = d["spend"]
        level = next_level(plan, m, level)
        P = endBalance
    return rows


# ---------------------------------------------------------------------------------------------
# Comparison rules (section 11, docs/research/comparison-rules.md)
# ---------------------------------------------------------------------------------------------

COMPARISON_DEFAULTS = {
    "fixed": {"rate": 0.04},
    "vanguard": {"rate": 0.04, "ceiling": 0.05, "floor": 0.025},
    "gk": {"rate": 0.04, "upper": 1.2, "lower": 0.8, "cut": 0.10, "raise": 0.10, "inflationCap": None,
           "noCutFinalYears": 15},
    "vpw": {"stockGrowth": 0.05, "bondGrowth": 0.019, "toAge": 100, "maxRate": 0.10},
}


def _ratio(w: float, P: float) -> float:
    return w / P if P > 0 else math.inf


def comparison_step(rule: str, prm: dict, ctx: dict, state: dict) -> tuple[float, dict]:
    """Scheduled withdrawal w for year k. ctx: k, H0, P, s, age (VPW: younger person's age in year k),
    infl (last year's), nomRet (last year's).
    state: rule state carried between years (wPrev = last scheduled withdrawal, P0, iwr)."""
    k, P = ctx["k"], ctx["P"]
    if rule == "fixed":
        if k == 0:
            state = {"w0": prm["rate"] * P}
        return state["w0"], state
    if rule == "vanguard":
        if k == 0:
            w = prm["rate"] * P
        else:
            wPrev = state["wPrev"]
            w = clamp(prm["rate"] * P, wPrev * (1.0 - prm["floor"]), wPrev * (1.0 + prm["ceiling"]))
        return w, {"wPrev": w}
    if rule == "gk":
        if k == 0:
            w = prm["rate"] * P
            return w, {"wPrev": w, "iwr": prm["rate"]}
        wPrev, iwr = state["wPrev"], state["iwr"]
        infl, nomRet = ctx["infl"], ctx["nomRet"]
        # 1. withdrawal rule: the nominal amount follows inflation up or down; the rise is capped
        #    only when inflationCap is a number (Guyton 2004); no rise after a losing year if the
        #    withdrawal rate would be above its starting level.
        cap = prm.get("inflationCap")
        adj = infl if cap is None else min(infl, cap)
        candidate = wPrev * (1.0 + adj) / (1.0 + infl)
        freeze = nomRet < 0 and adj > 0 and _ratio(candidate, P) > iwr
        w = wPrev / (1.0 + infl) if freeze else candidate
        remaining = ctx["H0"] - k  # 2. capital preservation skipped when H0 - k <= noCutFinalYears
        if remaining > prm["noCutFinalYears"] and _ratio(w, P) > prm["upper"] * iwr:
            w = w * (1.0 - prm["cut"])
        elif _ratio(w, P) < prm["lower"] * iwr:
            w = w * (1.0 + prm["raise"])
        return w, {"wPrev": w, "iwr": iwr}
    if rule == "vpw":
        # Bogleheads worksheet v2.9: payment worked out to toAge from the (younger person's) age,
        # whatever the plan-to age, and the yearly percentage capped at maxRate.
        s = ctx["s"]
        g = s * prm["stockGrowth"] + (1.0 - s) * prm["bondGrowth"]
        n = max(prm["toAge"] - ctx["age"], 1)
        rate = 1.0 / n if g == 0 else g / ((1.0 - (1.0 + g) ** (-n)) * (1.0 + g))
        w = P * min(rate, prm["maxRate"])
        return w, state
    raise ValueError(f"unknown rule {rule}")


def simulate_comparison(plan: dict, market: list[dict]) -> list[dict]:
    """Section 11 harness for fixed / vanguard / gk / vpw."""
    rule = plan["rule"]
    prm = {**COMPARISON_DEFAULTS[rule], **(plan.get("ruleParams") or {})}
    H0 = plan["horizon"]
    wUS = plan["wUS"]
    wEx = 1.0 - wUS
    P = plan["portfolio"]
    state: dict = {}
    infl_prev = nom_prev = None
    level = 1.0
    vpw_age = plan.get("youngerAge", plan["age"])  # VPW uses the younger person's age
    rows = []
    for k, m in enumerate(market):
        s = stock_share(plan, k)
        if m.get("fixed"):
            capeU, capeE, signal = _valuation(plan, m)
            ret = assumed_return(capeU, capeE, wUS, s, plan["rBond"], plan["fee"],
                                 plan.get("returnOverride"), signal)
            realReturn = ret["r"]
        else:
            realReturn = (s * (wUS * m["rUS"] + wEx * m["rEx"]) + (1.0 - s) * m["rBond"]
                          - plan["fee"] - plan["haircut"])
        nominalReturn = (1.0 + realReturn) * (1.0 + m["inflation"]) - 1.0
        sched, state = comparison_step(rule, prm, {"k": k, "H0": H0, "P": P, "s": s, "infl": infl_prev,
                                                   "nomRet": nom_prev, "age": vpw_age + k}, state)
        inc = real_income(plan, k, level)
        one = at(plan["oneOff"], k)
        available = max(P + one, 0.0)
        w = min(sched, available)
        failed = w < sched - MONEY_EPS
        spend = w + inc
        endBalance = max(P - w + one, 0.0) * (1.0 + realReturn)
        rows.append({
            "year": m["year"], "age": plan["age"] + k, "balance": P, "scheduled": sched, "withdrawal": w,
            "income": inc, "oneOff": one, "spend": spend, "spendActual": spend, "status": "normal",
            "realReturn": realReturn, "nominalReturn": nominalReturn, "endBalance": endBalance,
            "failed": failed, "ranOut": failed,
        })
        infl_prev = m["inflation"]
        nom_prev = nominalReturn
        level = next_level(plan, m, level)
        P = endBalance
    return rows


def simulate(plan: dict, market: list[dict]) -> list[dict]:
    if plan.get("rule", "combined") == "combined":
        return simulate_combined(plan, market)
    return simulate_comparison(plan, market)


def run_historical(plan: dict, data: dict, years: list[int] | None = None) -> dict[int, list[dict]]:
    """All full-window historical start years (or the given ones) -> {startYear: rows}."""
    H0 = plan["horizon"]
    ys = years if years is not None else start_years(data, H0)
    return {y0: simulate(plan, historical_market(data, y0, H0)) for y0 in ys}


def run_fixed(plan: dict) -> list[dict]:
    return simulate(plan, fixed_market(plan))


# ---------------------------------------------------------------------------------------------
# Summaries (section 12)
# ---------------------------------------------------------------------------------------------

def percentile(xs: list[float], q: float) -> float:
    """Linear interpolation between order statistics (numpy's default method). q in [0, 1]."""
    v = sorted(xs)
    n = len(v)
    if n == 1:
        return v[0]
    pos = (n - 1) * q
    lo = math.floor(pos)
    hi = min(lo + 1, n - 1)
    return v[lo] + (v[hi] - v[lo]) * (pos - lo)


def summarize(paths: dict[int, list[dict]], plan: dict) -> dict:
    """Section 12: percentiles by age, risk summary, decade averages."""
    F = plan["floor"]
    ys = sorted(paths)
    n_years = min(len(paths[y]) for y in ys)
    by_age = []
    for k in range(n_years):
        sp = [paths[y][k]["spendActual"] for y in ys]
        bal = [paths[y][k]["balance"] for y in ys]
        by_age.append({
            "age": plan["age"] + k,
            "spend": {"p10": percentile(sp, 0.1), "p50": percentile(sp, 0.5), "p90": percentile(sp, 0.9)},
            "balance": {"p10": percentile(bal, 0.1), "p50": percentile(bal, 0.5), "p90": percentile(bal, 0.9)},
        })
    touched, failed, shocks, worst = [], [], [], None
    lowest = None
    for y in ys:
        rows = paths[y]
        t = sum(1 for r in rows if r["spendActual"] <= F + MONEY_EPS)
        if t:
            touched.append({"startYear": y, "years": t})
        f = sum(1 for r in rows if r["failed"])
        if f:
            failed.append({"startYear": y, "years": f, "firstAge": next(r["age"] for r in rows if r["failed"])})
        shocks.append({"startYear": y, "shock": sum(1 for r in rows if r["status"] == "shock"),
                       "recovery": sum(1 for r in rows if r["status"] == "recovery")})
        for k in range(1, len(rows)):
            prev = rows[k - 1]["spendActual"]
            if prev > 0:
                fall = 1.0 - rows[k]["spendActual"] / prev
                # ties within 1e-9 go to the earliest start year and year (section 12): with the
                # limit on cuts many years fall by exactly 25%
                if worst is None or fall > worst["fall"] + 1e-9:
                    worst = {"fall": fall, "startYear": y, "age": rows[k]["age"], "year": rows[k]["year"],
                             "from": prev, "to": rows[k]["spendActual"]}
        for r in rows:
            if lowest is None or r["spendActual"] < lowest["spend"]:
                lowest = {"spend": r["spendActual"], "startYear": y, "age": r["age"], "year": r["year"]}
    bands = {}
    for row in by_age:
        b = (row["age"] // 10) * 10
        bands.setdefault(b, []).append(row)
    decades = [{"band": f"{b}s", "p10": sum(r["spend"]["p10"] for r in rs) / len(rs),
                "p50": sum(r["spend"]["p50"] for r in rs) / len(rs), "ages": len(rs)}
               for b, rs in sorted(bands.items())]
    return {"startYears": ys, "windows": len(ys), "byAge": by_age,
            "risk": {"touchedFloor": touched, "failed": failed, "largestFall": worst,
                     "shockCounts": shocks, "lowestSpend": lowest},
            "decades": decades}


def never_fails(plan: dict, data: dict, years: list[int] | None = None) -> bool:
    for rows in run_historical(plan, data, years).values():
        if any(r["failed"] for r in rows):
            return False
    return True


# ---------------------------------------------------------------------------------------------
# Solvers (section 13)
# ---------------------------------------------------------------------------------------------

def first_year_target(plan: dict) -> float:
    """This year's target from the plan's own inputs (today's CAPE), used as the solver's upper bound."""
    inputs = {**plan, "floor": 0.0}
    for k in ("basePrev", "spendPrev", "retPrev", "retPrev2"):
        inputs.pop(k, None)
    return this_year(inputs)["target"]


def highest_floor(plan: dict, data: dict, step: float = 100.0) -> dict:
    """Largest F (multiple of `step`) with no failing start year, by bisection between 0 and the
    first-year target. Assumes failure is monotone in F (claims check verifies this by scan)."""
    ys = start_years(data, plan["horizon"])
    top = math.floor(first_year_target(plan) / step)
    ok = lambda i: never_fails({**plan, "floor": i * step}, data, ys)  # noqa: E731
    if ok(top):
        return {"floor": top * step, "capped": True, "startYearsTested": len(ys)}
    lo, hi = 0, top  # ok(lo) is True: F = 0 cannot fail
    while hi - lo > 1:
        mid = (lo + hi) // 2
        if ok(mid):
            lo = mid
        else:
            hi = mid
    return {"floor": lo * step, "capped": False, "startYearsTested": len(ys)}


def portfolio_needed(plan: dict, data: dict, floor: float, step: float = 1000.0) -> dict:
    """Smallest portfolio (multiple of `step`) for which `floor` never fails."""
    ys = start_years(data, plan["horizon"])
    ok = lambda i: never_fails({**plan, "floor": floor, "portfolio": i * step}, data, ys)  # noqa: E731
    hi = max(1, math.ceil(floor * 10 / step))
    while not ok(hi):
        hi *= 2
        if hi * step > 1e10:
            return {"portfolio": None, "startYearsTested": len(ys)}
    lo = 0
    if ok(lo):
        return {"portfolio": 0.0, "startYearsTested": len(ys)}
    while hi - lo > 1:
        mid = (lo + hi) // 2
        if ok(mid):
            hi = mid
        else:
            lo = mid
    return {"portfolio": hi * step, "startYearsTested": len(ys)}


def clone(plan: dict, **overrides) -> dict:
    """Deep copy with overrides (nested dicts merged)."""
    p = copy.deepcopy(plan)
    for k, v in overrides.items():
        if isinstance(v, dict) and isinstance(p.get(k), dict):
            p[k] = {**p[k], **v}
        else:
            p[k] = v
    return p
