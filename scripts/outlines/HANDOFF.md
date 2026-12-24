# Handoff: map outlines from the cadastre

State on 24 December 2026, for whoever picks this up next. How the pipeline works, how to run it and its limits are in
[README.md](README.md); this file covers where things stand, what was decided and what comes next.

## Where it stands

The search map draws an outline around the place whose circle is hovered, focused or clicked. Only Lamia and the 27
communities around it have data: 34 settlement outlines and 405 sectors. Anywhere else the map shows its circles as
before.

| zoom | circle | outline | state |
|------|--------|---------|-------|
| below 7 | region | region border | agreed, not built |
| 7–9 | regional unit | regional unit border | agreed, not built |
| 9–11 | municipality | municipality border | agreed, not built |
| 11–14 | settlement | built-up outline | done, Lamia only |
| 14+ | listings | cadastre sector | done, Lamia only |

At 14+, a listing with no neighbourhood gets its settlement's outline, and an exact pin gets none.

## Where the code is

- **Pipeline:** `scripts/outlines/1_prepare.py` to `6_export.py`
- **Database:** `settlement_outlines` and `cadastre_sectors` in `db/schema.sql`, loaded by `npm run db:outlines`
- **API:** `GET /api/location/:locationId/outline` and `GET /api/location/sector?lat=&lon=`, active members only. Both
  answer `{success, outline: {id, polygons} | null}`
- **Map:** the `outline` prop of `MapView.jsx` draws the shape. `SearchMap.jsx` (`outlinePaths`) picks which one, and
  `useOutlines.js` fetches and caches it

The downloads and results are git-ignored (`db/data/cadastre/`), so a fresh clone has no outlines until the pipeline
and the loader have run. A database created before this change also needs the two tables from `db/schema.sql`.

## Decisions to keep

- **Outlines are an extra, not a replacement** for the circles.
- **Sectors are shown as the KAEK defines them.** Grouping them into neighbourhoods was tried and didn't match reality.
- **The strips at the edges stay for now.** The aim was to get it working; tuning comes later.
- **Never look up a sector from a hidden or approximate pin.** Lamia's are mostly 12–35 ha, against 78 ha for the
  circle shown today, so it would give away more. The map only sends a neighbourhood's public point.
- **Outlines are estimates**, never to be shown as an official settlement limit.

## Before launch

The cadastre's terms require credit, which the map and the About page give. They also forbid altering the data, or
reselling it even indirectly, without written permission. Whether that covers outlines in a paid product is
**unanswered: ask the Hellenic Cadastre in writing**.

## Next steps

1. **Borders below zoom 11, for the whole country.** ELSTAT's community polygons are already in `community_areas`.
   Settlements join them by the first 8 digits of `locations.elstat_code`, which gives each community its
   municipality, regional unit and region. Merge the polygons at build time, since production has no PostGIS, and
   simplify them for the low zooms. `outlinePaths` returns nothing for `kind==="area"` today; that's where they plug in.
2. **Attica, then the other regions.** Each needs its parcel file from data.gov.gr. Step 1 takes a centre and radius or
   a list of codes; a whole region needs overlapping batches, which isn't built. Pass every finished area to
   `6_export.py`, because the tables are replaced whole. Check the thresholds on a real map: they were tuned on Lamia.
3. **Property details map:** use the settlement's outline instead of the circle when a listing has no pin.
4. **Later:** trim the edge strips, and review the 7 pieces (74 ha) in `unlinked_outlines.geojson`.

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
