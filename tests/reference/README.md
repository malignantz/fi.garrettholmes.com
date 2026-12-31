# Reference files

Written by `research/export_reference.py` from the Python reference (`research/rule.py`) and
`src/data/returns.json`. Do not edit by hand; regenerate with `bash research/rebuild.sh` (or just the
last step, `research/.venv/bin/python -I research/export_reference.py`). Formats follow
`docs/spec/data-format.md`; tests compare money to one cent and rates to 1e-9.

Every case carries its own inputs, including `capeUS` / `capeEx` (39.8 / 21.5). Never read
`src/data/defaults.json` in these tests: its values change every year.

## paths.json

`{"generated", "dataFile", "cases": [...]}`. Each case: `name`, `kind` (`historical` or `fixed`),
`startYear` (historical), `partial` (historical: `true` when a 60-year window starting in 1966 runs
past 2020 and has only 55 rows), `inputs`, `rows`.

- Combined-rule rows: `year, age, balance, r, H, pv, target, base, bonus, spend, spendActual,
  withdrawal, income, oneOff, status, realReturn, nominalReturn, endBalance, failed`.
- Comparison-rule rows (`rule` = `fixed | vanguard | gk | vpw`): `year, age, balance, scheduled,
  withdrawal, income, oneOff, spend, spendActual, status, realReturn, nominalReturn, endBalance,
  failed`. `scheduled` is the rule's own amount; `withdrawal` is that amount limited to the money
  available; `spend = withdrawal + income`.
- Fixed-path rows have `year: null` and `nominalReturn = realReturn`.
- Historical paths ignore `inputs.capeUS` / `capeEx` and use the January US CAPE of each simulated
  year for both.
- Cases include the shock variants (`graduated`, `half`, `cliff-drawdown`, `off`) through
  `inputs.shock.variant`, and Guyton-Klinger with the 2004 inflation cap (`gk-cap006-1966`).

## this-year.json

Single decisions. `inputs` as above plus optional `basePrev`, `spendPrev`, `retPrev`, `retPrev2`,
`peak`; `horizon` is years left as entered (H = max(horizon, 10)). `expected`: `r, H, pv, target, base,
bonus, spend, withdrawal, status`. `expectedExtra`: `T` (target after collar and guardrails),
`bonusShare`, `ey`, `rVal`. The first two cases are the acceptance figures ($42,249.84 and $47,089.04,
fee 0).

## summary-default.json

The default plan (fee 0.10%, Social Security on, shock cliff nominal) over the 81 sixty-year start
years 1881-1961: `byAge` percentiles (10/50/90) of actual spending and start balance, `risk`
(touched floor, failed, largest fall, shock counts, lowest spend), `decades`, `perStartYear`
(min spend, worst cut, failed years, floor-years, shock and recovery years, end balance, 60-year
real return) and `solvers` (highest floor $31,500; portfolio needed for a $30,000 floor $945,000;
81 start years tested). Definitions: top of `research/export_reference.py`.
