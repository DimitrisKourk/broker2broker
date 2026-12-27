# Outlines of the level below, on the search map

Approved 27 December 2026.

**Intent:** the map always shows how what's on it divides up, so a broker sees where a click leads, without pointing at
a circle first.

| Circles | Lines |
|---|---|
| Regions | Regional units (ELSTAT) |
| Regional units | Municipalities (ELSTAT) |
| Municipalities | Municipalities (ELSTAT), plus the city outlines of the one in focus |
| Settlements, listings | KAEK sectors, trimmed at the city outline |

City outlines come only for the municipality that's hovered, focused or clicked: all of them at once was too cluttered,
and more than needed to be fetched.

## Approaches

- **Upper levels:** ELSTAT borders (picked), not KAEK prefixes: those are prefectures and a mix of municipalities and old
  communities, don't match our areas, and miss the places where the cadastre isn't operating.
- **Sectors at a city's edge:** trimmed at the outline (picked), or kept whole when mostly inside: real sectors, but a
  ragged edge with farmland and gaps. In Lamia 23 of 39 are over 90% inside, 10 are 50-90%, 6 less.

## Design

- Thin lines, no fill, under the place names, the circles and the hover highlight, which stays. Grey outside the plan.
- Trimmed once, by `6_export.py`, into `settlement_sectors`; `settlement_outlines` gains its box and a simplified
  `overview` shape for the municipality level.
- `GET /api/location/outlines?level=`: `regional_unit` and `municipality` come whole, once; `sector` needs a
  `bbox`, the padded view. `GET /api/location/:municipalityId/settlement-outlines`: one municipality's city outlines.
- ELSTAT's or the cadastre's credit shows while its lines do.

## Limits

City outlines and sectors exist only for the regions built so far (Στερεά Ελλάδα). Trimming alters the cadastre's data:
it goes in the permission request before launch.
