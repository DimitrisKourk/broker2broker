"""Step 4: turn the plots into areas that meet along street centre lines, and export them as GeoJSON (EPSG:4326).

Usage: python 4_borders.py <work_dir> <output_dir> [processes, default 2]
Writes communities (KAEK characters 1-5), sectors (1-7), sectors_builtup (the sectors' built-up part) and
builtup_outlines (settlements). Each sector is worked on as two tiles, its built-up part ("c") and the rest ("r").
The tiles stay a coverage throughout: no gaps, no overlaps, neighbours sharing the same edge.
"""
import os
import sys
from multiprocessing import Pool

import geopandas as gpd
import numpy as np
import pandas as pd
import shapely
import shapely.ops
from shapely import STRtree

from geo import difference, fill_holes, only_polygons, read, union, write_geojson

HA = 1e4
STREET = 12                         # streets up to twice this wide (m) inside a tile are filled
STRIP = 10                          # strips narrower than twice this move to the neighbour around them
STRAIGHTEN = (6, 5, 4, 3, 2, 1.2, .6, .2)   # tolerances (m) to straighten a border with, the first that cuts no plot
EDGE = 18                           # how far (m) an outline may reach from its plots, towards the street's centre
MIN_OUTLINE, MAX_HOLE = 1*HA, 2*HA
# an outline with fewer built plots and fewer buildings than these is one farm or factory
MIN_HOUSES, MIN_BUILDINGS = 7, 40


def edges(tiles):
    return shapely.union_all([shapely.set_precision(tile, .01).boundary for tile in tiles], grid_size=.01)


def rebuild(lines, tiles):
    """The tiles again, redrawn from the lines: each closed face goes to the tile it lies in (or all but touches)."""
    faces = np.array(shapely.get_parts(shapely.polygonize([lines])))
    faces = faces[shapely.area(faces) > .0001]
    points = shapely.point_on_surface(faces)
    tree = STRtree(tiles)
    face, tile = tree.query(points, predicate="within")
    owner = np.full(len(faces), -1)
    owner[face] = tile
    nearest = tree.nearest(points)
    close = shapely.distance(points, tiles[nearest]) < 1
    owner = np.where((owner < 0) & close, nearest, owner)
    return np.array([shapely.union_all(faces[owner == i]) for i in range(len(tiles))], dtype=object)


def fill_streets(territory, shapes):
    """Each tile with its own inner streets filled, clear of the others."""
    tree = STRtree(shapes)
    filled = []
    for i, shape in enumerate(shapes):
        closed = shape.buffer(STREET, quad_segs=6).buffer(-STREET, quad_segs=6)
        others = [shapes[j] for j in tree.query(closed.buffer(2)) if j != i]
        filled.append(closed.difference(shapely.union_all(others).buffer(2, join_style="mitre")) if others else closed)
    tree = STRtree(filled)
    tiles = []
    for i, shape in enumerate(shapes):
        others = [filled[j] for j in tree.query(filled[i]) if j != i]
        own = filled[i].difference(shapely.union_all(others)) if others else filled[i]
        tiles.append(only_polygons(shapely.union_all([own, shape]).intersection(territory)))
    for i in range(len(tiles)):
        earlier = [tiles[j] for j in range(i) if tiles[j].intersects(tiles[i])]
        if earlier:
            tiles[i] = only_polygons(tiles[i].difference(shapely.union_all(earlier)))
    return tiles


def join_cells(cells):
    """The union of Voronoi cells: the quick way for shapes that only touch, unless rounding made some overlap."""
    try:
        return shapely.coverage_union_all(cells)
    except shapely.errors.GEOSException:
        return union(cells)


def split_gaps(territory, tiles):
    """The streets left between tiles, shared out to whichever tile is nearest (a Voronoi diagram of their edges)."""
    gap = territory.difference(shapely.union_all(tiles))
    shrunk = [tile.buffer(-.05) for tile in tiles]
    shrunk = np.array([small if not small.is_empty else tile for small, tile in zip(shrunk, tiles)])
    coordinates, tile = shapely.get_coordinates(shapely.segmentize(shrunk, 1.5), return_index=True)
    points = pd.DataFrame(coordinates.round(2), columns=["x", "y"])
    points["tile"] = tile
    points = points.drop_duplicates(["x", "y"])
    cells = np.array(shapely.get_parts(shapely.voronoi_polygons(
        shapely.multipoints(points[["x", "y"]].values), extend_to=territory, ordered=True)))
    shapely.prepare(gap)
    in_gap = shapely.intersects(gap, cells)
    owner = points.tile.values
    shared = []
    for i, tile in enumerate(tiles):
        near = cells[in_gap & (owner == i)]
        # a tile with no street of its own stays as it is: intersecting an empty union can crash GEOS
        parts = [tile, join_cells(near).intersection(gap)] if len(near) else [tile]
        shared.append(only_polygons(shapely.union_all(parts, grid_size=.01)))
    shared = np.array(shared, dtype=object)
    return rebuild(edges(shared), shared)


