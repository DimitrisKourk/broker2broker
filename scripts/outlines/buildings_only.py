"""Settlement outlines from the buildings alone, for places the cadastre has no parcels for yet. A stand-in for steps 1
to 4: rougher, as the edges follow houses instead of streets and plots, and without sectors.

Usage: python buildings_only.py <name> <parcels_out_dir> <ELSTAT code prefix> [<prefix> ...]
       python buildings_only.py dodekanisa_ktiria ../../db/data/cadastre/out/notiou_egaiou 6901 6401 6105
The prefixes are of ELSTAT's community codes (LAU2021.shp). Land that <parcels_out_dir>'s communities cover is left out,
so an outline made from parcels is never doubled. Runs steps 2 and 5 itself and leaves db/data/cadastre/out/<name> ready
for step 6. In its files kaek5 holds ELSTAT's community code, not a KAEK.
"""
import json
import subprocess
import sys
from importlib import import_module
from pathlib import Path

import geopandas as gpd
import numpy as np
import shapely
from scipy.sparse import coo_matrix
from scipy.sparse.csgraph import connected_components
from shapely import STRtree

from geo import METRES, difference, fill_holes, intersection, only_polygons, read, write_geojson

steps = import_module("3_outlines")     # its name starts with a digit
HERE = Path(__file__).resolve().parent
DATA = HERE.parents[1] / "db/data"

# metres. Gaps up to twice CLOSE are closed; the land kept around a building; narrower strips than twice THIN_STRIP go;
# how much the edge is straightened. Compared with the outlines made from parcels on the islands around (README.md,
# Building-only outlines)
CLOSE, MARGIN, THIN_STRIP, SIMPLIFY = 30, 12, 8, 3
MIN_PIECE = 2000        # m²: smaller leftovers of an outline cut at a community border are dropped


def draw(buildings):
    """The shapes around the groups of at least MIN_HOUSES buildings."""
    shapes = buildings.geometry.values
    pairs = STRtree(shapes).query(shapes, predicate="dwithin", distance=steps.CLUSTER_GAP)
    graph = coo_matrix((np.ones(pairs.shape[1]), pairs), shape=(len(shapes), len(shapes)))
    group = connected_components(graph, directed=False)[1]
    shapes = shapes[np.bincount(group)[group] >= steps.MIN_HOUSES]
    closed = shapely.union_all(shapely.buffer(shapes, CLOSE + MARGIN, quad_segs=4)).buffer(-CLOSE, quad_segs=4)
    opened = closed.buffer(-THIN_STRIP, join_style="mitre").buffer(THIN_STRIP, join_style="mitre")
    drawn = only_polygons(intersection(opened, closed)).simplify(SIMPLIFY)
    parts = [fill_holes(part, steps.MAX_HOLE) for part in shapely.get_parts(shapely.make_valid(drawn))
             if part.geom_type == "Polygon"]
    return [part for part in parts if part.area >= steps.MIN_SETTLEMENT]


def load_communities(prefixes, parcels_dir):
    """ELSTAT's communities with these code prefixes, without the land that has parcels."""
    source = next((DATA / "elstat").rglob("LAU2021.shp"), None)
    if source is None:
        raise SystemExit("LAU2021.shp is not under db/data/elstat (see db/data/README.md)")
    communities = gpd.read_file(source).to_crs(METRES)
    for prefix in prefixes:
        if not communities.KAL2022.str.startswith(prefix).any():
            raise SystemExit(f"No ELSTAT community starts with {prefix}")
    communities = communities[communities.KAL2022.str.startswith(tuple(prefixes))]
    communities = communities[["KAL2022", "geometry"]].rename(columns={"KAL2022": "kaek5"})
    parcels = read(f"{parcels_dir}/communities.geojson").to_crs(METRES)
    parcels = shapely.union_all(shapely.make_valid(parcels.geometry.values)).buffer(1)
    communities["geometry"] = [only_polygons(difference(shape, parcels)) for shape in communities.make_valid()]
    return communities[~communities.is_empty].reset_index(drop=True)


def main():
    if len(sys.argv) < 4:
        raise SystemExit(__doc__)
    name, parcels_dir, *prefixes = sys.argv[1:]
    work, out = DATA / "cadastre/work" / name, DATA / "cadastre/out" / name
    work.mkdir(parents=True, exist_ok=True)
    out.mkdir(parents=True, exist_ok=True)

    communities = load_communities(prefixes, parcels_dir)
    communities.to_file(work / "communities_raw.gpkg")
    subprocess.run([sys.executable, HERE / "2_buildings.py", work], check=True)

    shapes = gpd.GeoDataFrame(geometry=draw(steps.load_buildings(work)), crs=METRES)
    built = gpd.overlay(shapes, communities, keep_geom_type=True).explode()
    built = built[built.area >= MIN_PIECE][["kaek5", "geometry"]].reset_index(drop=True)
    write_geojson(communities, out / "communities.geojson")
    write_geojson(built, out / "sectors_builtup.geojson")
    # step 6 reads every area's sectors: there are none here
    (out / "sectors.geojson").write_text(json.dumps({"type": "FeatureCollection", "features": []}))
    print(f"{len(built)} built-up pieces, {built.area.sum() / 1e4:.0f} ha", flush=True)
    subprocess.run([sys.executable, HERE / "5_link.py", out], check=True)


if __name__ == "__main__":
    main()
