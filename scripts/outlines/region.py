"""Run steps 1 to 5 for a whole region, in batches of neighbouring communities.

Usage: python region.py <parcels.shp> <region> [batches at once, default 2]
Results go to db/data/cadastre/out/<region>, like a single area's; each batch's own files and log are in the folder
batches under it. A batch that finished is skipped when run again, so an interrupted region carries on where it stopped;
delete its folder to redo it.

Each batch also sees the land within HALO of its communities, so nothing at its edge is decided on half its
surroundings, and only its own communities are kept from it. Step 5 runs once, on the whole region.
"""
import subprocess
import sys
import time
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

import geopandas as gpd
import numpy as np
import pandas as pd
import pyogrio

from geo import LONLAT, read

HERE = Path(__file__).resolve().parent
CADASTRE = HERE.parents[1] / "db/data/cadastre"
MAX_PARCELS = 80_000    # per batch, before the land around it: about what fits in 2 GB of memory
HALO = 500              # metres
MERGED = ("communities", "sectors", "sectors_builtup")


def split(communities):
    """Halves by parcel count across the longer side, until each part is small enough."""
    if communities.parcels.sum() <= MAX_PARCELS or len(communities) == 1:
        return [sorted(communities.index)]
    side = "x" if np.ptp(communities.x) > np.ptp(communities.y) else "y"
    ordered = communities.sort_values([side, "parcels"])
    half = ordered.parcels.cumsum().searchsorted(ordered.parcels.sum() / 2)
    half = min(max(half, 1), len(ordered) - 1)
    return split(ordered.iloc[:half]) + split(ordered.iloc[half:])


def plan(shp):
    parcels = pyogrio.read_dataframe(shp, columns=["KAEK"], read_geometry=False)
    west, south, east, north = pyogrio.read_bounds(shp)[1]
    parcels = pd.DataFrame({"kaek5": parcels.KAEK.str[:5], "x": (west + east) / 2, "y": (south + north) / 2})
    grouped = parcels.groupby("kaek5")
    communities = grouped[["x", "y"]].median().assign(parcels=grouped.size())
    return split(communities)


def run_batch(shp, name, codes, folder, work):
    if (folder / "done").exists():
        return True
    folder.mkdir(parents=True, exist_ok=True)
    start = time.time()
    steps = [["1_prepare.py", shp, work, "--codes", ",".join(codes), "--halo", HALO], ["2_buildings.py", work],
             ["3_outlines.py", work], ["4_borders.py", work, folder, 1]]
    with open(folder / "log.txt", "w") as log:
        for step in steps:
            print(f"--- {step[0]}", file=log, flush=True)
            result = subprocess.run([sys.executable, HERE / step[0], *map(str, step[1:])], stdout=log, stderr=log)
            if result.returncode:
                print(f"batch {name}: {step[0]} failed, see {folder / 'log.txt'}", flush=True)
                return False
    (folder / "done").write_text(",".join(codes))
    print(f"batch {name}: {len(codes)} communities in {(time.time() - start) / 60:.1f} min", flush=True)
    return True


def main():
    shp, region = sys.argv[1:3]
    at_once = int(sys.argv[3]) if len(sys.argv) > 3 else 2
    out = CADASTRE / "out" / region
    batches = {f"{number:02}": codes for number, codes in enumerate(plan(shp), 1)}
    folders = {name: out / "batches" / name for name in batches}
    for name, folder in folders.items():
        done = folder / "done"
        if done.exists() and done.read_text() != ",".join(batches[name]):
            raise SystemExit(f"{folder} was made with other communities: delete {out / 'batches'} to start again")
    print(f"{sum(map(len, batches.values()))} communities in {len(batches)} batches", flush=True)

    with ThreadPoolExecutor(at_once) as pool:
        finished = list(pool.map(lambda name: run_batch(shp, name, batches[name], folders[name],
                                                        CADASTRE / "work" / region / name), batches))
    if not all(finished):
        raise SystemExit(f"{finished.count(False)} batches failed: nothing merged")

    for layer in MERGED:
        parts = [read(folders[name] / f"{layer}.geojson") for name in batches]
        parts = [part[part.kaek5.isin(codes)] for part, codes in zip(parts, batches.values())]
        merged = gpd.GeoDataFrame(pd.concat(parts, ignore_index=True), crs=LONLAT)
        merged.to_file(out / f"{layer}.geojson", driver="GeoJSON", COORDINATE_PRECISION=7)
        print(f"{len(merged)} {layer}", flush=True)
    subprocess.run([sys.executable, HERE / "5_link.py", out], check=True)


if __name__ == "__main__":
    main()