def move_strips(keys, tiles):
    """Narrow strips go to the neighbour of the same kind that surrounds them. Changes tiles in place."""
    strips = {}     # tile number -> the tile and its strips, found again only once the tile has changed
    for _ in range(3):
        moved = False
        for i, tile in enumerate(tiles):
            if tile.is_empty:
                continue
            if i not in strips or strips[i][0] is not tile:
                core = tile.buffer(-STRIP, join_style="mitre").buffer(STRIP + .5, join_style="mitre")
                strips[i] = tile, shapely.get_parts(difference(tile, core))
            for strip in strips[i][1]:
                if strip.geom_type != "Polygon" or strip.area < 60 or strip.area > .5 * tiles[i].area:
                    continue
                edge = strip.boundary.buffer(.05)
                own = tiles[i].difference(strip).boundary.intersection(edge).length
                best, longest = None, 0
                for j, other in enumerate(tiles):
                    if (j == i or other.is_empty or keys[j][-1] != keys[i][-1]
                            or not shapely.dwithin(other, strip, .5)):
                        continue
                    shared = other.boundary.intersection(edge).length
                    if shared > longest:
                        best, longest = j, shared
                if best is not None and longest > 1.5 * own and longest > .4 * strip.length:
                    tiles[i] = only_polygons(shapely.difference(tiles[i], strip, grid_size=.01))
                    tiles[best] = only_polygons(shapely.union(tiles[best], strip, grid_size=.01))
                    moved = True
        if not moved:
            break


def tile_community(job):
    territory, keys, shapes = job
    tiles = split_gaps(territory, fill_streets(territory, shapes))
    move_strips(keys, tiles)
    return keys, rebuild(edges(tiles), tiles)


PLOTS = PLOT_TREE = None


def share_plots(plots):
    global PLOTS, PLOT_TREE
    PLOTS, PLOT_TREE = plots, STRtree(plots)


def straighten(border):
    """A border between two tiles, straightened piece by piece where that doesn't cut into plots."""
    near = PLOT_TREE.query(border.buffer(12))
    plots = shapely.union_all(PLOTS[near]) if len(near) else shapely.Polygon()
    inner = plots.buffer(-.7)
    shapely.prepare(inner)
    # where the border passes from a street to between two plots, the end of the street stays put
    core = plots.buffer(-.3)
    street = border.difference(core)
    if street.geom_type == "MultiLineString":
        street = shapely.line_merge(street)
    long_parts = [part for part in shapely.get_parts(street) if part.geom_type == "LineString" and part.length > 15]
    cuts = [0.]
    if long_parts and not border.intersection(core).is_empty:
        ends = [shapely.Point(end) for part in long_parts for end in (part.coords[0], part.coords[-1])]
        for at in sorted(border.project(end) for end in ends):
            if at - cuts[-1] > 1 and border.length - at > 1:
                cuts.append(at)
    cuts.append(border.length)
    pieces = [border] if len(cuts) == 2 else [shapely.ops.substring(border, a, b) for a, b in zip(cuts, cuts[1:])]
    joints = [border.coords[0], *(tuple(np.round(piece.coords[0], 2)) for piece in pieces[1:]), border.coords[-1]]
    straight = []
    for piece, start, end in zip(pieces, joints, joints[1:]):
        line = shapely.LineString([start, *list(piece.coords)[1:-1], end])
        already = inner.intersection(line).length
        for tolerance in STRAIGHTEN:
            simple = line.simplify(tolerance)
            if inner.intersection(simple).length <= already * 1.05 + .5:
                break
        straight.append(simple)
    return straight


