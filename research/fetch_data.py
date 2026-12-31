"""Download the source data files into research/raw/.

Each source goes into its own new, empty sub-directory. Downloaded files are untrusted data: this
script only writes bytes to disk and records their sha256; it never opens or executes them.

Usage (from the repo root):
    research/.venv/bin/python -I research/fetch_data.py [--force]

Writes research/raw/<source>/<file> and research/raw/manifest.json (url, sha256, bytes, date).
research/SOURCES.md is written by hand from that manifest.
"""

from __future__ import annotations

import datetime as dt
import hashlib
import json
import shutil
import sys
import urllib.request
from pathlib import Path

HERE = Path(__file__).resolve().parent
RAW = HERE / "raw"

UA = "Mozilla/5.0 (fi.garrettholmes.com research fetch; contact via github)"

# Each source: directory name, file name, candidate URLs tried in order.
SOURCES = [
    {
        # Current file, linked from https://shillerdata.com (URL as of 2026-12-31; the ?ver= part
        # changes when Shiller saves a new version: if it fails, take the new link from that page).
        "dir": "shiller",
        "file": "ie_data.xls",
        "urls": [
            "https://img1.wsimg.com/blobby/go/e5e77e0b-59d1-44d9-ab25-4763ac982e53/downloads/0d0587e6-7cac-4f90-aca1-314aab25f4ae/ie_data.xls?ver=1796408277969",
            "http://www.econ.yale.edu/~shiller/data/ie_data.xls",  # fallback: stale, ends Sept 2023
        ],
    },
    {
        # The old Yale copy, kept only to show that 1871-2020 values match the current file.
        "dir": "shiller_yale",
        "file": "ie_data.xls",
        "urls": ["http://www.econ.yale.edu/~shiller/data/ie_data.xls"],
        "optional": True,
    },
    {
        "dir": "jst",
        "file": "JSTdatasetR6.xlsx",
        "urls": ["https://www.macrohistory.net/app/download/9834512569/JSTdatasetR6.xlsx"],
    },
    {
        "dir": "jst_dta",
        "file": "JSTdatasetR6.dta",
        "urls": ["https://www.macrohistory.net/app/download/9834512469/JSTdatasetR6.dta"],
    },
    {
        "dir": "jst_doc",
        "file": "JST_documentationR6.pdf",
        "urls": ["https://www.macrohistory.net/app/download/9834516169/JST_documentationR6.pdf"],
    },
    {
        "dir": "jst_rore_doc",
        "file": "JST_RORE_Documentation_R6.pdf",
        "urls": ["https://www.macrohistory.net/app/download/9918957869/JST_RORE_Documentation_R6.pdf"],
    },
]


def fetch(url: str) -> bytes:
    req = urllib.request.Request(url, headers={"User-Agent": UA})
    with urllib.request.urlopen(req, timeout=120) as resp:
        if resp.status != 200:
            raise RuntimeError(f"HTTP {resp.status}")
        return resp.read()


def main(argv: list[str]) -> int:
    force = "--force" in argv
    RAW.mkdir(exist_ok=True)
    manifest = []
    for src in SOURCES:
        d = RAW / src["dir"]
        if d.exists():
            if not force:
                print(f"{d} exists; skipping (use --force to re-download)")
                target = d / src["file"]
                if target.exists():
                    data = target.read_bytes()
                    old = json.loads((RAW / "manifest.json").read_text()) if (RAW / "manifest.json").exists() else []
                    prev = next((m for m in old if m["dir"] == src["dir"]), None)
                    manifest.append(prev or {
                        "dir": src["dir"], "file": src["file"], "url": None,
                        "sha256": hashlib.sha256(data).hexdigest(), "bytes": len(data), "downloaded": None,
                    })
                continue
            shutil.rmtree(d)
        d.mkdir()  # new, empty directory per source
        last_err = None
        for url in src["urls"]:
            try:
                data = fetch(url)
            except Exception as e:  # noqa: BLE001
                last_err = e
                print(f"  failed {url}: {e}")
                continue
            (d / src["file"]).write_bytes(data)
            entry = {
                "dir": src["dir"],
                "file": src["file"],
                "url": url,
                "sha256": hashlib.sha256(data).hexdigest(),
                "bytes": len(data),
                "downloaded": dt.date.today().isoformat(),
            }
            manifest.append(entry)
            print(f"{src['dir']}/{src['file']}: {len(data)} bytes sha256 {entry['sha256']}")
            break
        else:
            if src.get("optional"):
                print(f"warning: optional source {src['dir']} not fetched: {last_err}")
                continue
            print(f"ERROR: could not fetch {src['file']}: {last_err}")
            return 1
    (RAW / "manifest.json").write_text(json.dumps(manifest, indent=2) + "\n")
    return 0


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
