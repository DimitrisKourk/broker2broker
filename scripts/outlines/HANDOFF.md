# Handoff: map outlines from the cadastre

State on 28 December 2026, for whoever picks this up next. How the pipeline works, how to run it and its limits are in
[README.md](README.md); this file covers where things stand, what was decided and what comes next.

## Where it stands

The search map always draws thin lines under the circles, and a stronger outline around the place whose circle is
hovered, focused or clicked. Below zoom 11 the borders cover the whole country. Settlement outlines and sectors exist
only for Στερεά Ελλάδα (918 settlement outlines, 7865 sectors), Αττική (362 and 4705), Κεντρική Μακεδονία (950 and
8904), Κρήτη (735 and 3335), Δυτική Ελλάδα (1131 and 8106), Πελοπόννησος (1415 and 9608), Θεσσαλία (615 and 4421),
Νότιο Αιγαίο (368 and 3534), Ανατολική Μακεδονία-Θράκη (669 and 6092), Δυτική Μακεδονία (507 and 3994) and Ήπειρος (679
and 2792). Anywhere else the map shows just its circles at those levels.

| zoom | circles | thin lines | outline of the circle in focus |
|------|---------|------------|--------------------------------|
| below 7 | regions | regional units | region border |
| 7–9 | regional units | municipalities | regional unit border |
| 9–11 | municipalities | municipalities, plus the settlement outlines of the one in focus | municipality border |
| 11–14 | settlements | sectors, trimmed at the settlement outline | settlement outline |
| 14+ | listings | sectors, trimmed at the settlement outline | cadastre sector |

At 14+, a listing with no neighbourhood gets its settlement's outline, and an exact pin gets none.

A click on a circle goes exactly one level down and fits the whole area on screen. If that takes a wider zoom than the
next level normally has, that level's circles show anyway until the broker zooms out.

## Where the code is

- **Pipeline:** `scripts/outlines/1_prepare.py` to `6_export.py`; `area_borders.py` on its own for the area borders
- **Database:** `settlement_outlines`, `cadastre_sectors` and `settlement_sectors` (the trimmed ones) in
  `db/schema.sql`, loaded by `npm run db:outlines`; `area_outlines`, loaded by `npm run db:borders`
