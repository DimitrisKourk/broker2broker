"""The borders of every municipality, regional unit and region, merged from ELSTAT's 2021 communities, as the CSV that
`npm run db:borders` loads. Separate from steps 1-6: it covers the whole country and needs no cadastre data.

Usage: python area_borders.py
Reads LAU2021.shp under db/data/elstat (see db/data/README.md) and our greek-*.csv; writes
db/data/cadastre/area-outlines.csv. Stops without writing if a border is missing or broken.
"""
import csv
import json
from pathlib import Path

import geopandas as gpd
import pandas as pd
import shapely

from geo import LONLAT, METRES

DATA = Path(__file__).resolve().parents[2] / "db/data"
OUT = DATA / "cadastre/area-outlines.csv"
# metres each level may be simplified by: under two pixels at the closest zoom the map shows it
LEVELS = {"municipality": 50, "regional_unit": 100, "region": 200}
# the share of a level's area that simplifying may change
AREA_TOLERANCE = .001


def check(condition, message):
    if not condition:
        raise SystemExit(f"Stopped, nothing written: {message}")


def municipality_by_community(locations, codes):
    """Each community code's municipality. One with no settlement of ours takes the municipality that every community
    sharing its first 6 digits is in."""
    points = pd.read_csv(DATA / "greek-settlement-points.csv", dtype=str).dropna(subset=["elstat_code"])
    links = points.merge(locations, left_on="location_id", right_on="id", suffixes=("", "_location"))
    known = links.groupby(links.elstat_code.str[:8]).municipality_id.agg(set)
    wider = links.groupby(links.elstat_code.str[:6]).municipality_id.agg(set)
    found = {}
    for code in codes:
        candidates = known.get(code)
        if candidates is None:
            candidates = wider.get(code[:6], set())
            print(f"community {code} has no settlement of ours: placed by its first 6 digits")
        check(len(candidates) == 1, f"community {code} fits {len(candidates)} municipalities")
        found[code] = next(iter(candidates))
    return found


def polygons(geometry):
    """[polygon][ring][[lon, lat]], as settlement_outlines has them."""
    return json.dumps([[[[x, y] for x, y in ring.coords] for ring in (part.exterior, *part.interiors)]
                       for part in shapely.get_parts(geometry)], separators=(",", ":"))


source = next((DATA / "elstat").rglob("LAU2021.shp"), None)
check(source, "LAU2021.shp is not under db/data/elstat")
communities = gpd.read_file(source).to_crs(METRES)
communities["geometry"] = communities.make_valid()
total = communities.area.sum()

locations = pd.read_csv(DATA / "greek-locations.csv", dtype=str)
parents = locations.set_index("id").parent_id
areas = communities[["geometry"]].assign(
    location_id=communities.KAL2022.map(municipality_by_community(locations, communities.KAL2022)))

rows = []
for level, tolerance in LEVELS.items():
    # each level is merged from the one below, before that was simplified
    areas = areas.dissolve("location_id").reset_index()
    expected = set(locations[locations.level == level].id)
    check(set(areas.location_id) == expected, f"{level}: {len(areas)} borders for {len(expected)} areas")

    # simplifies shared borders once, so neighbours still meet exactly
    simple = shapely.coverage_simplify(areas.geometry.values, tolerance)
    check(shapely.is_valid(simple).all() and not shapely.is_empty(simple).any(), f"{level}: a border is broken")
    check(shapely.coverage_is_valid(simple), f"{level}: neighbours overlap or don't meet")

    # 6 decimals are about 10 cm; where that makes a border touch itself, it's split there
    shapes = shapely.transform(gpd.GeoSeries(simple, crs=METRES).to_crs(LONLAT).values, lambda points: points.round(6))
    shapes = shapely.make_valid(shapes, method="structure", keep_collapsed=False)
    change = abs(gpd.GeoSeries(shapes, crs=LONLAT).to_crs(METRES).area.sum() - total) / total
    check(change < AREA_TOLERANCE, f"{level}: the area changed by {change:.2%}")
    rows += [(key, polygons(shape)) for key, shape in zip(areas.location_id, shapes)]
    print(f"{level}: {len(areas)} borders, area changed by {change:.4%}")
    areas["location_id"] = areas.location_id.map(parents)

OUT.parent.mkdir(parents=True, exist_ok=True)
with open(OUT, "w", newline="") as file:
    writer = csv.writer(file, lineterminator="\n")
    writer.writerow(["location_id", "polygons"])
    writer.writerows(sorted(rows))
print(f"{len(rows)} rows in {OUT.name}")
