# Map Listings Column Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [x]`) syntax for tracking.

**Goal:** a folding column of listing cards beside the filters in map view, tied to the map's circles both ways.

**Architecture:** a new endpoint returns the list's cards for a box or a set of points. The state the column and the map
share lives in a hook used by `Search.jsx`; `SearchMap` reports its box and circle clicks and is told what to light up
and where to go. The filters' folding column becomes a shared component.

**Tech Stack:** React 19, Express 5, PostgreSQL, MapLibre through `MapView`; no new dependency.

**Spec:** `docs/superpowers/specs/2026-12-29-map-listings-column-design.md`

## Global Constraints

- Strings in `el.json` + `en.json`; CSS tokens only; works at 320px; motion off under `prefers-reduced-motion`.
- Visibility only through `searchConditions()`. Only `search_lat`/`search_lon` leave the server, never the pin.
- The project has no test runner: each task is checked with throwaway scripts in the scratchpad, or in the browser.
- **Nothing is committed until Dimitris says "commit this".**

## Review Focus

- A listing moved out of view, or merged into another circle: its card lights whichever circle holds it now, or none (task 4).
- Fast panning: an old answer never replaces a newer one (task 3).
- Clicking Details, or anything inside its window, never moves the map (task 4).
- A filter change with a circle selected: the selection clears, no stale cards (task 3).
- Folding resizes the map: it stays usable and the list isn't asked for on every animation frame (task 4).

## Tasks

### Task 1: Endpoint

**Files:** `src/BackEnd/Modules/property/property.{routes,controller,service,repository}.js`

**Produces:** `GET /api/property/search/in-view?<filters>&sort&offset` with either `bbox=minLon,minLat,maxLon,maxLat` or
1–200 `point=lat,lon` → `{success, total, properties}`: the list's fields plus `search_lat`, `search_lon` (float8),
`location_id`, `municipality_id`, `regional_unit_id`, `region_id`.

- [x] Service `searchInView(payload)`: `validateBbox`, or `validatePoints(value)` (same number pattern, inside
  `SEARCH_BBOX_LIMITS`). Both or neither is a 400. `loc` is accepted and ignored, the offset checked as in `searchProperties`.
- [x] Repository `searchProperties` takes an optional `area` (`{box}` or `{points}`) in place of the picked places, and only
  then selects the extra fields. Points match on `(search_lat, search_lon)` pairs through `unnest` of two numeric arrays.
- [x] `searchPoints` drops `listings` and `SEARCH_POINT_LISTINGS`, which only the old panel used (deployed with task 4).
- [x] Script check, for a Basic, an Unlimited and an admin viewer: a box's `total` equals the sum of `points[].count` for that
  box; one point's `total` equals its count; pages don't repeat; no hidden or approximate listing returns its pin; 400 for both, neither,
  201 points and a box too wide.

### Task 2: Shared folding column

**Files:** create `src/FrontEnd/routes/Search/FoldingColumn.jsx` + `.css`; modify `Search.jsx`, `Search.css`, `SearchFilters.jsx`

**Produces:** `<FoldingColumn id label railLabel foldLabel unfoldLabel closeLabel width folded onFold(folded) open onClose>`,
children in a body it slides. `folded` is the wide-screen state, `open` the panel's under 900px.

- [x] Move the markup, focus handling, Escape and CSS out of `Search`, `280px` becoming `--column-width`. The filters use it first.
- [x] Browser check: filters fold, unfold, keep their scroll position, and open and close as a panel exactly as before.

### Task 3: Shared state and the column

**Files:** create `useMapListings.js`, `MapListings.jsx` + `.css`; modify `Search.jsx`, both i18n files

**Produces:** `useMapListings({active, query, sort, version})` → `{properties, total, status, refreshing, loadMore,
loadingMore, loadMoreFailed, retry, setBox, circle, setCircle, lit, setLit, focused, focusOn}`.
`status`: `loading | ready | error | tooFar`. `circle`: `{title, points:[{lat,lon}]}` or null. `focused`: `{property, key}` or null.

- [x] Hook: a box of `null` means too far; requests wait 250ms after a box change and carry an id, so older answers are
  dropped. `circle` replaces the box while set. A change of `query` clears `circle`, `lit` and `focused`; sort and
  `version` ask again.
- [x] `MapListings`: count heading (`aria-live="polite"`), sort select, circle title with "Show all in view", then the cards
  in `property-card-grid--grid`; loading, error, empty and too-far states; the next page through an `IntersectionObserver`
  at the end of the list, with a button if it fails; `OsmCredit`.
- [x] Each card sits in a wrapper with a stretched `<button>` ("Show on the map: …") under the card's own actions, so the
  keyboard can use it. Hover or focus sets `lit`, leaving clears it, a click calls `focusOn(property)`.
- [x] `Search`: the column in map view only, the 900–1199px one-open rule, the "Listings (N)" button beside "Filters",
  and no list request or header count in map view.

### Task 4: The map's side

**Files:** create `src/FrontEnd/routes/Search/markerListings.js`; modify `SearchMap.jsx`, `SearchMap.css`, both i18n files

**Consumes:** task 3's `setBox`, `circle`, `setCircle`, `lit`, `focused`.
**Produces:** `holdsListing(marker, property)`: any member matches by lat and lon (point), `location_id` (settlement) or its
level's id (area). `pointsOf(marker)` → `[{lat,lon}]`.

- [x] Report the box: `clippedView` where the points level is on or the view fits `MAX_SPAN`, else `null`. No report while the
  view is still where a card click put it (`view.fitted`, compared as in `useMapTrail`).
- [x] `focused` changes: fit the listing's point, `maxZoom` 14 or the current zoom if closer.
- [x] A marker holding `lit`, else `focused`, gets `is-lit`: accent fill, dark text, name shown, on top. One holding
  `circle`'s points gets `is-selected`.
- [x] A click on a circle of listings sets `circle` and moves focus to the column's heading; over 200 points it zooms in
  instead. "Show all in view" gives focus back. The bottom panel keeps only the locked message; remove its unused
  code, CSS and strings.
- [x] Browser check in el + en at 1440, 1000 and 320px: every Review Focus line, hover at municipality, settlement and point level, a
  merged circle, an exact pin (rolled-back or temporary local data), keyboard only, reduced motion. Then `npm run lint`
  and `npm run build`.
