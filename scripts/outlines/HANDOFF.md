# Handoff: map outlines from the cadastre

State on 29 December 2026, for whoever picks this up next. How the pipeline works, how to run it and its limits are in
[README.md](README.md); this file covers where things stand, what was decided and what comes next.

## Where it stands

The search map always draws thin lines under the circles, and a stronger outline around the place whose circle is
hovered, focused or clicked. Below zoom 11 the borders cover the whole country. Settlement outlines and sectors exist
wherever the cadastre has data: Στερεά Ελλάδα (918 settlement outlines, 7865 sectors), Αττική (363 and 4705), Κεντρική Μακεδονία (951 and
8904), Κρήτη (1205 and 5254), Δυτική Ελλάδα (1131 and 8106), Πελοπόννησος (1415 and 9608), Θεσσαλία (786 and 5656),
Νότιο Αιγαίο (368 and 3534), Ανατολική Μακεδονία-Θράκη (669 and 6092), Δυτική Μακεδονία (507 and 3994), Ήπειρος (784
and 3748), Ιόνια Νησιά (504 and 2388) and Βόρειο Αιγαίο (385 and 3169). Ρόδος, Κως and Λακκί have 78 building-only outlines
and no sectors. Anywhere else the map shows just its circles at those levels.

| zoom | circles | thin lines | outline of the circle in focus |
|------|---------|------------|--------------------------------|
| below 7 | regions | regional units | region border |
| 7–9 | regional units | municipalities | regional unit border |
| 9–11 | municipalities | municipalities, plus the settlement outlines of the one in focus | municipality border |
| 11–14 | settlements | sectors, trimmed at the settlement outline | settlement outline |
| 14+ | listings | sectors, trimmed at the settlement outline | cadastre sector |

At 14+, a listing with no neighbourhood gets its settlement's outline, and an exact pin gets none. Where a settlement has
no sectors (Ρόδος, Κως, Λακκί), its outline takes their place, both as the thin line and for the circle in focus.

A click on a circle goes exactly one level down and fits the whole area on screen. If that takes a wider zoom than the
next level normally has, that level's circles show anyway until the broker zooms out.

## Where the code is

- **Pipeline:** `scripts/outlines/1_prepare.py` to `6_export.py`; `area_borders.py` on its own for the area borders
- **Building-only outlines** (Ρόδος, Κως, Λακκί): `buildings_only.py`, instead of steps 1 to 4
- **Database:** `settlement_outlines`, `cadastre_sectors` and `settlement_sectors` (the trimmed ones) in
  `db/schema.sql`, loaded by `npm run db:outlines`; `area_outlines`, loaded by `npm run db:borders`
