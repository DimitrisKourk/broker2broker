"""Get the parcels the cadastre has posted for owners to check (ΑΝΑΡΤΗΣΗ), for a prefecture that data.gov.gr's file
mostly lacks, and join them to that file's own parcels there, ready for region.py. With "operating" at the end, get the
final parcels on the cadastre's own map (ΛΕΙΤΟΥΡΓΟΥΝ) instead, where the file lacks some of those; with "preliminary",
the ones from before posting (ΠΡΟΚΑΤΑΡΚΤΙΚΑ).

Usage: python posted_parcels.py <prefecture, KAEK characters 1-2> <operating parcels.shp> <folder> [posted|operating|preliminary]
Writes <folder>/parcels.gpkg. The downloaded pages stay in <folder>/pages, so an interrupted download carries on where it
stopped; delete them to get newer data. Posted parcels are not final: owners can still object. See README.md, Licences.
"""
import json
import sys
import time
import urllib.parse
import urllib.request
from pathlib import Path

import geopandas as gpd
import pandas as pd
import pyogrio

from geo import LONLAT, METRES

# the layer behind maps.ktimatologio.gr; it gives at most 2000 parcels at a time
URL = "https://services-eu1.arcgis.com/40tFGWzosjaLJpmn/arcgis/rest/services/GEOTEMAXIA_{}_ON_gdb/FeatureServer/0/query"
LAYERS = {"posted": "ANARTHSH", "operating": "LEITOURGOUN", "preliminary": "PROKATARKTIKA"}
PAGE = 2000
PAUSE = 1           # seconds between requests: it's a public server
TRIES = 4


def ask(url, **query):
    for attempt in range(1, TRIES + 1):
        try:
            with urllib.request.urlopen(url, urllib.parse.urlencode(query).encode(), timeout=90) as response:
                answer = json.load(response)
            if "error" not in answer:
                time.sleep(PAUSE)
                return answer
            problem = answer["error"]
        except (OSError, ValueError) as error:
            problem = error
        print(f"try {attempt} failed: {problem}", flush=True)
        time.sleep(10 * attempt)
    raise SystemExit("The server keeps failing: run again later to carry on")


def download(url, prefecture, pages, have):
    """The layer's parcels whose KAEK isn't in have."""
    where = f"KAEK LIKE '{prefecture}%'"
    expected = ask(url, where=where, returnCountOnly="true", f="json")["count"]
    # each page becomes a table straight away: a big prefecture's raw pages take too much memory together
    parts, count, last = [], 0, 0
    while True:
        path = pages / f"{last}.geojson"        # named after the last OBJECTID before it
        if path.exists():
            page = json.loads(path.read_text())["features"]
        else:
            page = ask(url, where=f"{where} AND OBJECTID > {last}", outFields="OBJECTID,KAEK",
                       orderByFields="OBJECTID", resultRecordCount=PAGE, outSR=LONLAT, geometryPrecision=8,
                       f="geojson")["features"]
            if page:
                partial = path.with_name(path.name + ".part")
                partial.write_text(json.dumps({"type": "FeatureCollection", "features": page}))
                partial.replace(path)
        if not page:
            break
        table = gpd.GeoDataFrame.from_features(page, crs=LONLAT)[["KAEK", "geometry"]]
        parts.append(table[table.geometry.notna() & ~table.KAEK.isin(have)].to_crs(METRES))
        count += len(page)
        last = max(feature["properties"]["OBJECTID"] for feature in page)
        print(f"{count} of {expected}", flush=True)
    if count != expected:
        raise SystemExit(f"Got {count} parcels, not {expected}: the layer has changed, delete {pages}")
    return gpd.GeoDataFrame(pd.concat(parts, ignore_index=True))


def main():
    if len(sys.argv) not in (4, 5) or sys.argv[4:] not in ([], *([name] for name in LAYERS)):
        raise SystemExit(__doc__)
    prefecture, shp, folder, layer = sys.argv[1], sys.argv[2], Path(sys.argv[3]), (sys.argv[4:] or ["posted"])[0]
    if len(prefecture) != 2 or not prefecture.isdigit():
        raise SystemExit("The prefecture is the KAEK's first two digits")
    pages, target = folder / "pages", folder / "parcels.gpkg"
    pages.mkdir(parents=True, exist_ok=True)
    where = f"KAEK LIKE '{prefecture}%'"
    # where both have a parcel, the file's counts
    have = set(pyogrio.read_dataframe(shp, columns=["KAEK"], where=where, read_geometry=False).KAEK)
    extra = download(URL.format(LAYERS[layer]), prefecture, pages, have)
    # one after the other, so they're never in memory together
    target.unlink(missing_ok=True)
    extra.to_file(target)
    added = len(extra)
    del extra
    operating = pyogrio.read_dataframe(shp, columns=["KAEK"], where=where).set_crs(METRES, allow_override=True)
    operating[["KAEK", "geometry"]].to_file(target, mode="a")
    print(f"{len(operating)} parcels from the file and {added} from the {layer} layer in {target}")


if __name__ == "__main__":
    main()
