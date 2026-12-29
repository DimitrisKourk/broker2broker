"""Get the parcels the cadastre has posted for owners to check (ΑΝΑΡΤΗΣΗ), for a prefecture that data.gov.gr's file
mostly lacks, and join them to that file's own parcels there, ready for region.py.

Usage: python posted_parcels.py <prefecture, KAEK characters 1-2> <operating parcels.shp> <folder>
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
LAYER = ("https://services-eu1.arcgis.com/40tFGWzosjaLJpmn/arcgis/rest/services/GEOTEMAXIA_ANARTHSH_ON_gdb/"
         "FeatureServer/0/query")
PAGE = 2000
PAUSE = 1           # seconds between requests: it's a public server
TRIES = 4


def ask(**query):
    for attempt in range(1, TRIES + 1):
        try:
            with urllib.request.urlopen(LAYER, urllib.parse.urlencode(query).encode(), timeout=90) as response:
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


def download(prefecture, pages):
    where = f"KAEK LIKE '{prefecture}%'"
    expected = ask(where=where, returnCountOnly="true", f="json")["count"]
    # each page becomes a table straight away: a big prefecture's raw pages take too much memory together
    parts, count, last = [], 0, 0
    while True:
        path = pages / f"{last}.geojson"        # named after the last OBJECTID before it
        if path.exists():
            page = json.loads(path.read_text())["features"]
        else:
            page = ask(where=f"{where} AND OBJECTID > {last}", outFields="OBJECTID,KAEK", orderByFields="OBJECTID",
                       resultRecordCount=PAGE, outSR=LONLAT, geometryPrecision=8, f="geojson")["features"]
            if page:
                partial = path.with_name(path.name + ".part")
                partial.write_text(json.dumps({"type": "FeatureCollection", "features": page}))
                partial.replace(path)
        if not page:
            break
        parts.append(gpd.GeoDataFrame.from_features(page, crs=LONLAT)[["KAEK", "geometry"]].to_crs(METRES))
        count += len(page)
        last = max(feature["properties"]["OBJECTID"] for feature in page)
        print(f"{count} of {expected}", flush=True)
    if count != expected:
        raise SystemExit(f"Got {count} parcels, not {expected}: the layer has changed, delete {pages}")
    return gpd.GeoDataFrame(pd.concat(parts, ignore_index=True))


def main():
    prefecture, shp, folder = sys.argv[1], sys.argv[2], Path(sys.argv[3])
    if len(prefecture) != 2 or not prefecture.isdigit():
        raise SystemExit("The prefecture is the KAEK's first two digits")
    pages = folder / "pages"
    pages.mkdir(parents=True, exist_ok=True)
    posted = download(prefecture, pages)
    posted = posted[posted.geometry.notna()]
    operating = pyogrio.read_dataframe(shp, columns=["KAEK"], where=f"KAEK LIKE '{prefecture}%'")
    operating = operating.set_crs(METRES, allow_override=True)
    posted = posted[~posted.KAEK.isin(operating.KAEK)]      # where both have a parcel, the final one counts
    gpd.GeoDataFrame(pd.concat([operating, posted], ignore_index=True)).to_file(folder / "parcels.gpkg")
    print(f"{len(operating)} operating and {len(posted)} posted parcels in {folder / 'parcels.gpkg'}")


if __name__ == "__main__":
    main()
