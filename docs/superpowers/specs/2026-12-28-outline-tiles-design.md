# The search map's thin lines as tiles

Approved 28 December 2026.

**Intent:** the always-on lines made the map settle late after each move and froze slower devices. The map should look the
same without that wait.

**Measured before:** the lines added 0.6-0.9 s after most moves, and freezes of 0.5-0.8 s with the CPU slowed 4x. The
widest Athens view was 7.1 MB of coordinates (1.6 MB compressed), and a big pan loaded it all again. The searches
themselves took 3-30 ms and stay as they are.

## Approaches

- **A tile file, like the base map's** (picked): only the part in view, as detailed as the zoom shows, kept when panning.
  It has to be rebuilt when the outlines change.
- **Simpler lines through the same request:** less work, but big pans still load everything again.
- **More compression and caching:** the lines were already compressed and cached for an hour.

## Design

- `npm run db:outline-tiles` builds `db/data/tiles/outlines.pmtiles` from the database with `ogr2ogr`: layers
  `regional_unit`, `municipality` and `sector`, each line with the `area_id` that says whether it's outside the plan.
- Served to active members only, like the base map. Without the file the map works, without the lines.
- `GET /api/location/outlines` is removed: nothing else used it.
- Unchanged: the outlines on hover, the focused municipality's settlements, pills, counts and colours.
