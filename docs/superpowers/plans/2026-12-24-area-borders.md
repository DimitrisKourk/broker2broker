# Area Borders Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Hovering a circle below zoom 11 on the search map draws the border of its region, regional unit or municipality.

**Architecture:** A Python script merges ELSTAT's communities into a CSV, loaded into a new `area_outlines` table. The existing outline endpoint serves it by location id, and `SearchMap` asks for it through the existing `useOutlines` cache. `MapView` draws borders in their own source, so each data owner gets its own credit.

**Tech Stack:** Python (geopandas, shapely 2.2 in `scripts/outlines/.venv`), PostgreSQL, Express 5, React 19, MapLibre.

**Spec:** `docs/superpowers/specs/2026-12-24-area-borders-design.md`

## Global Constraints

- Simplify: municipalities 50 m, regional units 100 m, regions 200 m, in EPSG:2100, with shared edges kept identical.
- Read `LAU2021.shp`, never `community_areas`. No PostGIS at build time or in the app.
- `polygons` is `[polygon][ring][[lon, lat]]`, like `settlement_outlines`.
- The project has no test framework; don't add one. Each task has a check to run instead.
- **Nothing is committed until the user says so.** Leave their uncommitted files alone (`CLAUDE.md`'s existing edit, `db/data/greek-*.csv`, `scripts/build-*.js`, `kaek-handoff.zip`).

## Review Focus

- A community with no settlement of ours: its municipality has no gap there (Task 1).
- An unknown id, or an area with no row: `outline: null`, or 400 for a malformed id, never a 500 (Task 2).
- Moving from an open to a locked circle: the grey never lands on the open area's border (Task 3).
- Clicking a region, then zooming out or in by hand: its border goes once the map is past the level inside it (Task 3).
- Changing language with a border showing: it is drawn again, same colour (Task 3).

---

### Task 1: Build and load the borders

**Files:**
- Create: `scripts/outlines/area_borders.py`, `db/load-borders.psql`
- Modify: `db/schema.sql` (after `settlement_outlines`), `package.json`

**Interfaces:**
- Produces: table `area_outlines (location_id varchar(16) PRIMARY KEY, polygons jsonb NOT NULL)` with an FK to `locations` `ON DELETE CASCADE`; `db/data/cadastre/area-outlines.csv` (already git-ignored); `npm run db:borders`.

- [ ] **Step 1:** Add the table to `db/schema.sql` and create it in the local database as the app role.
- [ ] **Step 2:** Write `area_borders.py`. Inputs: `LAU2021.shp`, found by name under `db/data/elstat`, and the committed `greek-locations.csv` and `greek-settlement-points.csv` for the codes and parents. Link by the first 8 digits, else by the first 6; exit with an error unless that gives exactly one municipality. Dissolve per level, `shapely.coverage_simplify`, convert to EPSG:4326, 5 decimals.
- [ ] **Step 3:** The script checks itself before writing, and exits with an error if any fails: 333 + 75 + 13 areas; each simplified level passes `coverage_is_valid`; every geometry is valid; each level's total area is within 0.1% of the source's.
- [ ] **Step 4:** Write `db/load-borders.psql` like `db/load-outlines.psql` (truncate and copy in one transaction, then analyze), add the npm script, and run both.
- [ ] **Step 5:** Check in the database: 421 rows, and every region, regional unit and municipality in `locations` has one. Every settlement point is inside its own municipality's border; list the exceptions, which should only be coastal points within the 50 m simplification.

### Task 2: Serve them

**Files:**
- Modify: `location.repository.js`, `location.service.js`, `location.controller.js`, `location.routes.js` in `src/BackEnd/Modules/location/`

**Interfaces:**
- Consumes: `area_outlines` from Task 1.
- Produces: `GET /api/location/:locationId/outline` for ids matching `/^OTA-(SET|MUN|RU|REG)-\d{5}$/`, answering `{success, outline: {id, polygons} | null}`. `getSettlementOutline` becomes `getOutline` in the controller and service. The repository gains `getAreaOutline(database, locationId)`.

- [ ] **Step 1:** Add the repository function, and pick the table in the service by the id's level.
- [ ] **Step 2:** Call the service directly against the local database: one id per level returns polygons, `OTA-MUN-99999` returns `outline: null`, and `abc` throws `ValidationError`.

### Task 3: Draw them

**Files:**
- Modify: `src/FrontEnd/components/MapView/MapView.jsx`, `src/FrontEnd/routes/Search/SearchMap.jsx`

**Interfaces:**
- Consumes: the endpoint from Task 2.
- Produces: two new `MapView` props next to `outline`: `outlineKind` (`"cadastre"` default, or `"area"`) and `outlineMuted` (boolean, default false).

- [ ] **Step 1:** In `MapView`, keep one source per kind (`outline`, `area-border`), each with its own credit; ELSTAT's reads `Πηγή δεδομένων: ΕΛΣΤΑΤ` and links to `https://www.statistics.gr`. Drawing one kind empties the other. `muted` goes in the feature's properties and picks the grey through a paint expression, so shape and colour always change together.
- [ ] **Step 2:** In `outlinePaths`, an area returns `/api/location/${id}/outline` for itself or each member. Give open and locked area circles `hoverProps`.
- [ ] **Step 3:** `picked` becomes `{paths, kind, muted, levels}`, shown only while `shownLevel` is in `levels`. A settlement or point: settlement and point, as today. An open area: from its own level to the one after the level the click zooms into. A locked area: its own level only.
- [ ] **Step 4:** Run `npm run lint` and `npm run build` in parallel; no new problems.
- [ ] **Step 5:** Check in the browser: hover at each of the three levels, a merged circle, a locked circle next to an open one, click then zoom in and out, a language change, both credits, and Lamia's outlines from zoom 11 as before.

### Task 4: Documentation

**Files:**
- Modify: `scripts/outlines/README.md`, `scripts/outlines/HANDOFF.md`, `CLAUDE.md` (one clause, next to `db:outlines`)

- [ ] **Step 1:** README: how to build and load the borders. HANDOFF: mark the three levels done, drop next step 1, and replace its advice to use `community_areas` with the reason for `LAU2021.shp`.
- [ ] **Step 2:** Show the user the result and wait for "commit this".
