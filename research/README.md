# research/

The data pipeline and the Python reference implementation of the rule
(`docs/spec/rule-v1.md`) and of the comparison rules (`docs/research/comparison-rules.md`). The
TypeScript engine in `src/engine/` must reproduce `tests/reference/` to the cent.

## Rebuild everything

From a clean checkout, one command:

```sh
bash research/rebuild.sh            # add --refetch to download the sources again
```

It runs, in order (all from the repo root):

```sh
python3 -m venv research/.venv && research/.venv/bin/pip install -r research/requirements.txt
research/.venv/bin/python -I research/fetch_data.py                 # -> research/raw/ (gitignored)
research/.venv/bin/python -I research/build_series.py \
    research/raw/shiller/ie_data.xls research/raw/jst/JSTdatasetR6.xlsx \
    research/raw/shiller_yale/ie_data.xls                           # -> src/data/returns.json, research/out/
research/.venv/bin/python -I research/savings_returns.py \
    research/raw/shiller/ie_data.xls src/data/savings-returns.json  # US stock returns for the Social Security estimate
research/.venv/bin/python -I -m pytest -q research/test_rule.py     # unit tests
research/.venv/bin/python -I research/claims_check.py               # -> research/out/claims-check.*
research/.venv/bin/python -I research/export_reference.py           # -> tests/reference/*.json
```

The downloaded files are untrusted data. They live in their own directories under `research/raw/`,
no script lives there, and every Python process that reads them runs isolated (`-I`). Nothing in the
files is executed; Excel macros are never enabled (the readers are xlrd and openpyxl).

After changing the rule: change the spec first, then `rule.py` and the TypeScript engine, then run
`export_reference.py` and `npm test`. Never edit `tests/reference/` by hand.

## Files

| File | What it does |
| --- | --- |
| `fetch_data.py` | Downloads Shiller (current shillerdata.com file, plus the old Yale copy for comparison) and JST release 6; writes `raw/manifest.json` with sha256 hashes |
| `SOURCES.md` | URLs, hashes, download date, terms, and the two hand-typed inputs |
| `savings_returns.py` | Builds `src/data/savings-returns.json`: nominal US stock returns from 1951, for estimating Social Security from a portfolio |
| `build_series.py` | Builds `src/data/returns.json`, `out/series.csv` (all series and variants, unrounded), `out/exus_countries.csv` (per-country dollar returns and weights), `out/build_report.txt` (cross-checks, statistics) |
| `rule.py` | The reference implementation: pure functions on floats and lists, no pandas. Reads only `src/data/returns.json` |
| `harness.py` | Plans for the brief's set-ups, the Part B measures, and a command line for variants |
| `test_rule.py` | Unit tests (factor, the plan's numeric check, base/bonus, shock variants, collar and the 1.1.0 limit on cuts, guardrails, a year by hand, fixed path, comparison rules, percentile, solver) |
| `claims_check.py` | The plan's backtest claims (writes `docs/research/claims-check.md`'s numbers) |
| `export_reference.py` | Writes `tests/reference/paths.json`, `this-year.json`, `summary-default.json`; their shapes are described at the top of the file and in `tests/reference/README.md` |

How each series was built: `docs/research/data-construction.md`. Questions on the spec and the
choices made: `docs/research/spec-questions.md`.

## Running variants (Part B)

Command line, one variant at a time (prints the brief's common measures):

```sh
research/.venv/bin/python -I research/harness.py --age 55 --haircut 0.01 --shock graduated --basis real
research/.venv/bin/python -I research/harness.py --stock-share 0.8
research/.venv/bin/python -I research/harness.py --glide 60:1,75:0.7          # 100% to 60, then to 70/30 at 75
research/.venv/bin/python -I research/harness.py --signal none --no-ss --fee 0 --json
research/.venv/bin/python -I research/harness.py --rule gk
```

Options: `--age`, `--plan-to`, `--portfolio`, `--floor` (default 3% of the portfolio; 0 = off),
`--no-ss`, `--fee` (default 0.001), `--haircut`, `--tilt`, `--override`, `--shock`
(`off|graduated|cliff|half|cliff-drawdown`, default `off`), `--basis` (`nominal|real`), `--stock-share`, `--glide`,
`--signal` (`us|blended|none`), `--collar` (`on|off`, default `on`: the rule 1.1.0 limit on cuts),
`--max-cut` (default 0.25), `--guardrails`, `--rule`
(`combined|fixed|vanguard|gk|vpw`), `--json`.

From Python (run with `research/` on `sys.path`, as `harness.py` does):

```python
import rule as R, harness as Hn
data = R.load_returns()                       # src/data/returns.json, indexed by year
plan = Hn.make_plan(age=65, fee=0.001, haircut=0.01,
                    shock={"variant": "half", "basis": "real"},
                    stockShare=R.glide(65, 35, [(65, 1.0), (80, 0.6)]))
res = Hn.run(plan, data)                      # {"paths": {startYear: rows}, "summary", "measures"}
print(Hn.fmt_measures(res["measures"]))
R.highest_floor(plan, data); R.portfolio_needed(plan, data, 30_000)
rows = R.simulate(plan, R.historical_market(data, 1966, plan["horizon"]))   # one start year
```

- `make_plan(age, plan_to=100, portfolio, ss=True, ss_monthly, ss_age, ss_share, floor=None, **overrides)`:
  the brief's set-up with the rule 1.1.0 defaults (shock rule off, limit on cuts of 25%, no cap on
  rises). Overrides use the keys of `docs/spec/data-format.md`; nested dicts (`shock`, `collar`,
  `guardrails`) merge. `collar.maxCut` / `collar.maxRaise` may be `None` (no limit on that side);
  `collar.limitToAvailable=False` gives the collar as B5 tested it, without the stop at the money
  available (research only).
- `make_plan_100(...)`: the same with rule 1.0.0's defaults (no limit on cuts). B1 and B5 use it.
- `make_brief_plan(...)`: `make_plan_100` with the shock rule the research brief assumed (`cliff`,
  nominal, on). `claims_check.py` and the B2-B4 scripts use it, so their published figures still
  reproduce; `claims_check.py` ends with the frozen 1.0.0 figures and the 1.1.0 figures ("After the
  rule was frozen" and "Rule 1.1.0" in `docs/research/claims-check.md`).
- Shock variants live in `rule.shock_status` (one function); parameters `shock.gradStart` (0.10),
  `shock.halfShare` (0.5), `shock.drawdown` (0.20). Switched on with no variant, the shock rule is
  `graduated` (spec section 8).
- `rule.RULE_VERSION` is the rule version the reference files are written for; it must equal
  `RULE_VERSION` in `src/engine/VERSION.ts`.
- Valuation signal: `valuationSignal="blended"` needs a `valuationEx` array added to `returns.json`
  (B3 built a proxy in `research/partb/` and did not adopt it, so the shipped file has none;
  `rule.load_returns` and `historical_market` read it if present).
  `valuationSignal="none"` fixes the stock return estimate at 4.5%.
- For alternative data (the cash buffer, other ex-US constructions) pass a modified copy of `data`:
  `d = dict(data); d["exUsStock"] = {...}`. `research/out/series.csv` holds the equal-weighted and
  as-recorded ex-US series.
- Speed: one run over 81 start years takes about 0.15 s; a highest-floor search about 2 s.
