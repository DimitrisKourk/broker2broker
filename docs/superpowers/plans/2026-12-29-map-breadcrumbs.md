# Search map breadcrumbs: implementation plan

**Goal:** the trail in `docs/superpowers/specs/2026-12-29-map-breadcrumbs-design.md`.

**Architecture:** the server says which municipality the view's centre is in, from the community boundaries the property
form's pin uses; names, parents, bounds and locks come from the `/search/areas` answer the map already holds.

**Constraints:** strings in el + en, tokens only, no new dependency, no test runner in the project (checked by script and
in the browser), nothing committed until asked.

## Tasks

- [x] **1. Lookup.** `GET /api/location/municipality?lat&lon` (`isActiveMember`) → `{success, municipality_id}`, null in
  the sea, 400 for a bad point. `municipalityAt(payload)` in `location.service.js`, on `communityAreasAround` and
  `nearestSettlementInCommunity`. Check: Λαμία, Βόλος, open sea, bad input.
- [x] **2. View.** `MapView`'s `onViewChange` also reports `center: {lat,lon}`, and `fitted` the centre it led to.
- [x] **3. Trail.** `useMapTrail(view, level, areas)` returns the areas from region down; `SearchMapTrail` draws them with
  `onOpen(area | null)`; `SearchMap` passes `areaId` with each fit and moves the map on `onOpen`. The bar and the status
  line share the top-left corner, stacked.
- [x] **4. Check in the browser:** wheel zoom and drag, each name's click, Αττική, sea, a locked area, 320px, keyboard
  focus kept after a click, lint and build.
