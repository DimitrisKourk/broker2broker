"""Step 1: read the cadastre's parcels for an area and split them into parcels, road parcels, units (about one city
block, KAEK characters 1-9) and communities (1-5).

Usage: python 1_prepare.py <parcels.shp> <work_dir> --center 46084 --radius 6000
       python 1_prepare.py <parcels.shp> <work_dir> --codes 46084,46161
--center only sees communities with its own first two digits (the prefecture); near a prefecture border use --codes.
"""
import argparse
import os

import numpy as np
import pyogrio
import shapely

from geo import only_polygons

ROAD = "\u0395\u039a"  # Greek capitals ΕΚ, not Latin EK, as KAEK characters 6-7 of a road parcel

args = argparse.ArgumentParser()
args.add_argument("shp")
args.add_argument("work")
args.add_argument("--center", help="5-digit KAEK of the central community")
args.add_argument("--radius", type=float, default=6000, help="metres around the central community")
args.add_argument("--codes", help="comma-separated 5-digit codes, instead of --center")
args = args.parse_args()
if bool(args.center) == bool(args.codes):
    raise SystemExit("Give either --center or --codes")
os.makedirs(args.work, exist_ok=True)

prefixes = args.codes.split(",") if args.codes else [args.center[:2]]
if not all(prefix.isdigit() for prefix in prefixes):
    raise SystemExit("KAEK codes are digits")
where = " OR ".join(f"KAEK LIKE '{prefix}%'" for prefix in prefixes)
parcels = pyogrio.read_dataframe(args.shp, where=where, columns=["KAEK"])
parcels["kaek5"] = parcels.KAEK.str[:5]

if args.center:
    # a community is in when any of its parcels is near the centre's, so only the kept ones need a union
    centre = shapely.union_all(shapely.make_valid(parcels.geometry[parcels.kaek5 == args.center].values))
    if centre.is_empty:
        raise SystemExit(f"No parcels for {args.center}")
    shapely.prepare(centre)
    boxes = shapely.box(*parcels.geometry.bounds.values.T)
    near = np.flatnonzero(shapely.dwithin(boxes, centre, args.radius))
    near = near[shapely.distance(shapely.make_valid(parcels.geometry.values[near]), centre) < args.radius]
    parcels = parcels[parcels.kaek5.isin(parcels.kaek5.iloc[near].unique())].copy()

parcels["geometry"] = shapely.make_valid(parcels.geometry.values)
communities = parcels.dissolve("kaek5")[["geometry"]].reset_index()
communities.to_file(f"{args.work}/communities_raw.gpkg")

is_road = parcels.KAEK.str[5:7] == ROAD
plots = parcels.loc[~is_road, ["KAEK", "geometry"]].copy()
plots.to_file(f"{args.work}/parcels.gpkg")

plots["unit"] = plots.KAEK.str[:9]
units = plots.dissolve("unit")[["geometry"]]
units["parcels"] = plots.groupby("unit").size()
units = units.reset_index()
units["geometry"] = [only_polygons(geometry) for geometry in units.geometry]
units["ha"] = units.area / 1e4
units["density"] = units.parcels / units.ha
units.to_file(f"{args.work}/units.gpkg")
print(f"{len(communities)} communities, {len(plots)} parcels, {is_road.sum()} road parcels, {len(units)} units")
