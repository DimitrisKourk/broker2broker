"""Step 6: write the finished areas as the CSVs that `npm run db:outlines` loads.

Usage: python 6_export.py <output_dir> [<output_dir> ...]
Name every finished area each time: the CSVs, and then the tables, are replaced whole. Where areas overlap, the first
one named wins, for a whole settlement or sector.
"""
import csv
import json
import sys
from pathlib import Path

import shapely

from geo import read

OUT = Path(__file__).resolve().parents[2] / "db/data/cadastre"


def polygons(geometry):
    """[polygon][ring][[lon, lat]], as community_areas has them; 6 decimals are about 10 cm."""
    return json.dumps([[[[round(x, 6), round(y, 6)] for x, y in ring.coords] for ring in (part.exterior, *part.interiors)]
                       for part in shapely.get_parts(geometry) if part.geom_type == "Polygon"], separators=(",", ":"))


def collect(name, key):
    rows = {}
    for folder in sys.argv[1:]:
        for row in read(f"{folder}/{name}.geojson").itertuples():
            rows.setdefault(getattr(row, key), row.geometry)
    return sorted(rows.items())


def write(name, header, rows):
    with open(OUT / name, "w", newline="") as file:
        writer = csv.writer(file, lineterminator="\n")
        writer.writerow(header)
        writer.writerows(rows)
    print(f"{len(rows)} rows in {name}")


if len(sys.argv) < 2:
    raise SystemExit(__doc__)
write("settlement-outlines.csv", ["location_id", "polygons"],
      [(key, polygons(shape)) for key, shape in collect("settlement_outlines", "location_id")])
write("cadastre-sectors.csv", ["kaek7", "min_lat", "min_lon", "max_lat", "max_lon", "polygons"],
      [(key, *(f"{value:.6f}" for value in (shape.bounds[1], shape.bounds[0], shape.bounds[3], shape.bounds[2])),
        polygons(shape)) for key, shape in collect("sectors", "kaek7")])
