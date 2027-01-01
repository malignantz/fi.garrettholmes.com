# Reference files

Written by `research/export_reference.py` from the Python reference (`research/rule.py`) and
`src/data/returns.json`. Do not edit by hand; regenerate with `bash research/rebuild.sh` (or just the
last step, `research/.venv/bin/python -I research/export_reference.py`). Formats follow
`docs/spec/data-format.md`; tests compare money to one cent and rates to 1e-9.

Every file carries `ruleVersion` (`RULE_VERSION` in `research/rule.py`, 1.1.0);
`tests/reference.test.ts` checks it against `src/engine/VERSION.ts`.

Every case carries its own inputs, including `capeUS` / `capeEx` (39.8 / 21.5). Never read
`src/data/defaults.json` in these tests: its values change every year.

## paths.json

`{"generated", "ruleVersion", "dataFile", "cases": [...]}`. Each case: `name`, `kind` (`historical` or `fixed`),
`startYear` (historical), `partial` (historical: `true` when a 60-year window starting in 1966 runs
past 2020 and has only 55 rows), `inputs`, `rows`.

- Combined-rule rows: `year, age, balance, r, H, pv, target, base, bonus, spend, spendActual,
  withdrawal, income, oneOff, status, realReturn, nominalReturn, endBalance, failed, ranOut`.
- Comparison-rule rows (`rule` = `fixed | vanguard | gk | vpw`): `year, age, balance, scheduled,
  withdrawal, income, oneOff, spend, spendActual, status, realReturn, nominalReturn, endBalance,
  failed, ranOut` (`ranOut` = `failed`). `scheduled` is the rule's own amount; `withdrawal` is that amount limited to the money
  available; `spend = withdrawal + income`.
- Fixed-path rows have `year: null` and `nominalReturn = realReturn`.
- Historical paths ignore `inputs.capeUS` / `capeEx` and use the January US CAPE of each simulated
  year for both.
- The limit on cuts is on by default (rule 1.1.0: 25%, no cap on rises), so every case runs with it
  unless its inputs say otherwise. `limit-off-*` switch it off (rule 1.0.0's results), `limit15-*`
  and `limit05-*` set other limits (5% runs the money down: the limit stops at the money available),
  `default-1951` is where it binds in 2009, `collar-3-5-*` and `collar-up-only-5-*` are sandbox
  collars.
- The shock rule is off by default, so the `default-*` cases run without it. Cases
  named `shock-*` switch it on: `shock-on-graduated-*` use the default variant (`graduated`,
  nominal), the others set `cliff`, `half`, `cliff-drawdown` or `off` and the real basis through
  `inputs.shock`.
- `guardrails-*` run guardrails with the collar off (they compare with last year's spending), and
  `oneoff-exceeds-portfolio-*` a cost larger than the portfolio (spending never below 0; with no
  floor the plan never fails and reports `ranOut`).
- Guyton-Klinger with the 2004 inflation cap: `gk-cap006-1966`.

## this-year.json

Single decisions. `inputs` as above plus optional `basePrev`, `spendPrev`, `retPrev`, `retPrev2`,
`peak`; `horizon` is years left as entered (H = max(horizon, 10)). `limit-*` cases exercise the
limit on cuts: binding, not binding, meeting the floor, stopped at the money (with and without income),
the floor asking for more than there is, rises never capped, off, 10%, and with the shock rule. `expected`: `r, H, pv, target, base,
bonus, spend, withdrawal, status`. `expectedExtra`: `T` (target after collar and guardrails),
`bonusShare`, `ey`, `rVal`. Shock cases are named by variant (`cliff-*`, `graduated-*`, `half-*`,
`cliff-drawdown-*`); `guardrails-only-cut / hold / raise` show guardrails with the collar off. The first two cases are the acceptance figures ($42,249.84 and $47,089.04,
fee 0).

## summary-default.json

The default plan (fee 0.10%, Social Security on, shock rule off, limit on cuts 25%) over the 81 sixty-year start
years 1881-1961: `byAge` percentiles (10/50/90) of actual spending and start balance, `risk`
(touched floor, failed, largest fall, shock counts, lowest spend), `decades`, `perStartYear`
(min spend, worst cut, failed years, floor-years, shock and recovery years, end balance, 60-year
real return) and `solvers` (highest floor $31,500; largest one-year cut 25.0%, first in the 1881 start, 1932 (39.0%, 1951 start, 2009, under rule 1.0.0); portfolio needed for a $30,000 floor $945,000;
81 start years tested). Definitions: top of `research/export_reference.py`.
