"""Step 6: write the finished areas as the CSVs that `npm run db:outlines` loads.

Usage: python 6_export.py <output_dir> [<output_dir> ...]
Name every finished area each time: the CSVs, and then the tables, are replaced whole. Where areas overlap, the first
one named wins, for a whole settlement or sector.
"""
import csv
import json
import sys
from pathlib import Path

import geopandas
import shapely

from geo import read

OUT = Path(__file__).resolve().parents[2] / "db/data/cadastre"
# metres: how much the city outlines are simplified for the zoomed-out map (a pixel is about 30 m at zoom 11)
OVERVIEW_TOLERANCE = 25
# square metres: smaller leftovers of a sector cut at a city outline are dropped
MIN_PIECE = 200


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


def box(shape):
    """min_lat, min_lon, max_lat, max_lon"""
    return [f"{value:.6f}" for value in (shape.bounds[1], shape.bounds[0], shape.bounds[3], shape.bounds[2])]


def metric(rows):
    return geopandas.GeoSeries([shape for _, shape in rows], crs=4326).to_crs(2100)


def overviews(outlines):
    return list(metric(outlines).simplify(OVERVIEW_TOLERANCE).to_crs(4326))


def trimmed(outlines, sectors):
    """Each city's sectors, cut at its outline: (location_id, kaek7, shape)."""
    cities, parts = metric(outlines).make_valid(), metric(sectors).make_valid()
    city_rows, part_rows = parts.sindex.query(cities, predicate="intersects")
    pieces = shapely.intersection(cities.values[city_rows], parts.values[part_rows])
    keys, shapes = [], []
    for city, part, piece in zip(city_rows, part_rows, pieces):
        solid = [p for p in shapely.get_parts(piece) if p.geom_type == "Polygon" and p.area >= MIN_PIECE]
        if solid:
            keys.append((outlines[city][0], sectors[part][0]))
            shapes.append(shapely.MultiPolygon(solid))
    shapes = geopandas.GeoSeries(shapes, crs=2100).to_crs(4326)
    return sorted(((*key, shape) for key, shape in zip(keys, shapes)), key=lambda row: row[:2])


def write(name, header, rows):
    with open(OUT / name, "w", newline="") as file:
        writer = csv.writer(file, lineterminator="\n")
        writer.writerow(header)
        writer.writerows(rows)
    print(f"{len(rows)} rows in {name}")


if len(sys.argv) < 2:
    raise SystemExit(__doc__)
outlines = collect("settlement_outlines", "location_id")
sectors = collect("sectors", "kaek7")
BOX = ["min_lat", "min_lon", "max_lat", "max_lon"]
write("settlement-outlines.csv", ["location_id", *BOX, "polygons", "overview"],
      [(key, *box(shape), polygons(shape), polygons(overview))
       for (key, shape), overview in zip(outlines, overviews(outlines))])
write("cadastre-sectors.csv", ["kaek7", *BOX, "polygons"],
      [(key, *box(shape), polygons(shape)) for key, shape in sectors])
write("settlement-sectors.csv", ["location_id", "kaek7", *BOX, "polygons"],
      [(city, kaek7, *box(shape), polygons(shape)) for city, kaek7, shape in trimmed(outlines, sectors)])
