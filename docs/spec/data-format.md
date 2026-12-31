# Data and reference-file formats

Both implementations (Python in `research/`, TypeScript in `src/engine/`) read the same files, so
rounding in the files cannot cause a mismatch.

## `src/data/returns.json`

Built by `research/build_series.py`. One object:

```json
{
  "meta": {
    "built": "2026-12-31",
    "licence": "CC BY-NC-SA 4.0",
    "sources": [{ "name": "...", "url": "...", "terms": "..." }],
    "notes": ["..."]
  },
  "firstYear": 1871,
  "lastYear": 2020,
  "usStock":   [0.123456, ...],
  "exUsStock": [0.123456, ...],
  "usBond":    [0.012345, ...],
  "bill":      [0.001234, ...],
  "inflation": [0.021000, ...],
  "capeUS":    [null, ..., 18.47, ...]
}
```

- Every array has `lastYear - firstYear + 1` entries; entry `i` is calendar year `firstYear + i`.
- `usStock`, `exUsStock`, `usBond`, `bill`: real total return for the calendar year, as a decimal,
  rounded to 6 places. `exUsStock` is in US dollars, deflated by US inflation.
- `inflation`: US consumer price change over the calendar year, decimal, 6 places.
- `capeUS`: the US CAPE at the start (January) of the calendar year, 2 places; `null` where it does
  not exist (before 1881).
- The research close-out may add `valuationEx` (an ex-US valuation proxy, as a CAPE-like number, or
  `null`) if the blended signal is adopted.
- Target size: under 50 KB.

## `src/data/ssa.json`

Built by hand from SSA tables (see `docs/research/social-security.md`). Dated; holds the average
wage index, taxable maximum, bend points and cost-of-living adjustments by year, the full retirement
age table, and the date the tables were read.

## `src/data/defaults.json`

Dated pre-filled values: US CAPE and its as-of date and source, ex-US CAPE and its as-of date and
source, the default bond real return and its date, last calendar year's US inflation. The site warns
when any date is more than a year old.

## `tests/reference/*.json`

Written by `research/export_reference.py`; read by the Vitest suite. Each file:

```json
{
  "generated": "2026-12-31",
  "cases": [
    {
      "name": "default-1929",
      "kind": "historical",
      "startYear": 1929,
      "inputs": {
        "rule": "combined",
        "ruleParams": {},
        "portfolio": 1000000,
        "age": 40,
        "horizon": 60,
        "capeUS": 39.8,
        "capeEx": 21.5,
        "wUS": 0.6,
        "stockShare": 1,
        "rBond": 0.02,
        "fee": 0.001,
        "haircut": 0,
        "returnOverride": null,
        "income": [0, 0],
        "oneOff": [0, 0],
        "floor": 30000,
        "tilt": 1,
        "baseGrowth": 0.04,
        "baseCapShare": 0.6666666666666666,
        "shock": { "enabled": true, "bunker": 0.2, "deep": 0.3, "recoveryShare": 0.5, "basis": "nominal", "variant": "cliff" },
        "collar": { "enabled": false, "maxRaise": 0.05, "maxCut": 0.03 },
        "guardrails": { "enabled": false, "upper": 1.25, "lower": 0.8, "cut": 0.1, "raise": 0.15 }
      },
      "rows": [
        {
          "year": 1929, "age": 40, "balance": 1000000, "r": 0.04, "H": 60, "pv": 0,
          "target": 0, "base": 0, "bonus": 0, "spend": 0, "spendActual": 0, "withdrawal": 0,
          "income": 0, "oneOff": 0, "status": "normal", "realReturn": 0, "nominalReturn": 0,
          "endBalance": 0, "failed": false
        }
      ]
    }
  ]
}
```

- `kind` is `historical` (uses `startYear` and the data file) or `fixed` (the fixed-return path; no
  `startYear`; `capeUS` and `capeEx` are today's values).
- `horizon` is `H0`. `income` and `oneOff` are indexed by year from now and have `horizon + 10`
  entries (the 10-year minimum looks that far ahead); missing entries are 0.
- `stockShare` is a number, or an array of `horizon` numbers when a glide is used.
- `rule` is `combined`, `fixed`, `vanguard`, `gk` or `vpw`; `ruleParams` holds the comparison rule's
  own parameters (`docs/research/comparison-rules.md`).
- Numbers are written at full double precision. Tests compare money to within one cent and rates to
  within 1e-9.
- A second file, `tests/reference/this-year.json`, holds single-year cases: full inputs (including
  `basePrev`, `retPrev`, `retPrev2` where used) and the expected `r`, `H`, `pv`, `target`, `base`,
  `bonus`, `spend`, `withdrawal`, `status`.
