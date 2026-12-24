# Handoff: map outlines from the cadastre

State on 24 December 2026, for whoever picks this up next. How the pipeline works, how to run it and its limits are in
[README.md](README.md); this file covers where things stand, what was decided and what comes next.

## Where it stands

The search map draws an outline around the place whose circle is hovered, focused or clicked. Below zoom 11 that's the
area's border, for the whole country. From zoom 11 only Lamia and the 27 communities around it have data: 34 settlement
outlines and 405 sectors. Anywhere else the map shows just its circles there.

| zoom | circle | outline | state |
|------|--------|---------|-------|
| below 7 | region | region border | done, whole country |
| 7–9 | regional unit | regional unit border | done, whole country |
| 9–11 | municipality | municipality border | done, whole country |
| 11–14 | settlement | built-up outline | done, Lamia only |
| 14+ | listings | cadastre sector | done, Lamia only |

At 14+, a listing with no neighbourhood gets its settlement's outline, and an exact pin gets none.

## Where the code is

- **Pipeline:** `scripts/outlines/1_prepare.py` to `6_export.py`; `area_borders.py` on its own for the area borders
- **Database:** `settlement_outlines` and `cadastre_sectors` in `db/schema.sql`, loaded by `npm run db:outlines`;
  `area_outlines`, loaded by `npm run db:borders`
- **API:** `GET /api/location/:locationId/outline` and `GET /api/location/sector?lat=&lon=`, active members only. Both
  answer `{success, outline: {id, polygons} | null}`
- **Map:** the `outline` prop of `MapView.jsx` draws the shape. `SearchMap.jsx` (`outlinePaths`) picks which one, and
  `useOutlines.js` fetches and caches it

The downloads and results are git-ignored (`db/data/cadastre/`), so a fresh clone has no outlines until the pipeline
and the loader have run. A database created before this change also needs the three tables from `db/schema.sql`.

## Decisions to keep

- **Outlines are an extra, not a replacement** for the circles.
- **Sectors are shown as the KAEK defines them.** Grouping them into neighbourhoods was tried and didn't match reality.
- **The strips at the edges stay for now.** The aim was to get it working; tuning comes later.
- **Never look up a sector from a hidden or approximate pin.** Lamia's are mostly 12–35 ha, against 78 ha for the
  circle shown today, so it would give away more. The map only sends a neighbourhood's public point.
- **Borders of areas outside the plan are grey**, so they don't look open.
- **A clicked area's border stays** while the map shows the level inside it, then goes.
- **Outlines are estimates**, never to be shown as an official settlement limit.

## Before launch

The cadastre's terms require credit, which the map and the About page give. They also forbid altering the data, or
reselling it even indirectly, without written permission. Whether that covers outlines in a paid product is
**unanswered: ask the Hellenic Cadastre in writing**.

## Next steps

1. **Attica, then the other regions.** Each needs its parcel file from data.gov.gr. `region.py`
   runs a whole region in batches; the five that cover Lamia match its own run, except along Lamia's outer edge, where
   a batch also sees the land next door. The download only has the operating cadastre: Βόρειο Αιγαίο, Χανιά, Καρδίτσα,
   Κέρκυρα and Θεσπρωτία are mostly missing from it (checked 2026-12-24), so leave those for later. Pass every finished area to
   `6_export.py`, because the tables are replaced whole. Check the thresholds on a real map: they were tuned on Lamia.
2. **Property details map:** use the settlement's outline instead of the circle when a listing has no pin.
3. **Later:** trim the edge strips, and review the 7 pieces (74 ha) in `unlinked_outlines.geojson`.

## What was tested

- The pipeline gives the same areas as the prototype it was adapted from, with no measurable difference in shape.
- 34 of 36 settlements get an outline; the two without are monasteries.
- Hover, focus and click were checked in Chrome on the search page. Firefox and touch screens were not.

## Good to know

- The Lamia run takes about 12 minutes; steps 3 and 4 are nearly all of it.
- The data.gov.gr server is slow and drops connections. Resume with `curl -C -`.
- Use the pinned building release. Older ones mark an unmeasured confidence as `-1`, which step 3 would read as "not a
  building".
- Search hides your own listings. To see Lamia's circles, sign in with an account that doesn't own them; an admin in
  admin mode is easiest.
