"""Shared by the outline scripts. All geometry work is in GGRS87 / EPSG:2100 (metres)."""
import geopandas as gpd
import shapely

METRES = 2100
LONLAT = 4326


def union(geometries):
    """Union that survives the odd invalid input by repairing it and snapping to a millimetre."""
    try:
        return shapely.union_all(geometries)
    except shapely.errors.GEOSException:
        return shapely.union_all(shapely.make_valid(geometries), grid_size=.001)


def difference(shape, other):
    """Difference that survives an invalid other, such as a sharp-cornered buffer that crosses itself."""
    try:
        return shapely.difference(shape, other)
    except shapely.errors.GEOSException:
        return shapely.difference(shape, shapely.make_valid(other, method="structure", keep_collapsed=False))


def intersection(shape, other):
    """Intersection that survives an invalid shape, such as a sharp-cornered buffer that crosses itself."""
    try:
        return shapely.intersection(shape, other)
    except shapely.errors.GEOSException:
        return shapely.intersection(shapely.make_valid(shape, method="structure", keep_collapsed=False), other)


def only_polygons(geometry):
    """The polygon parts of a geometry, without the stray lines and points an overlay can leave."""
    return shapely.union_all([part for part in shapely.get_parts(geometry) if part.geom_type == "Polygon"])


def fill_holes(polygon, larger_than):
    """The polygon with only its holes above this area (m²) left open."""
    return shapely.Polygon(polygon.exterior,
                           [ring for ring in polygon.interiors if shapely.Polygon(ring).area > larger_than])


def write_geojson(frame, path):
    frame = frame.to_crs(LONLAT)
    frame["geometry"] = shapely.make_valid(shapely.set_precision(frame.geometry.values, 1e-7))
    frame.to_file(path, driver="GeoJSON", COORDINATE_PRECISION=7)


def read(path):
    return gpd.read_file(path)
