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
    (23.7851, 38.0295): "OTA-SET-09842",  # Μαρούσι south of the Olympic stadium
    (23.0033, 40.5873): "OTA-SET-00938",  # the east of Πυλαία, joined to Πανόραμα
    (23.7695, 37.9455): "OTA-SET-09832",  # the part of Βύρωνας below Υμηττός, joined to Ηλιούπολη
    (22.4077, 38.8271): "OTA-SET-04567",  # the bigger part of Γοργοπόταμος, down the road from its point
    (23.6045, 38.012): "OTA-SET-09871",   # Σκαραμαγκάς east of the shipyards
    (23.7424, 37.906): "OTA-SET-09877",   # Ελληνικό north of the old airport
    (25.7136, 41.0233): "OTA-SET-00135",  # the planned housing east of Σάπες
    (22.4107, 38.9231): "OTA-SET-04544",  # the planned housing west of Λαμία
    (22.8218, 40.4962): "OTA-SET-00861",  # Αγγελοχώρι by the harbour
    (24.9621, 40.9779): "OTA-SET-00687",  # the houses east of Άβδηρα
    (24.0427, 41.0522): "OTA-SET-00296",  # the houses in the fields by Φωτολίβος
    # checked on satellite images: housing 400 m to 1.9 km from the rest of its settlement, in the same KAEK community
    (23.219, 37.3837): "OTA-SET-08562",  # Άγιοι Ανάργυροι, 18 ha
    (23.9694, 38.2687): "OTA-SET-09983",  # Άγιοι Δημήτριος και Παντελεήμων, 20 ha
    (23.181, 37.2982): "OTA-SET-08554",  # Άγιος Αιμιλιανός, 12 ha
    (22.9936, 37.4847): "OTA-SET-08388",  # Ίρια, 13 ha
    (25.8327, 40.852): "OTA-SET-00304",  # Αλεξανδρούπολη, 68 ha
    (25.9347, 40.8568): "OTA-SET-00304",  # Αλεξανδρούπολη, 40 ha
    (25.9309, 40.8523): "OTA-SET-00304",  # Αλεξανδρούπολη, 13 ha
    (22.8891, 37.93): "OTA-SET-08577",  # Αρχαίο Λιμάνι, 25 ha
    (22.8707, 37.9287): "OTA-SET-08577",  # Αρχαίο Λιμάνι, 12 ha
    (23.5686, 38.0803): "OTA-SET-10076",  # Ασπρόπυργος, 121 ha
    (27.011, 36.9809): "OTA-SET-11183",  # Βαθύς, 24 ha
    (22.6867, 40.7193): "OTA-SET-00952",  # Γέφυρα, 31 ha
    (22.4195, 40.8178): "OTA-SET-01327",  # Γιαννιτσά, 54 ha
    (22.3766, 40.8759): "OTA-SET-01331",  # Ελευθεροχώρι, 10 ha
    (23.7301, 37.8839): "OTA-SET-09877",  # Ελληνικό, 32 ha
    (22.8874, 40.4264): "OTA-SET-00858",  # Επανομή, 64 ha
    (22.8969, 40.4092): "OTA-SET-00858",  # Επανομή, 53 ha
    (23.0473, 40.5474): "OTA-SET-00863",  # Θέρμη, 56 ha
    (23.9441, 37.6799): "OTA-SET-10019",  # Θυμάρι, 17 ha
    (24.0157, 38.1594): "OTA-SET-09979",  # Κάτω Σούλι, 14 ha
    (24.0349, 37.6651): "OTA-SET-09913",  # Κάτω Σούνιο, 13 ha
    (22.8677, 39.7181): "OTA-SET-03547",  # Κάτω Σωτηρίτσα, 12 ha
    (23.0345, 37.9777): "OTA-SET-08655",  # Καλλιθέα, 15 ha
    (23.9754, 40.7395): "OTA-SET-00604",  # Καριανή, 14 ha
    (23.9637, 40.742): "OTA-SET-00604",  # Καριανή, 11 ha
    (23.96, 40.7458): "OTA-SET-00604",  # Καριανή, 10 ha
    (23.2376, 37.3501): "OTA-SET-08564",  # Κουβέρτα, 15 ha
    (23.3282, 40.194): "OTA-SET-01787",  # Νέα Ποτείδαια, 28 ha
    (23.336, 40.1909): "OTA-SET-01787",  # Νέα Ποτείδαια, 17 ha
    (24.8678, 41.133): "OTA-SET-00627",  # Ξάνθη, 34 ha
    (21.5201, 38.156): "OTA-SET-06611",  # Παραλία Νιφοραιίκων, 13 ha
    (24.6302, 40.79): "OTA-SET-00508",  # Σκάλα Ραχωνίου, 12 ha
    (23.7242, 40.6584): "OTA-SET-00805",  # Σταυρός, 39 ha
    (23.0878, 37.923): "OTA-SET-13620",  # Στενό, 16 ha
    (23.1298, 40.288): "OTA-SET-01800",  # Σωζόπολη, 83 ha
    (21.8007, 39.5389): "OTA-SET-04309",  # Τρίκαλα, 60 ha
    (21.7664, 39.5267): "OTA-SET-04309",  # Τρίκαλα, 30 ha
    (21.7742, 39.5292): "OTA-SET-04309",  # Τρίκαλα, 21 ha
    (23.3472, 40.9844): "OTA-SET-01554",  # Τριανταφυλλιά, 14 ha
    (21.5289, 38.9391): "OTA-SET-05587",  # Τριπόταμο, 12 ha
    (23.6543, 38.4669): "OTA-SET-04969",  # Χαλκίδα, 13 ha
    # the same, but part of a settlement of another KAEK community than their own
    (23.5237, 38.0565): "OTA-SET-10073",  # Ελευσίνα, 55 ha in the community of Μάνδρα
    (23.2045, 37.3491): "OTA-SET-08565",  # Πετροθάλασσα Ερμιόνης, 42 ha in the community of Πετροθάλασσα
    (20.8156, 39.6895): "OTA-SET-02406",  # Εξοχή, 41 ha in the community of Ασπρόχωμα
    (23.6297, 38.4403): "OTA-SET-04993",  # Νέα Λάμψακος, 33 ha in the community of Μύτικας
    (23.7163, 38.3243): "OTA-SET-10069",  # Καμάρι, 26 ha in the community of Αγία Αικατερίνη
    (23.8342, 38.1635): "OTA-SET-10047",  # Δροσοπηγή, 18 ha in the community of Κοσμοθέα
    (23.6496, 38.4032): "OTA-SET-04988",  # Άγιος Νικόλαος, 18 ha in the community of Βασιλικό
    (23.3796, 39.9884): "OTA-SET-01765",  # Σκάλα Φούρκας, 17 ha in the community of Καλάνδρα
    (23.7299, 40.3512): "OTA-SET-01741",  # Άσσα, 16 ha in the community of Πυργαδίκια
    (21.8227, 38.311): "OTA-SET-06439",  # Άγιος Βασίλειος, 15 ha in the community of Πλατάνι
    (21.7647, 38.2026): "OTA-SET-06430",  # Άγιος Στέφανος, 13 ha in the community of Μαυρομανδήλα
    (23.0005, 40.6528): "OTA-SET-00933",  # Πεύκα, 13 ha in the community of Ασβεστοχώρι
    (22.9469, 40.7098): "OTA-SET-00966",  # Νεόκαστρο, 12 ha in the community of Ευκαρπία
    (22.9688, 37.9156): "OTA-SET-08579",  # Άγιος Κοσμάς, 12 ha in the community of Κυράς Βρύση
    (20.86, 37.7195): "OTA-SET-06123",  # Λαγανάς, 11 ha in the community of Λιθακιά
    (21.4801, 37.6697): "OTA-SET-07529",  # Κολιρέικες Παράγκες, 10 ha in the community of Βαρβάσαινα
    # the settlement's own point falls just outside, and a smaller one's inside
    (26.2911, 37.6235): "OTA-SET-10526",  # Άγιος Κήρυκος on Ικαρία, 23 m from its point; the rule gave it to Άγιος Παντελεήμονας
    (25.0719, 39.8599): "OTA-SET-10642",  # Πλατύ on Λήμνος, 1 m from its point; the rule gave it to Παραλία Πλατέος
    (19.8158, 39.7945): "OTA-SET-05838",  # Αχαράβη on Κέρκυρα, 22 m from its point; the rule gave it to Άγιος Στέφανος
    (28.2200, 36.4360): "OTA-SET-11740",  # Ρόδος, 71 m from its point in the building-only outlines; the rule gave it to Σγουρού
}
# pieces that don't, or may not, belong to the settlement within NEAR of them, left without one: (lon, lat) inside the piece
KEEP_OUT = [
    (23.56, 38.077),     # by Ασπρόπυργος, next to Ελευσίνα's airfield
    (22.8954, 40.4181),  # the coast of Επανομή, scattered
    (24.8626, 41.1273),  # between Ξάνθη and Εύμοιρο
    (22.8686, 39.712),   # between Κάτω Σωτηρίτσα and Αγιόκαμπος
    (23.0813, 37.9164),  # the coast by Στενό
    (23.0791, 37.9178),  # the same, behind it
    (22.9505, 40.7048),  # industrial, by Ευκαρπία and Νεόκαστρο
    (20.8559, 37.7117),  # the coast between Λιθακιά and Λαγανάς
    (23.5071, 38.0597),  # industrial, across the motorway from Ελευσίνα
    (23.5063, 38.0628),  # industrial, across the motorway from Ελευσίνα
    (23.5114, 38.0642),  # industrial, across the motorway from Ελευσίνα
    (23.5061, 38.0656),  # industrial, across the motorway from Ελευσίνα
    (23.5138, 38.0599),  # industrial, across the motorway from Ελευσίνα
]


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


