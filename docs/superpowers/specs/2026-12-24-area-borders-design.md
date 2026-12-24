# Area borders below zoom 11

Approved 24 December 2026. Step 1 of "Next steps" in `scripts/outlines/HANDOFF.md`.

**Intent:** hovering a circle below zoom 11 draws the border of the area it counts, for the whole country, so a broker
sees what the count covers. An extra next to the circles, not a replacement.

## Approaches

1. **Prebuilt borders in their own table, fetched per hover (picked).** Reuses the outline endpoint and the frontend
   cache; 10–40 KB for a typical border; no PostGIS in production.
2. One file with every border, loaded up front: instant hover, but about 5 MB, mostly never looked at.
3. Merging in the database on request: needs PostGIS in production.

## Design

- **Build:** a script in `scripts/outlines/` merges ELSTAT's original `LAU2021.shp` (not `community_areas`, whose
  polygons were simplified one by one) by municipality, regional unit and region, and simplifies each level with shared
  edges kept identical: 50 m, 100 m, 200 m. Communities link through the first 8 digits of `locations.elstat_code`; one
  with no settlement of ours (26010605, 40040102, 40040118) takes the municipality of the communities sharing its first
  6 digits, and the build fails if that isn't exactly one.
- **Storage:** table `area_outlines (location_id, polygons)`, loaded by `npm run db:borders`, separate from
  `db:outlines`. The CSV is git-ignored.
- **API:** `GET /api/location/:locationId/outline` also accepts region, regional unit and municipality ids. Same answer.
- **Map:** region border below zoom 7, regional unit 7–9, municipality 9–11, on hover and focus; a merged circle draws
  all its members'. After a click the border stays while the level inside it is shown. Locked areas get a grey border.
  The map's corner credits ELSTAT for borders and the Hellenic Cadastre for outlines.

## Non-goals

Changing the circles, clicks or zoom bands; Attica's outlines; the property details map.
