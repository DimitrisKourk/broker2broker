"""Step 2: load Microsoft's building footprints for the area, downloading the tiles it touches when missing.

Usage: python 2_buildings.py <work_dir>
Each .csv.gz tile holds one GeoJSON feature per line, despite its name.
"""
import csv
import gzip
import json
import math
import os
import shutil
import sys
import urllib.request
from pathlib import Path

import geopandas as gpd
import numpy as np
import shapely

from geo import LONLAT, METRES, read

# a fixed release, so a rebuild gives the same outlines. Releases before it marked an unmeasured confidence as -1
# rather than null, which step 3 would read as "not a building"
RELEASE = "2026-11-12"
INDEX = f"https://bfppub.blob.core.windows.net/%24web/{RELEASE}/dataset-links.csv"
TILES = Path(__file__).resolve().parents[2] / "db/data/cadastre/buildings" / RELEASE
ZOOM = 9


def download(url, path):
    """Written under a temporary name first, so an interrupted download is never taken for a whole tile."""
    partial = path.with_name(path.name + ".part")
    with urllib.request.urlopen(url, timeout=120) as response, open(partial, "wb") as file:
        shutil.copyfileobj(response, file)
    os.replace(partial, path)


def quadkeys(west, south, east, north):
    """The Bing tiles at ZOOM that a box touches."""
    def tile(lon, lat):
        sin = math.sin(math.radians(lat))
        size = 2 ** ZOOM
        return (int((lon + 180) / 360 * size),
                int((.5 - math.log((1 + sin) / (1 - sin)) / (4 * math.pi)) * size))
    left, top = tile(west, north)
    right, bottom = tile(east, south)
    for x in range(left, right + 1):
        for y in range(top, bottom + 1):
            yield "".join(str((x >> bit & 1) + 2 * (y >> bit & 1)) for bit in range(ZOOM - 1, -1, -1))


work = sys.argv[1]
communities = read(f"{work}/communities_raw.gpkg")
west, south, east, north = communities.to_crs(LONLAT).total_bounds

TILES.mkdir(parents=True, exist_ok=True)
index = TILES / "dataset-links.csv"
if not index.exists():
    download(INDEX, index)
with open(index, newline="") as file:
    links = {row["QuadKey"]: row["Url"] for row in csv.DictReader(file) if row["Location"] == "Greece"}

geometries, confidences = [], []
for key in quadkeys(west, south, east, north):
    if key not in links:
        print(f"tile {key}: no buildings in Greece")
        continue
    path = TILES / f"{key}.csv.gz"
    if not path.exists():
        print(f"downloading tile {key}")
        download(links[key], path)
    with gzip.open(path, "rt") as file:
        rows = [json.loads(line) for line in file]
    shapes = shapely.from_geojson([json.dumps(row["geometry"]) for row in rows])
    box = shapely.bounds(shapes)
    inside = np.flatnonzero((box[:, 2] > west) & (box[:, 0] < east) & (box[:, 3] > south) & (box[:, 1] < north))
    geometries.extend(shapes[inside])
    confidences.extend(rows[i]["properties"]["confidence"] for i in inside)

buildings = gpd.GeoDataFrame({"confidence": np.array(confidences, dtype=float)}, geometry=geometries, crs=LONLAT)
buildings = buildings.to_crs(METRES)
buildings["geometry"] = shapely.make_valid(buildings.geometry.values)
area = communities.union_all()
shapely.prepare(area)
buildings = buildings[shapely.within(buildings.geometry.representative_point().values, area)].reset_index(drop=True)
buildings["m2"] = buildings.area
buildings[["confidence", "m2", "geometry"]].to_file(f"{work}/buildings.gpkg")
print(f"{len(buildings)} buildings")
