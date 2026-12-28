"""Step 3: decide plot by plot what is built-up, and draw the raw outlines around it.

Usage: python 3_outlines.py <work_dir>
The thresholds were tuned against satellite images of Lamia (see README.md). A plot below is a parcel that isn't a road.
"""
import sys

import geopandas as gpd
import numpy as np
import pandas as pd
import shapely
from scipy.sparse import coo_matrix
from scipy.sparse.csgraph import connected_components
from shapely import STRtree

from geo import fill_holes, intersection, read

HA = 1e4

# buildings counted
MIN_BUILDING = 45               # m²
MIN_CONFIDENCE = .8
# rows of long thin shapes are solar panels or greenhouses: this long (m), this many times longer than wide, and at
# least this many (itself included) within this distance
THIN_LENGTH, THIN_RATIO, ROW_COUNT, ROW_DISTANCE = 18, 4.5, 4, 60

# a built plot holds a building and is small, or medium and covered enough
SMALL_PLOT, MAX_PLOT, MIN_COVER = 2500, 6000, .12
# an estate: many buildings on one big plot (blocks of flats, not warehouses)
ESTATE_BUILDINGS, ESTATE_PER_HA, ESTATE_COVER, ESTATE_MAX, ESTATE_MEAN_BUILDING = 5, 5, .1, 8*HA, 900
# an empty plot counts in a town-plan unit: many small parcels, some of them built
PLAN_DENSITY, PLAN_MAX_HA, PLAN_BUILT = 8, 2, .08

# a settlement: plots this close (m) to each other, with at least so many houses and so much land
CLUSTER_GAP, MIN_HOUSES, MIN_SETTLEMENT = 42, 9, .8*HA

# drawing: gaps (roads) up to twice CLOSE are closed, strips under twice THIN_STRIP removed, holes under MAX_HOLE filled
CLOSE, THIN_STRIP, MAX_HOLE = 24, 14, 16*HA


def load_buildings(work):
    """The buildings big and certain enough to count, without the rows of panels and greenhouses."""
    buildings = read(f"{work}/buildings.gpkg")
    certain = buildings.confidence.fillna(1) >= MIN_CONFIDENCE      # null: not measured
    buildings = buildings[(buildings.m2 >= MIN_BUILDING) & certain].reset_index(drop=True)
    corners = [shapely.get_coordinates(box) for box in shapely.minimum_rotated_rectangle(buildings.geometry.values)]
    sides = np.array([[np.hypot(*(c[1] - c[0])), np.hypot(*(c[2] - c[1]))] for c in corners])
    width, length = sides.min(1), sides.max(1)
    thin = np.flatnonzero((length / width > THIN_RATIO) & (length > THIN_LENGTH))
    centres = shapely.centroid(buildings.geometry.values)[thin]
    pairs = STRtree(centres).query(centres, predicate="dwithin", distance=ROW_DISTANCE)
    rows = thin[np.bincount(pairs[0], minlength=len(thin)) >= ROW_COUNT]
    print(f"{len(buildings)} buildings used, {len(rows)} of them dropped as rows of panels or greenhouses")
    return buildings.drop(index=rows).reset_index(drop=True)


def add_buildings(plots, buildings):
    """Each plot's covered area, and how many buildings it holds (a building counts on the plot it covers most of)."""
    shapes, footprints = plots.geometry.values, buildings.geometry.values
    building, plot = STRtree(shapes).query(footprints, predicate="intersects")
    overlap = pd.DataFrame({"building": building, "plot": plot,
                            "m2": shapely.area(shapely.intersection(footprints[building], shapes[plot]))})
    main = overlap.sort_values("m2").groupby("building").tail(1)
    plots["covered"] = overlap.groupby("plot").m2.sum().reindex(plots.index).fillna(0)
    plots["buildings"] = main.groupby("plot").size().reindex(plots.index).fillna(0).astype(int)


def classify(plots, units):
    """house: the plot is built. houses: what it counts for. plan: an ordinary plot of a town-plan unit."""
    cover = plots.covered / plots.m2
    house = (plots.buildings > 0) & ((plots.m2 <= SMALL_PLOT) | (cover >= MIN_COVER)) & (plots.m2 <= MAX_PLOT)
    estate = ((plots.buildings >= ESTATE_BUILDINGS) & (plots.buildings / plots.m2 * HA >= ESTATE_PER_HA)
              & (cover >= ESTATE_COVER) & (plots.m2 <= ESTATE_MAX)
              & (plots.covered / plots.buildings.clip(lower=1) <= ESTATE_MEAN_BUILDING))
    plots["house"] = house | estate
    plots["houses"] = np.where(estate, plots.buildings, plots.house.astype(int))
    plots["unit_ha"] = plots.unit.map(units.ha)
    plots["plan"] = ((plots.unit.map(units.density) >= PLAN_DENSITY) & (plots.unit_ha <= PLAN_MAX_HA)
                     & (plots.m2 <= SMALL_PLOT))
    plots["unit_built"] = plots.groupby("unit").house.transform("mean")


def clusters(shapes, mask):
    """The masked plots' indexes, and which cluster of nearby plots each is in."""
    index = np.flatnonzero(mask)
    pairs = STRtree(shapes[index]).query(shapes[index], predicate="dwithin", distance=CLUSTER_GAP)
    graph = coo_matrix((np.ones(pairs.shape[1]), pairs), shape=(len(index), len(index)))
    return index, connected_components(graph, directed=False)[1]


