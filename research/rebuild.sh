#!/usr/bin/env bash
# Rebuild everything in research/ from a clean checkout. Run from anywhere:
#     bash research/rebuild.sh            (add --refetch to download the sources again)
# Downloaded files are untrusted data: every Python process that reads them runs with -I.
set -euo pipefail
cd "$(dirname "$0")/.."
PY=research/.venv/bin/python
if [ ! -x "$PY" ]; then
  python3 -m venv research/.venv
  research/.venv/bin/pip install -q -r research/requirements.txt
fi
if [ "${1:-}" = "--refetch" ]; then
  $PY -I research/fetch_data.py --force
else
  $PY -I research/fetch_data.py
fi
YALE=research/raw/shiller_yale/ie_data.xls
[ -f "$YALE" ] || YALE=""
$PY -I research/build_series.py research/raw/shiller/ie_data.xls research/raw/jst/JSTdatasetR6.xlsx $YALE
$PY -I research/savings_returns.py research/raw/shiller/ie_data.xls src/data/savings-returns.json
$PY -I -m pytest -q research/test_rule.py
$PY -I research/claims_check.py
$PY -I research/export_reference.py
