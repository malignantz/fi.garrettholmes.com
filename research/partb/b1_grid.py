"""B1 grid: every shock variant in every situation, with the highest-floor search.

    research/.venv/bin/python -I research/partb/b1_grid.py [--procs 3]      # -> research/out/b1/grid.json

Situations: ages 40/55/65 (plan to 100), Social Security on/off, haircut 0/1/2 points, fee 0.10%,
ex-US GDP-weighted (shipped) and equal-weighted. Highest floor: core variants everywhere, the
parameter variations on the GDP-weighted data only. About 10 minutes on 3 processes.
"""

import argparse
import json
import sys
import time
from multiprocessing import Pool
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
import b1_lib as L  # noqa: E402


def job(args):
    sit, name, hf = args
    return L.run_one(sit, name, with_floor_search=hf)


def main(argv) -> int:
    ap = argparse.ArgumentParser()
    ap.add_argument("--procs", type=int, default=3)
    a = ap.parse_args(argv)
    L.write_equal_json()
    jobs = []
    for sit in L.situations():
        for name in L.VARIANTS:
            hf = name in L.CORE or sit["dataset"] == "gdp"
            jobs.append((sit, name, hf))
    t0 = time.time()
    with Pool(a.procs) as pool:
        results = pool.map(job, jobs, chunksize=4)
    out = {L.sit_key(r["situation"]) + "||" + r["variant"]: r for r in results}
    L.OUT.mkdir(parents=True, exist_ok=True)
    (L.OUT / "grid.json").write_text(json.dumps(out, indent=0, default=str) + "\n")
    print(f"{len(results)} runs in {time.time() - t0:.0f} s -> {L.OUT / 'grid.json'}")
    return 0


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