def settlement_outlines(tiles, raw, plots):
    """The built-up tiles near the raw outline, as whole settlements, without single farms and factories."""
    reach = raw.buffer(EDGE)
    built = tiles[tiles.built].copy()
    built["geometry"] = [only_polygons(tile.intersection(reach)) for tile in built.geometry]
    built = built[~built.geometry.is_empty]
    merged = shapely.get_parts(shapely.union_all(built.geometry.values, grid_size=.01))
    outlines = gpd.GeoDataFrame(geometry=[fill_holes(part, MAX_HOLE) for part in merged if part.area > MIN_OUTLINE],
                                crs=plots.crs)
    houses = plots[plots.house].copy()
    houses["geometry"] = houses.representative_point()
    counted = gpd.sjoin(houses[["buildings", "geometry"]], outlines, predicate="within").groupby("index_right")
    outlines["houses"] = counted.size()
    outlines["buildings"] = counted.buildings.sum()
    outlines = outlines[(outlines.houses >= MIN_HOUSES) | (outlines.buildings >= MIN_BUILDINGS)][["geometry"]]
    outlines = outlines.iloc[np.argsort(-outlines.area.values, kind="stable")].reset_index(drop=True)
    kept = outlines.union_all()
    built["geometry"] = [only_polygons(tile.intersection(kept)) for tile in built.geometry]
    return outlines, built[built.area > 300][["kaek7", "geometry"]]


def main():
    work, out = sys.argv[1:3]
    processes = int(sys.argv[3]) if len(sys.argv) > 3 else 2
    os.makedirs(out, exist_ok=True)
    plots = read(f"{work}/parcels_classified.gpkg")
    raw = read(f"{work}/outline_raw.gpkg").union_all()
    territories = read(f"{work}/communities_raw.gpkg").set_index("kaek5").geometry
    shapes = np.asarray(plots.geometry.values)
    groups = plots.groupby(plots.KAEK.str[:7] + np.where(plots.inside, "c", "r")).indices

    jobs = []
    for code, territory in territories.items():
        keys = sorted(key for key in groups if key[:5] == code)
        if keys:
            jobs.append((territory, keys, [union(shapes[groups[key]]) for key in keys]))
    jobs.sort(key=lambda job: -len(job[1]))     # the slowest first, so no process ends up alone with one
    with Pool(processes) as pool:
        done = pool.map(tile_community, jobs, chunksize=1)
    keys = [key for community, _ in done for key in community]
    tiles = np.concatenate([community for _, community in done])
    print(f"{len(keys)} tiles", flush=True)

    # one coverage out of the communities', then every border straightened once for both its sides
    tiles = rebuild(edges(tiles), tiles)
    borders = shapely.get_parts(shapely.line_merge(edges(tiles)))
    with Pool(processes, initializer=share_plots, initargs=(shapes,)) as pool:
        straight = [line for lines in pool.imap(straighten, borders, chunksize=20) for line in lines]
    final = rebuild(shapely.union_all(straight), tiles)
    total = shapely.union_all(territories.values).area
    covered = sum(tile.area for tile in final)
    print(f"covers {covered / 1e6:.3f} of {total / 1e6:.3f} km²; "
          f"empty: {[key for key, tile in zip(keys, final) if tile.is_empty] or 'none'}")
    if not shapely.coverage_is_valid(final):
        raise SystemExit("The tiles overlap or their edges don't match: nothing written")

    tiles = gpd.GeoDataFrame({"kaek7": [key[:7] for key in keys], "built": [key[-1] == "c" for key in keys]},
                             geometry=list(final), crs=plots.crs)
    tiles = tiles[~tiles.geometry.is_empty]
    outlines, sectors_builtup = settlement_outlines(tiles, raw, plots)
    sectors = tiles.dissolve("kaek7").reset_index()[["kaek7", "geometry"]]
    for frame in (sectors, sectors_builtup):
        frame["kaek5"] = frame.kaek7.str[:5]
    communities = sectors.dissolve("kaek5").reset_index()[["kaek5", "geometry"]]
    outlines["outline_id"] = range(1, len(outlines) + 1)    # a row number: changes from run to run
    for name, frame in (("communities", communities), ("sectors", sectors), ("sectors_builtup", sectors_builtup),
                        ("builtup_outlines", outlines)):
        frame["area_ha"] = (frame.area / HA).round(2)
        write_geojson(frame, f"{out}/{name}.geojson")
        print(f"{len(frame)} {name}")


if __name__ == "__main__":
    main()