- **API**, active members only:
  - `GET /api/location/:locationId/outline`, `GET /api/location/sector?lat=&lon=` and
    `GET /api/location/:locationId/settlement-outlines` (a municipality's) answer
    `{success, outline: {id, polygons} | null}`
  - `GET /map-tiles/outlines.pmtiles`: the thin lines, one layer per level (`regional_unit`, `municipality`, `sector`),
    built from the database by `npm run db:outline-tiles` (`scripts/build-outline-tiles.js`)
- **Outline of the circle in focus:** `outlinePaths` and `settlementPaths` in `SearchMap.jsx` pick what to show,
  `useOutlines.js` fetches and caches it, and the `outline` prop of `MapView.jsx` draws it
- **Thin lines:** `useLevelLines.js` picks the level, and the `levelLines` prop of `MapView.jsx` (`drawLevelLines`) draws them
  from the tile file; the focused municipality's settlements go through the `lines` prop (`drawLines`)
- **Click zoom:** `zoomInto` and `heldLevel` in `SearchMap.jsx`; the `fit` prop of `MapView.jsx`

The downloads and results are git-ignored (`db/data/cadastre/`), so a fresh clone has no outlines until the pipeline
and the loader have run.

A database created before 27 December needs the new columns and table:

1. Create any of the four tables it lacks from `db/schema.sql`. If `settlement_outlines` exists already, add its
   `min_lat`, `min_lon`, `max_lat`, `max_lon` and `overview` columns without `NOT NULL`.
2. Run `6_export.py` with every finished region, then `npm run db:outlines` and `npm run db:outline-tiles`.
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

The cadastre's terms require credit, which the map and the About page give. They also require any change to be stated,
forbid distorting the data, and forbid reselling it, even indirectly, without written permission. Whether that covers
outlines in a paid product is **unanswered: ask the Hellenic Cadastre in writing**, and mention that sectors are
trimmed.
Ask about the posted parcels Καρδίτσα, Χανιά and Βόρειο Αιγαίο are built from as well (the layer `GEOTEMAXIA_ANARTHSH`): it states no licence, and
they aren't final. Ask about the map's operating layer too (`GEOTEMAXIA_LEITOURGOUN`), which part of Ηράκλειο is from,
and its preliminary one (`GEOTEMAXIA_PROKATARKTIKA`), which most of Κέρκυρα, Παξοί and Θεσπρωτία are from. Dimitris decided on 29 December to add them locally now and write the letter later.

## Next steps

1. **Fill the gaps.** All 13 regions have been run, but the download only has the operating cadastre. Twelve regions are
   about 100% covered, Θεσσαλία, Βόρειο Αιγαίο, Κρήτη, Ιόνια Νησιά and Ήπειρος among them since parcels from the cadastre's
   own map were added (README.md, Posted parcels). Νότιο Αιγαίο is at 49%: Ρόδος, Κως and part of Λέρος are missing from
   the file and from all three layers of that map (checked on 29 December), so it needs running again once they're
   published. Until then they have building-only outlines from `out/dodekanisa_ktiria`, which goes last at export and must
   be left out of it once the parcels are in. The figure is the share of residents in settlements with parcels (at least 20 within 500 m of the
   settlement's point).

   Καρδίτσα, Χανιά, Βόρειο Αιγαίο, Κέρκυρα, Παξοί and Θεσπρωτία need running again once their parcels are final.

   Download the region's new parcel file from data.gov.gr, delete its folder `out/<region>/batches` and run `region.py`
   again. Then pass every region to `6_export.py`, because the tables are replaced whole. Check the thresholds on a real
   map: they were tuned on Lamia. A big built-up piece that step 5 can't tie to its settlement goes in `BY_HAND` in
   `5_link.py`, and one it ties by mistake in `KEEP_OUT`. A piece tied by hand pulls in others within 300 m, so compare
   the new CSVs with the old ones before loading them.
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
  The cadastre has the east of Θεσσαλονίκη as a community of its own, so it's tied to the city in `BY_HAND`. 271 built-up
  pieces (1,432 ha) have no settlement, the largest by the airport (58 ha) and along the coast by Ψακούδια (56 ha).
- Κρήτη's and Δυτική Ελλάδα's outlines were checked on pictures without a base map, not yet in the app. In Κρήτη 62 of
  the 65 settlements with 1,000 people or more have one, 29 of them since Χανιά and the rest of Ηράκλειο were added
  (below). The other three, Γαλατάς, Ατσιπόπουλο and Γρα Λυγιά, have grown together with Δαράτσος, Βιολί Χαράκι and Ιεράπετρα,
  whose outlines cover them. In Δυτική Ελλάδα 65 of 66 have one; Μεγάλη Χώρα is covered by Τριανταίικα's.
- The outlines of the other eight regions were checked on pictures without a base map, not yet in the app. Settlements with
  1,000 people or more that have one:
  - Πελοπόννησος: all 72 settlements with 1,000 people or more have one. 198 built-up pieces (839 ha) have no settlement.
  - Θεσσαλία: all 64, 8 of them in Καρδίτσα from posted parcels (below). Without those, 61 pieces (328 ha) have no
    settlement, the largest (39 ha) just outside Τρίκαλα. The large gaps in Λάρισα's outline are mostly big plots with
    few buildings, not an error.
  - Νότιο Αιγαίο: 27 of 51. Of the rest, 23 are in Ρόδος, Κως and Λακκί, which have no parcels; Πάνορμος is covered by
    Κάλυμνος's. 53 pieces (143 ha) have no settlement.
  - Ανατολική Μακεδονία-Θράκη: all 61. 79 pieces (404 ha) have no settlement, the largest between Ξάνθη and Εύμοιρο
    (71 ha).
  - Δυτική Μακεδονία: all 29. 27 pieces (124 ha) have no settlement, the largest by Πτολεμαΐδα.
  - Ήπειρος: all 42, 3 of them (Παραμυθιά, Πέρδικα and Σύβοτα) since preliminary parcels were added (below). Without those,
    97 pieces (280 ha) have no settlement; the largest, 28 ha, is industrial, by Ζωοδόχος.
  - Ιόνια Νησιά: 26 of 27, 6 of them since preliminary parcels were added (below). Ποταμός is covered by the city of
    Κέρκυρα's. Without those parcels, 145 pieces (517 ha) have no settlement, the largest on Ζάκυνθος around Λαγανάς (55
    and 46 ha), where building is scattered and the outlines are ragged.
  - Βόρειο Αιγαίο: all 26, 17 of them since posted parcels were added (below). The operating file only covers Μυτιλήνη and
    the south-east of Λέσβος, the town and south of Χίος, and the town of Σάμος.
- On 28 December the unlinked pieces of 10 ha or more within 2 km of a settlement were checked on satellite images: 69 were
  tied by hand, and 57 are undecided. The new outlines were checked the same way, not yet in the app.
- Καρδίτσα was built from posted parcels on 29 December and loaded: 178 of its 285 settlements have an outline (7 before),
  with 98% of its residents. The other 107 are mostly mountain hamlets with too few houses close together; the largest is
  Λαγκάδι (165 people). 15 outlines were compared with satellite images and matched, some with ragged edges. No outline or
  sector loaded before changed. 8 pieces (30 ha) have no settlement.
- Χανιά and Βόρειο Αιγαίο were built from posted parcels and loaded the same day, adding 671 outlines:

  | area | settlements with an outline | residents in them | pieces with no settlement |
  |------|-----------------------------|-------------------|---------------------------|
  | Χανιά | 363 of 467 | 96% | 72 (266 ha) |
  | Λέσβος, Λήμνος | 165 of 260 | 97% | 10 (26 ha) |
  | Χίος, Ψαρά, Οινούσσες | 91 of 157 | 98% | 15 (17 ha) |
  | Σάμος, Ικαρία, Φούρνοι | 129 of 234 | 90% | 15 (40 ha) |

  Most of the rest are tiny, or have grown together with a bigger neighbour whose outline covers them. The largest with
  nothing around it is Ζερβού on Σάμος (371 people). A sample from each area was compared with satellite images and matched.
  No outline loaded before was lost, and 15 changed, most by a sliver; Σταλός, Δαράτσος, Περιβόλια, Κάτω Τρίτος, Πηγαδάκια
  and Σάμος visibly grew. Άγιος Κήρυκος and Πλατύ (Λήμνος) are tied by hand, because their points fall just outside their
  own houses and a smaller settlement had taken the outline.
- The prefecture of Ηράκλειο was built again the same day, with the 289,712 parcels our file lacked taken from the
  cadastre's operating layer, and loaded: 389 of its 479 settlements have an outline (268 before), among them all 29 with
  1,000 people or more. The largest with nothing around it is Σίλαμος (193 people). 15 outlines were compared with
  satellite images and matched. None loaded before was lost, and 26 changed by less than a hectare each. 55 pieces (115 ha)
  have no settlement.
- Κέρκυρα with Παξοί and Θεσπρωτία were built from preliminary parcels and loaded the same day, adding 335 outlines:

  | area | settlements with an outline | residents in them | pieces with no settlement |
  |------|-----------------------------|-------------------|---------------------------|
  | Κέρκυρα, Παξοί | 241 of 324 | 91% | 63 (198 ha) |
  | Θεσπρωτία | 124 of 174 | 97% | 14 (45 ha) |

  The largest with nothing around it is Κεφαλόβρυσο in Θεσπρωτία (171 people). A sample from each was compared with
  satellite images and matched, but where houses are scattered among trees (Κυρά Χρυσικού, Πουλάδες, Προδρόμι) only the
  dense centre is inside. None loaded before was lost; 13 changed, and only Κανάλι and Γαζάτικα grew noticeably. Αχαράβη is
  tied by hand, like Άγιος Κήρυκος.
- The outlines added on 29 December were checked in the app the same day, in Chrome at desktop size with an Unlimited plan:
  the thin lines and the outline of a hovered settlement circle were right in Σοφάδες, Χανιά, Άγιος Κήρυκος, Μυτιλήνη,
  Βροντάδος, Γάζι, Μάλια, Αχαράβη, Φιλιάτες and Πλατύ. There are no test listings there, so the circles were faked in the
  browser. Not checked for these areas: a limited plan, clicking a circle, or hovering a municipality or a listing.
- Ρόδος, Κως and Λακκί got building-only outlines on 29 December: 78 of their 90 settlements, among them all with 1,000 people
  or more except Σγουρού, which the city of Ρόδος's outline covers. Κάμπος and Όνια are next to Καμάρι's outline; the other nine
  have 28 people or fewer. Twelve were compared with satellite images and matched. 188 pieces (722 ha) have no settlement, some
  of them along the coast. In a trial export no other outline or sector changed. The city of Ρόδος is tied by hand,
  like Άγιος Κήρυκος. Loaded and checked the same day around the city of Ρόδος, in Chrome at desktop size with an Unlimited plan
  and faked circles: the thin lines, the click zoom, and the outlines on hovering the municipality, the settlement and a listing
  with a neighbourhood. Κως and Λακκί weren't looked at in the app.
- Not tested: touch screens, or switching language with lines showing.

## Good to know

- The Lamia run takes about 12 minutes; steps 3 and 4 are nearly all of it. All of Αττική took 75 and Κεντρική Μακεδονία
  about 2 hours, two batches at once. Two regions at once ran a 12 GB machine out of memory: see the README for the safe way.
- The thin lines are a copy: after loading new outlines or borders, rebuild their file with `npm run db:outline-tiles`.
- `out/karditsas` goes after `out/thessalias` at export, or it replaces outlines made from final parcels. `out/irakliou`,
  `out/chanion`, `out/lesvou`, `out/chiou`, `out/samou`, `out/kerkyras` and `out/thesprotias` go before `out/kritis`,
  `out/voriou_egaiou`, `out/ionion_nison` and `out/ipirou`, or some outlines stop short.
- The data.gov.gr server is slow and drops connections. Resume with `curl -C -`.
- Καστελλόριζο is a shapefile of its own in Νότιο Αιγαίο's download. It says EPSG:2100 but its coordinates are UTM 35N
  (EPSG:32635), so it was run from a corrected copy, `db/data/cadastre/work/kastelorizo_utm/`. Its results are in
  `out/notiou_egaiou_kastelorizo`: name that at export next to `out/notiou_egaiou`.
- Use the pinned building release. Older ones mark an unmeasured confidence as `-1`, which step 3 would read as "not a
  building".
- Search hides your own listings. To see Lamia's circles, sign in with an account that doesn't own them; an admin in
  admin mode is easiest. `db/seed.map.local.sql` (git-ignored, so only on Dimitris's machine) adds 276 test listings
  across Στερεά Ελλάδα.