def touching(shapes, inside, candidates, distance):
    """The candidates near the plots inside, and how much of each one's edge is within the distance of them."""
    reach = shapely.buffer(shapes[inside], distance)
    candidate, other = STRtree(reach).query(shapes[candidates], predicate="intersects")
    # each candidate against only the plots it's near: one shape of the whole town is far slower to cut with
    order = np.argsort(candidate, kind="stable")
    found, starts = np.unique(candidate[order], return_index=True)
    near = np.array([shapely.union_all(reach[group]) for group in np.split(other[order], starts[1:])], dtype=object)
    candidates = candidates[found]
    edges = shapely.boundary(shapely.simplify(shapes[candidates], .5))
    share = shapely.length(shapely.intersection(edges, near[:len(found)])) / np.maximum(shapely.length(edges), 1)
    return candidates, share


def grow(plots, shapes):
    """Which plots are in a settlement: the clusters of built plots, then the gaps in and around them filled in."""
    m2, houses = plots.m2.values, plots.houses.values
    has_building, plan = plots.buildings.values > 0, plots.plan.values
    index, cluster = clusters(shapes, plots.house.values | (plan & (plots.unit_built.values >= PLAN_BUILT)))
    inside = np.zeros(len(plots), bool)
    inside[index] = (np.bincount(cluster, weights=houses[index]) >= MIN_HOUSES)[cluster]

    # small plots join when enough of their edge touches the settlement; a unit mostly inside is completed
    unit_m2 = plots.groupby("unit").m2.transform("sum").values
    for _ in range(4):
        before = inside.sum()
        near, share = touching(shapes, inside, np.flatnonzero(~inside & (m2 <= MAX_PLOT)), 13)
        size = m2[near]
        inside[near[((share >= .75) & (size <= 4000)) | ((share >= .6) & (size <= 1500))
                    | ((share >= .4) & has_building[near] & (size <= 4000)) | (plan[near] & (share >= .35))]] = True
        unit_inside = pd.Series(np.where(inside, m2, 0)).groupby(plots.unit.values).transform("sum").values
        inside |= (unit_inside / unit_m2 >= .65) & (plots.unit_ha.values <= 2.5)
        if inside.sum() - before < 15:
            break
    # bigger land only when it's all but surrounded
    near, share = touching(shapes, inside, np.flatnonzero(~inside & (m2 > 1500) & (m2 <= 6*HA)), 24)
    inside[near[share >= .93]] = True

    index, cluster = clusters(shapes, inside)
    big_enough = ((np.bincount(cluster, weights=houses[index]) >= MIN_HOUSES)
                  & (np.bincount(cluster, weights=m2[index]) >= MIN_SETTLEMENT))
    inside[index] = big_enough[cluster]
    return inside


def draw(plots, shapes, inside):
    """The outlines around the plots inside, never over a sizeable plot outside."""
    closed = shapely.union_all(shapely.buffer(shapes[inside], CLOSE, quad_segs=6)).buffer(-CLOSE, quad_segs=6)
    outside = shapely.union_all(shapes[~inside & (plots.m2.values > 400)])
    closed = closed.difference(outside.buffer(.5))
    opened = closed.buffer(-THIN_STRIP, join_style="mitre").buffer(THIN_STRIP + .5, join_style="mitre")
    outlines = [fill_holes(part, MAX_HOLE) for part in shapely.get_parts(intersection(opened, closed))
                if part.geom_type == "Polygon"]
    built = plots.houses.values > 0
    points = STRtree(shapely.point_on_surface(shapes[built]))
    houses = plots.houses.values[built]
    return [outline for outline in outlines
            if outline.area > MIN_SETTLEMENT and houses[points.query(outline, predicate="contains")].sum() >= MIN_HOUSES]


def main():
    work = sys.argv[1]
    units = read(f"{work}/units.gpkg").set_index("unit")
    plots = read(f"{work}/parcels.gpkg")
    plots["unit"] = plots.KAEK.str[:9]
    plots["m2"] = plots.area
    add_buildings(plots, load_buildings(work))
    classify(plots, units)
    shapes = np.asarray(plots.geometry.values)
    outlines = draw(plots, shapes, grow(plots, shapes))

    frame = gpd.GeoDataFrame({"ha": [outline.area / HA for outline in outlines]}, geometry=outlines, crs=plots.crs)
    frame.sort_values("ha", ascending=False).to_file(f"{work}/outline_raw.gpkg")
    # a plot belongs to the settlement when most of it is inside the drawn outline
    area = shapely.union_all(outlines)
    shapely.prepare(area)
    plots["inside"] = shapely.contains(area, shapely.point_on_surface(shapes))
    # only a plot the outline cuts through needs measuring
    cut = np.flatnonzero(plots.inside.values & ~shapely.covers(area, shapes))
    most = shapely.area(shapely.intersection(shapes[cut], area)) / plots.m2.values[cut] > .5
    plots.loc[plots.index[cut[~most]], "inside"] = False
    plots[["KAEK", "buildings", "house", "inside", "geometry"]].to_file(f"{work}/parcels_classified.gpkg")
    print(f"{len(frame)} raw outlines, {frame.ha.sum():.0f} ha")


if __name__ == "__main__":
    main()
