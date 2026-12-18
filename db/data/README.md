# Location data

`greek-locations.csv` is a flat list of Greece's 13 regions, 75 regional units (counting Mount Athos),
333 municipalities and ~13.6k settlements (cities, towns, villages), intended for
location autocomplete. Each row carries its parent chain so that the many settlements
sharing a name (e.g. 91 × "Άγιος Γεώργιος") can be told apart.

| column            | notes                                                                 |
|-------------------|-----------------------------------------------------------------------|
| `id`              | stable greek-ota id (`OTA-REG-…`, `OTA-RU-…`, `OTA-MUN-…`, `OTA-SET-…`) |
| `level`           | `region`, `regional_unit`, `municipality` or `settlement`             |
| `name`            | official Greek name (some settlements use the katharevousa form, e.g. "Νεοχώριον") |
| `short_name`      | display name: admin levels without their prefix, still genitive ("Δήμος Κομοτηνής" → "Κομοτηνής"); settlements in modern form ("Νεοχώριον" → "Νεοχώρι"), by rule plus overrides in the build script |
| `name_latin`      | `short_name` transliterated per ELOT 743 (`scripts/transliterate.js`), so admin levels stay genitive ("Ampelokipon - Menemenis"); ELSTAT's own Latin names use an older scheme ("Abelokipi", "Aghios") |
| `qualifier`       | settlements only: ELSTAT qualifier, mostly `νησίς` for an islet that shares a nearby village's name |
| `community`       | settlements only: the community (κοινότητα) it belongs to, without the "Δημοτική Κοινότητα" prefix, genitive; empty for municipalities that have no real communities. With `qualifier`, tells apart same-name settlements in one municipality |
| `municipality`, `regional_unit`, `region` | parent names; empty at and above the row's own level |
| `population_2021` | 2021 census population, useful for ranking suggestions                |
| `parent_id`       | id of the closest ancestor in this file (a settlement's municipality, a municipality's regional unit, …) |
| `municipality_id`, `regional_unit_id`, `region_id` | ancestor ids, same emptiness as the parent names |
| `seat_id`         | municipalities only: the settlement that is its seat (ELSTAT names it; of two same-name settlements, the larger). Used to build the neighbourhoods file, not loaded into the table |

Load it into the `locations` table (see `db/schema.sql`) with `npm run db:locations`, which upserts
by id, so it's safe to re-run. Regenerate with `node scripts/build-locations.js` (it downloads the pinned
[greek-ota v1.0.0](https://github.com/AchillesKal/greek-ota/releases/tag/v1.0.0) release,
with data as of 2025-12-31).

## Attribution (required wherever the data is shown to users)

ELSTAT allows free reuse, including commercial use, provided both paragraphs below are shown
somewhere users can see them (an about page or footer is enough):

> Πηγή: Ελληνική Στατιστική Αρχή (ΕΛΣΤΑΤ), «Μητρώο Δήμων, Κοινοτήτων & Οικισμών»
> (SKA01), «Διοικητικές Μεταβολές» (SMD02) και Απογραφή Πληθυσμού-Κατοικιών 2021.
> https://www.statistics.gr
>
> Τα δεδομένα έχουν τροποποιηθεί σε σχέση με την αρχική δημοσιευμένη μορφή τους.
> Η ΕΛΣΤΑΤ δεν φέρει ευθύνη για το αποτέλεσμα της τροποποίησης.

English version:

> Source: Hellenic Statistical Authority (ELSTAT), "Register of Municipalities,
> Communities and Settlements" (SKA01), "Administrative Changes" (SMD02), and the
> 2021 Population-Housing Census. https://www.statistics.gr
>
> This data has been modified from its original published form. ELSTAT bears no
> responsibility for the result of the modification.

# Neighbourhood data

`greek-neighbourhoods.csv` lists ~1.2k neighbourhoods (Κολωνάκι, Λαδάδικα, …) from OpenStreetMap,
each tied to the settlement in `greek-locations.csv` it belongs to, for the neighbourhood dropdown
shown after a location is picked. ELSTAT's smallest unit is the settlement, so a city like Αθήνα is
one row there; this file fills in the level below it. Coverage follows OSM: good in Athens and
Patras, thinner in Thessaloniki and most smaller towns, none in about half the municipalities.