def pieces_at(shapes, lonlats):
    """(piece, which of the points) for each of these (lon, lat) points that is in one of the pieces."""
    points = gpd.GeoSeries(gpd.points_from_xy(*zip(*lonlats)), crs=LONLAT).to_crs(METRES)
    return [(int(piece), i) for i, point in enumerate(points) for piece in np.flatnonzero(shapely.contains(shapes, point))]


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
    # before BY_HAND, whose pieces come on top of the one next to the settlement's point
    without = np.flatnonzero(~settlements.location_id.isin(location.dropna()).values)
    for piece, i in pieces_at(shapes, BY_HAND):
        location[piece] = list(BY_HAND.values())[i]
    # a settlement whose point falls just outside takes the piece nearest to it, if no other settlement has it
    for i in without:
        distance = np.where(location.isna(), shapely.distance(shapes, points[i]), np.inf)
        if len(distance) and distance.min() <= NEAR:
            location[int(distance.argmin())] = settlements.location_id.iloc[i]
    # the rest of a settlement that is in several pieces, working outwards
    kept_out = [piece for piece, _ in pieces_at(shapes, KEEP_OUT)]
    while True:
        linked, loose = np.flatnonzero(location.notna()), np.setdiff1d(np.flatnonzero(location.isna()), kept_out)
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
