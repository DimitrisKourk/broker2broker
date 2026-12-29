# The search bar moves the search map

Approved 29 December 2026.

**Intent:** picking a place in the search bar only narrowed the list; the map should go there too.

## Approaches

- **Fit every picked place** (picked): the map shows the whole search.
- **Jump to the newest one:** closer, but shows only part of the search.

## Design

- Picking a place shows all of it with the pills one level below it, its outline and the breadcrumbs, as a click on its
  pill does. A neighbourhood is only a point, so it's shown at the zoom its listings start at.
- Several places are all fitted. Where they're too far apart for the level below them, the level follows the zoom.
- Removing a place fits the rest; removing the last leaves the map where it is.
- Opened with places already picked, the map starts at them instead of the viewer's zone.
- Only a change of places moves the map: not dragging, not the other filters, not typed text without a place.
- A place outside the plan is shown too, no closer than its municipality's lock (there are no pills below it). The pills still count everything, picked or not.
- Municipalities and regional units have their box in the map's data already; settlements and neighbourhoods come from
  `GET /api/location/places?id=…` (active members, at most 10).
- Areas and towns picked together are all outlined, each with its own credit.
