"""Step 5: tie the outlines to our own places, for the map.

Usage: python 5_link.py <output_dir of step 4>
Writes, next to step 4's files:
  settlement_outlines.geojson  one shape per settlement (location_id)
  unlinked_outlines.geojson    built-up pieces no settlement could be found for, to review
The names and points come from db/data/greek-*.csv.
"""
import sys
from pathlib import Path

import geopandas as gpd
import numpy as np
import pandas as pd
import shapely

from geo import LONLAT, METRES, only_polygons, read, write_geojson

DATA = Path(__file__).resolve().parents[2] / "db/data"
NEAR = 300              # how far (m) a settlement's point, or its next piece, may be from a piece without one
# pieces too far from their settlement's point to be found, tied to it by hand: (lon, lat) inside the piece → location_id
BY_HAND = {
    (23.8094, 38.318): "OTA-SET-10060",  # the coast of Μαρκόπουλο Ωρωπού, 3 km from the village and joined to Νέα Παλάτια
    (22.966, 40.6053): "OTA-SET-00801",  # the east of Θεσσαλονίκη (Τούμπα, Ανάληψη), a KAEK community of its own
    (22.7873, 38.7785): "OTA-SET-04778",  # the east of Καμένα Βούρλα, 390 m from the rest across open land
}


def load_points(name):
    rows = pd.read_csv(DATA / name, dtype=str)
    rows = rows[rows.lat.notna() & rows.lon.notna()]
    points = gpd.points_from_xy(rows.lon.astype(float), rows.lat.astype(float), crs=LONLAT)
    return gpd.GeoDataFrame(rows, geometry=points).to_crs(METRES).reset_index(drop=True)


def cut_at_communities(sectors):
    """The settlements' connected pieces, each within one KAEK community: villages that have grown together part there."""
    pieces = sectors.dissolve("kaek5")[["geometry"]].explode().reset_index()
    pieces["geometry"] = [only_polygons(piece) for piece in pieces.geometry]
    return pieces


def by_hand(shapes):
    """(piece, location_id) for each of BY_HAND's points that is in one of these pieces."""
    points = gpd.GeoSeries(gpd.points_from_xy(*zip(*BY_HAND)), crs=LONLAT).to_crs(METRES)
    return [(int(piece), location_id) for point, location_id in zip(points, BY_HAND.values())
            for piece in np.flatnonzero(shapely.contains(shapes, point))]


def link(pieces, settlements):
    """location_id per piece: BY_HAND's, else the settlement whose point it holds, else the closest near it, else a linked piece's."""
    location = pd.Series([None] * len(pieces), dtype=object)
    shapes, points = pieces.geometry.values, settlements.geometry.values
    population = settlements.population.values
    holding, held = settlements.sindex.query(shapes, predicate="intersects")
    shared = []
    for piece in np.unique(holding):
        inside = held[holding == piece]
        location[piece] = settlements.location_id.iloc[inside[np.argmax(population[inside])]]
        if len(inside) > 1:
            shared.append(", ".join(settlements.settlement.iloc[inside]))
    for piece, location_id in by_hand(shapes):
        location[piece] = location_id
    # a settlement whose point falls just outside takes the piece nearest to it, if no other settlement has it
    for i in np.flatnonzero(~settlements.location_id.isin(location.dropna()).values):
        distance = np.where(location.isna(), shapely.distance(shapes, points[i]), np.inf)
        if len(distance) and distance.min() <= NEAR:
            location[int(distance.argmin())] = settlements.location_id.iloc[i]
    # the rest of a settlement that is in several pieces, working outwards
    while True:
        linked, loose = np.flatnonzero(location.notna()), np.flatnonzero(location.isna())
        added = False
        for i in loose:
            same = linked[pieces.kaek5.values[linked] == pieces.kaek5.iloc[i]]
            distance = shapely.distance(shapes[same], shapes[i])
            if len(same) and distance.min() <= NEAR:
                location[i] = location[same[distance.argmin()]]
                added = True
        if not added:
            return location, shared


def main():
    out = sys.argv[1]
    communities = read(f"{out}/communities.geojson").to_crs(METRES)
    sectors = read(f"{out}/sectors_builtup.geojson").to_crs(METRES)
    settlements = load_points("greek-settlement-points.csv")
    settlements = settlements[settlements.within(communities.union_all())].reset_index(drop=True)
    population = pd.read_csv(DATA / "greek-locations.csv", dtype=str).set_index("id").population_2021
    settlements["population"] = settlements.location_id.map(population).fillna("0").astype(int)

    pieces = cut_at_communities(sectors)
    pieces["location_id"], shared = link(pieces, settlements)
    names = settlements.set_index("location_id").settlement

    outlines = pieces.dropna(subset="location_id").dissolve("location_id").reset_index()[["location_id", "geometry"]]
    outlines["name"] = outlines.location_id.map(names)
    loose = pieces[pieces.location_id.isna()][["kaek5", "geometry"]].copy()
    for name, frame in (("settlement_outlines", outlines), ("unlinked_outlines", loose)):
        frame["area_ha"] = (frame.area / 1e4).round(2)
        write_geojson(frame, f"{out}/{name}.geojson")

    without = settlements[~settlements.location_id.isin(outlines.location_id)]
    print(f"{len(outlines)} of {len(settlements)} settlements have an outline; without: "
          + (", ".join(f"{row.settlement} ({row.population})" for row in without.itertuples()) or "none"))
    print(f"settlements sharing one piece (the biggest has it): {'; '.join(shared) or 'none'}")
    print(f"{len(loose)} pieces unlinked, {loose.area_ha.sum():.0f} ha: "
          + ", ".join(f"{row.kaek5} {row.area_ha:.0f} ha" for row in loose.sort_values("area_ha").iloc[::-1].itertuples()))


if __name__ == "__main__":
    main()
