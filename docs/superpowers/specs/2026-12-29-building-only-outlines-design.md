# Building-only outlines for Ρόδος, Κως and Λακκί

Approved by Dimitris on 29 December 2026.

**Why:** the cadastre has published no parcels for Ρόδος, Κως and the Λακκί side of Λέρος, so the search map has no
outlines there. Until it does, draw settlement outlines from Microsoft's buildings alone, and replace them later.

## What gets built

- A script that draws a shape around each group of at least 9 nearby buildings, fills small gaps and smooths the edge
- Only where there are no parcels; ELSTAT's community borders cut towns that have grown together
- The same output files as the other areas, in a folder of their own, so export and loading work as they do now
- No sectors. Outlines that exist already stay as they are
- Map: the thin lines show the settlement outline where it has no sectors
- Map: at zoom 14+, a listing with a neighbourhood gets its settlement's outline where there is no sector
- README and HANDOFF say these are building-only and how to drop them when the parcels come

## Approaches

1. **Buildings only (picked).** Simple and easy to throw away. Edges are rough: they follow houses, not streets.
2. **Snap to OpenStreetMap streets.** Neater in towns, much more work for something temporary.
3. **The current method without parcels.** Doesn't fit: it decides plot by plot.

## Checks

Compare with the real outlines on nearby islands, look at a sample on satellite images, and show Dimitris a preview
before loading anything into the local database. No existing outline may change or go missing.