| column            | notes                                                                 |
|-------------------|-----------------------------------------------------------------------|
| `id`              | OSM object: `OSM-N-<node>`, `OSM-W-<way>` or `OSM-R-<relation>`; `CTR-<location_id>` for a generated "Κέντρο" |
| `name`            | `name:el`, else `name`, with Latin lookalike letters in Greek names fixed ("Iλίσια" → "Ιλίσια") |
| `name_latin`      | `name` transliterated per ELOT 743 (OSM `name:en` is ignored)         |
| `place`           | OSM `place` tag: `suburb`, `quarter` or `neighbourhood`               |
| `settlement`, `municipality` | readable names for reviewing the file by eye                |
| `location_id`     | the settlement (`OTA-SET-…`) it belongs to                            |
| `municipality_id` | that settlement's municipality (`OTA-MUN-…`)                          |
| `lat`, `lon`      | the OSM point, or an area's centroid                                  |

Load it into the `neighbourhoods` table (see `db/schema.sql`) with `npm run db:neighbourhoods`, after
`npm run db:locations`. It upserts by id and deletes rows no longer in the CSV, so it's safe to re-run.

Regenerate with `node scripts/build-neighbourhoods.js` (needs GDAL's `ogr2ogr`; takes ~3 min). It reads a
Geofabrik Greece extract, which is git-ignored because of its size; download it first:

```bash
mkdir -p db/data/osm
curl -L -o db/data/osm/greece-latest.osm.pbf https://download.geofabrik.de/europe/greece-latest.osm.pbf
```

The committed file was built from the extract of 2026-11-14. How the script builds it:

- each OSM municipality boundary (`admin_level=7`) is matched to its `greek-locations.csv` row by name,
  with overrides in the script where the spelling differs; a place goes to the municipality it falls in
- places named after one of that municipality's own settlements are dropped (OSM tags Χολαργός, Γαλάτσι
  and others as suburbs; the location picker already has them), as are administrative areas and
  same-name duplicates within a settlement (a place mapped as both a point and an area). A
  "Συνοικία …" area is dropped when its settlement also has the plain name, matched across case
  endings ("Συνοικία Κολωνακίου" → "Κολωνάκι")
- the settlement is the one whose OSM point is nearest relative to its size (distance / √population),
  within 10 km, so a city's outer quarters go to the city rather than to a village on its edge. Places
  that can't be placed are printed; fix them with `SETTLEMENT_OVERRIDES` in the script, or edit the CSV
- every settlement of at least 5,000 people, and every municipality seat of at least 1,000, gets a generated
  "Κέντρο" (city centre), which OSM rarely maps but listings use all the time, whether or not OSM maps any
  neighbourhoods there. Its id is `CTR-<location_id>` rather than an OSM id, so it stays put however OSM
  redraws things; its `place` is `quarter`. An OSM "Κέντρο" in that settlement is replaced by it and lends
  it its point; otherwise it takes the settlement's OSM point, or the middle of its neighbourhoods. A
  settlement whose OSM point goes by another name (Θήρα → Φηρά, Λευκάς → Λευκάδα) is mapped in
  `OSM_SETTLEMENT_NAMES`; one with no point at all gets no centre and is printed (Αντίπαρος, for now). An
  OSM "Κέντρο" in a settlement below those sizes is dropped

# Settlement points

`greek-settlement-points.csv` gives ~12.3k of the ~13.6k settlements in `greek-locations.csv` a point (lat/lon),
for maps: ~11.4k from OpenStreetMap and ~0.9k, that OSM doesn't have, from GeoNames. It's written by the same `node scripts/build-neighbourhoods.js` run and loaded
by `npm run db:neighbourhoods` into `locations.lat`/`lon`, which stay null for settlements not in the file.

| column            | notes                                                                 |
|-------------------|-----------------------------------------------------------------------|
| `location_id`     | the settlement (`OTA-SET-…`)                                          |
| `settlement`, `municipality` | readable names for reviewing the file by eye                |
| `lat`, `lon`      | the OSM place node, or the GeoNames place                             |
| `source_id`       | that node, `OSM-N-<node>`, or GeoNames place, `GN-<geonameid>`        |
| `match`           | how it was found: `exact`, `alias`, `stem` or `geonames` (see below)  |

OSM place nodes carry no ELSTAT code, so a settlement is matched by name, only against `place` nodes inside its
own OSM municipality boundary:

- `exact`: the settlement's official or modern name equals the node's `name`, `name:el`, `official_name`,
  `old_name` or `alt_name`
- `alias`: as `exact`, through `OSM_SETTLEMENT_NAMES` in the script, for settlements OSM names differently
  (Λευκάς → Λευκάδα, Χάνι του Κοκκίνη → Κοκκίνη Χάνι)
- `stem`: no exact match, but the names agree up to a case ending of at most 3 letters per word, the rule the
  "Συνοικία" merge uses (Φιλιππιάς → Φιλιππιάδα, Μηλέα → Μηλιά, Μέγα Δουκάτο → Μεγάλο Δουκάτο)

A city, town or village node beats a hamlet, which beats a suburb, an isolated dwelling or a locality; a quarter
or neighbourhood counts only by exact name (Καλαμάκι, Ζεφύρι are mapped as quarters). A settlement gets no point
when two nodes tie, or when it shares its node with a same-name settlement in the municipality, unless it has at
least 10× that one's population (the town of Σούδα against its islet). Most of the ~2.2k without an OSM point are
hamlets OSM doesn't map, or maps under another name; GeoNames fills about 900 of them. Settlements of 1,000+
people left with no point at all are printed (none, as of the last build).

- `geonames`: for a settlement left without an OSM point, the one GeoNames populated place (feature class `P`)
  inside its OSM municipality whose name, alternate names or Latin form match the settlement's (dashes ignored).
  None is taken when two places match, when a same-name settlement already has an OSM point within 1 km of it
  (the same place), or when several settlements match it and the largest hasn't 10× the next one's population

The GeoNames Greece dump is git-ignored too; download it before regenerating:

```bash
mkdir -p db/data/geonames
curl -L -o /tmp/GR.zip https://download.geonames.org/export/dump/GR.zip && unzip -o /tmp/GR.zip GR.txt -d db/data/geonames
```

The committed file used the dump of 2026-12-17. Checked against GeoNames, 95% of the OSM points that GeoNames
also has agree within 1 km; the rest are mostly a same-name place elsewhere that GeoNames lacks. ~1.3k
settlements still have no point.

`settlement-points-check.kml` is that check, for reviewing by eye in Google Earth Pro (File → Open), built from
the 2026-12-17 data by a one-off script, not by the build: OSM points 3+ km from where GeoNames puts the same
place in the municipality, or outside their municipality (red, GeoNames blue, joined by a line); `stem`/`alias`
matches GeoNames can't confirm; the points filled from GeoNames; and GeoNames candidates the build left out for
settlements still without a point. Fix a wrong point in OSM itself or through the script's overrides, not by
copying coordinates from Google's imagery (its terms don't allow it).

# OSM staging import

`npm run db:osm` loads the Geofabrik extract (above) into a separate `osm` schema in the local database with
[osm2pgsql](https://osm2pgsql.org) (`pacman -S osm2pgsql`), using the style in `db/osm/places.lua`. It takes
under a minute and replaces the schema's tables on every run. It's a staging area for building the files in this
folder; the app never queries it, so production doesn't need it.

- `osm.boundaries`: administrative boundaries, `admin_level` 2-10, with all their tags and a multipolygon. In
  Greece, 7 is the municipality (all 332 present), 8 the municipal unit (~450 of ELSTAT's 1,037) and 9 or 10 a
  community (~1,600 of ~6,070; OSM uses both levels). A few carry the ELSTAT code in `ref`
- `osm.places`: every `place` node or area from city down to locality, plus suburbs, quarters and neighbourhoods.
  For an area, `geom` is a point inside it and `area` its shape

It needs PostGIS, which only a superuser can enable, once per database:

```bash
sudo -u postgres psql -d broker2broker -c 'CREATE EXTENSION postgis'
```

## Attribution (required wherever the data is shown to users)

OpenStreetMap data is © OpenStreetMap contributors, available under the Open Database License (ODbL):
show "© OpenStreetMap contributors" with a link to https://www.openstreetmap.org/copyright alongside the
ELSTAT credit, including on any map placed by the settlement points. Both files are derived databases, so if
either is ever published as data (not just shown in the app), it must be offered under the ODbL too.

The `geonames` settlement points are from GeoNames (https://www.geonames.org), under CC BY 4.0: credit
"GeoNames" with a link to the licence (https://creativecommons.org/licenses/by/4.0/) wherever they're shown,
as the About page does.