- **API**, active members only:
  - `GET /api/location/:locationId/outline`, `GET /api/location/sector?lat=&lon=` and
    `GET /api/location/:locationId/settlement-outlines` (a municipality's) answer
    `{success, outline: {id, polygons} | null}`
  - `GET /api/location/outlines?level=` answers `{success, outlines: [{id, area_id, polygons}]}`: `regional_unit` and
    `municipality` whole, `sector` for a `bbox`
- **Outline of the circle in focus:** `outlinePaths` and `settlementPaths` in `SearchMap.jsx` pick what to show,
  `useOutlines.js` fetches and caches it, and the `outline` prop of `MapView.jsx` draws it
- **Thin lines:** `useLevelLines.js` fetches them, and the `lines` prop of `MapView.jsx` (`drawLines`) draws them
- **Click zoom:** `zoomInto` and `heldLevel` in `SearchMap.jsx`; the `fit` prop of `MapView.jsx`

The downloads and results are git-ignored (`db/data/cadastre/`), so a fresh clone has no outlines until the pipeline
and the loader have run.

A database created before 27 December needs the new columns and table:

1. Create any of the four tables it lacks from `db/schema.sql`. If `settlement_outlines` exists already, add its
   `min_lat`, `min_lon`, `max_lat`, `max_lon` and `overview` columns without `NOT NULL`.
2. Run `6_export.py` with every finished region, then `npm run db:outlines`.
3. Set the new columns to `NOT NULL`.

## Decisions to keep

- **Outlines are an extra, not a replacement** for the circles.
- **One level per click**, never skipping a level or zooming in too far.
- **Settlement outlines only for the municipality in focus.** All of them at once was too cluttered.
- **ELSTAT borders for the top levels.** KAEK's larger groups don't match our areas, and the download has gaps.
- **Sectors follow the KAEK, trimmed at the settlement outline.** Grouping them into neighbourhoods was tried and
  didn't match reality.
- **The strips at the edges stay for now.** The aim was to get it working; tuning comes later.
- **Never look up a sector from a hidden or approximate pin.** Lamia's are mostly 12–35 ha, against 78 ha for the
  circle shown today, so it would give away more. The map only sends a neighbourhood's public point.
- **Borders of areas outside the plan are grey**, so they don't look open.
- **A clicked area's border stays** while the map shows the level inside it, then goes.
- **Outlines are estimates**, never to be shown as an official settlement limit.

## Before launch

The cadastre's terms require credit, which the map and the About page give. They also forbid altering the data, or
reselling it even indirectly, without written permission. Whether that covers outlines in a paid product is
**unanswered: ask the Hellenic Cadastre in writing**, and mention that sectors are trimmed.

## Next steps

1. **The other regions.** Each needs its parcel file from data.gov.gr. `region.py`
   runs a whole region in batches; the five that cover Lamia match its own run, except along Lamia's outer edge, where
   a batch also sees the land next door. The download only has the operating cadastre, so check a region's coverage
   before running it. Share of residents in settlements with parcels (at least 20 within 500 m of the settlement's
   point), checked on 28 December: Ιόνια Νησιά 71% (no Κέρκυρα), Βόρειο Αιγαίο 47%. These two are the only ones left, and
   may be better left until more is published. Four finished regions need running again once the rest of their land is:
   Κρήτη (about 80%), Θεσσαλία (91%, most of Καρδίτσα missing), Ήπειρος (94%, no Σούλι and little of Φιλιάτες) and Νότιο
   Αιγαίο (49%, no Ρόδος or Κως, and only part of Λέρος). Pass every finished area to
   `6_export.py`, because the tables are replaced whole. Check the thresholds on a real map: they were tuned on Lamia. A big
   built-up piece that step 5 can't tie to its settlement goes in `BY_HAND` in `5_link.py`.
2. **Property details map:** use the settlement's outline instead of the circle when a listing has no pin.
3. **Sector line colour:** in towns the lines look like the base map's brown roads and may need a stronger colour.
4. **Very wide screens:** a large municipality can miss circles or sector lines near the edges until the map is moved
   or zoomed in.
5. **Later:** trim the edge strips, and review the 7 pieces (74 ha) in `unlinked_outlines.geojson`.

## What was tested

- On Lamia, the pipeline gives the same areas as the prototype it was adapted from, with no measurable difference in
  shape.
- In Lamia, 34 of 36 settlements get an outline; the two without are monasteries.
- Hover, focus and click were checked in Chrome on the search page on 24 December, before the thin lines.
- Click zoom: all 7 regions with listings, down to the listings, in Firefox at desktop and phone sizes, in admin mode.
- Thin lines: every level in Στερεά Ελλάδα, plus the grey ones with a limited-plan broker. Limiting
  settlement outlines to the municipality in focus came after that; Dimitris checked it on the map on 27 December.
- Αττική's outlines were checked on pictures over the app's base map, not yet in the app itself. 140 of its 141
  settlements with 1,000 people or more have one. Αγία Μαρίνα (Κρωπίας) doesn't: it has grown together with Κίτσι, whose
  outline covers both.
- Κεντρική Μακεδονία's outlines were checked on pictures without a base map, not yet in the app. 204 of its 205 settlements
  with 1,000 people or more have one. Νέα Μαγνησία doesn't: it has grown together with Διαβατά, whose outline covers both.
  The cadastre has the east of Θεσσαλονίκη as a community of its own, so it's tied to the city in `BY_HAND`. 305 built-up
  pieces (2,091 ha) have no settlement, many of them along the coast by Επανομή, Ποτείδαια and Ψακούδια.
- Κρήτη's and Δυτική Ελλάδα's outlines were checked on pictures without a base map, not yet in the app. In Κρήτη 33 of
  the 65 settlements with 1,000 people or more have one. The cadastre's file has nothing for Μαλεβίζι, Χερσόνησος,
  Ηράκλειο's outer villages or most of Χανιά, and almost nothing for Νέα Αλικαρνασσός, so Ηράκλειο's outline stops short
  in the east. Γαλατάς, Ατσιπόπουλο and Γρα Λυγιά have grown together with Δαράτσος, Βιολί Χαράκι and Ιεράπετρα, whose
  outlines cover them. In Δυτική Ελλάδα 65 of 66 have one; Μεγάλη Χώρα is covered by Τριανταίικα's.
- The outlines of the other six regions were checked on pictures without a base map, not yet in the app. Settlements with
  1,000 people or more that have one:
  - Πελοπόννησος: all 72 settlements with 1,000 people or more have one. 216 built-up pieces (1,057 ha) have no settlement.
  - Θεσσαλία: 56 of 64. The other 8 are in Καρδίτσα (Σοφάδες, Παλαμάς and Μουζάκι among them) and have no parcels in the
    file. 65 pieces (451 ha) have no settlement; four just outside Τρίκαλα add up to 150 ha. The large gaps in Λάρισα's
    outline are mostly big plots with few buildings, not an error.
  - Νότιο Αιγαίο: 27 of 51. Of the rest, 23 are in Ρόδος, Κως and Λακκί, which have no parcels; Πάνορμος is covered by
    Κάλυμνος's. 55 pieces (172 ha) have no settlement.
  - Ανατολική Μακεδονία-Θράκη: all 61. 97 pieces (681 ha) have no settlement, the largest just west of Ξάνθη (71 and 34 ha)
    and on both sides of Αλεξανδρούπολη (68 and 40 ha).
  - Δυτική Μακεδονία: all 29. 27 pieces (124 ha) have no settlement, the largest by Πτολεμαΐδα.
  - Ήπειρος: 39 of 42. Παραμυθιά, Πέρδικα and Σύβοτα have no parcels in the file. 99 pieces (322 ha) have no settlement; the
    largest, 41 ha, touches Εξοχή's outline by Ιωάννινα.
- Not tested: touch screens, switching language with lines showing, or the thin lines in Chrome.

## Good to know

- The Lamia run takes about 12 minutes; steps 3 and 4 are nearly all of it. All of Αττική took 75 and Κεντρική Μακεδονία
  about 2 hours, two batches at once. Two regions at once ran a 12 GB machine out of memory: see the README for the safe way.
- Around Athens the sector lines are the heaviest thing the map loads: over 1 MB compressed for the widest view.
- The data.gov.gr server is slow and drops connections. Resume with `curl -C -`.
- Καστελλόριζο is a shapefile of its own in Νότιο Αιγαίο's download. It says EPSG:2100 but its coordinates are UTM 35N
  (EPSG:32635), so it was run from a corrected copy, `db/data/cadastre/work/kastelorizo_utm/`. Its results are in
  `out/notiou_egaiou_kastelorizo`: name that at export next to `out/notiou_egaiou`.
- Use the pinned building release. Older ones mark an unmeasured confidence as `-1`, which step 3 would read as "not a
  building".
- Search hides your own listings. To see Lamia's circles, sign in with an account that doesn't own them; an admin in
  admin mode is easiest. `db/seed.map.local.sql` (git-ignored, so only on Dimitris's machine) adds 276 test listings
  across Στερεά Ελλάδα.
