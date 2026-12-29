# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## What this is

Broker2Broker: a B2B real-estate platform where verified brokers share property listings, build "associate" networks, and control listing visibility (Private/Associates/Region/Public). Solo project, work in progress, no automated tests or CI yet. React 19 + Vite frontend, layered Express 5 backend, PostgreSQL, Valkey/Redis for sessions.

## Commands

```bash
npm install      # install deps
npm run start     # Express API on :3000 (src/BackEnd/server.js)
npm run react     # Vite dev server on :5173
npm run build     # production frontend build
npm run preview   # preview the production build
npm run lint      # eslint .
```

Both servers must be running concurrently for the app to work end-to-end. There is no test command — the project has no automated tests.

Requires PostgreSQL (18; `unaccent` + `pg_trgm`, PostGIS planned) reachable via the `DB_*` vars in `.env` (see `.env.example`), and Valkey/Redis on `localhost:6379` for sessions. The schema lives in `db/schema.sql`; apply it to an empty database as the app role so that role owns everything:

```bash
createdb -O broker2broker broker2broker
psql -d broker2broker -c 'SET ROLE broker2broker' -f db/schema.sql
```

Then load the `locations` table (Greek regions → settlements, from `db/data/greek-locations.csv`) with `npm run db:locations`, then the `neighbourhoods` table (OpenStreetMap neighbourhoods → settlement, from `db/data/greek-neighbourhoods.csv`) and each settlement's ELSTAT point (`locations.lat`/`lon`, from `db/data/greek-settlement-points.csv`) with `npm run db:neighbourhoods` (both re-runnable; see `db/data/README.md`). Those two files are built from a Geofabrik OSM extract and ELSTAT's 2021 shapefiles, downloaded into git-ignored `db/data/osm/` and `db/data/elstat/`. The search map's outlines (`settlement_outlines`, `cadastre_sectors`, `settlement_sectors`; all 13 regions, with gaps where the cadastre has no data) are built by the Python scripts in `scripts/outlines/` (see its README; licence question open before launch) and loaded with `npm run db:outlines`; the borders it shows below zoom 11 (`area_outlines`, whole country, from ELSTAT) come from `scripts/outlines/area_borders.py` and `npm run db:borders`. After either load, `npm run db:outline-tiles` (needs `ogr2ogr`) rebuilds `db/data/tiles/outlines.pmtiles`, which the map's always-on lines are drawn from. A local `osm` staging schema (`npm run db:osm`, needs osm2pgsql and PostGIS enabled once by a superuser) holds OSM boundaries and places for exploring; the app itself doesn't need PostGIS. Dev data goes in the same way from a local seed file. `*.sql` is git-ignored except `db/schema.sql`, because dumps and seeds hold real user data — never commit one.

## Backend architecture

Each backend module (`src/BackEnd/Modules/<name>/`) is split into four files per the same layering:

```
*.routes.js      → express.Router() factory, wires middleware (auth, uploads) to controller methods
*.controller.js  → reads req, calls the service, writes res (try/catch → HTTP status)
*.service.js     → business rules
*.repository.js  → raw SQL via pg (parameterized queries)
```

Key conventions:
- The DB connection is **not** imported directly inside modules. `server.js` builds the connection/redis store once and injects it into each router factory (e.g. `propertyRouter({db: connection})`); route handlers then set `res.locals.database = data.db` before calling the controller, and that flows down through `service`/`repository` call payloads. When adding a new module or endpoint, follow this injection pattern rather than importing `dbconfig.js` directly.
- SQL is plain PostgreSQL through a `pg.Pool`: hand-written `$1, $2, …` placeholders (no `?`), `const {rows} = await database.query(sql, values)`, `result.rowCount` for writes, `RETURNING <id>` for new ids, string literals in single quotes (double quotes are identifiers). `count()` comes back as a string, so cast it (`::int`) when the frontend expects a number. Transactions take a client with `database.connect()`, run `BEGIN`/`COMMIT`, `ROLLBACK` in `catch`, and `release()` in `finally` (see `createUser`, `applyRegistrationDecision`).
- Text search goes through the `normalize_text()` SQL function (lowercase, strip accents/tonos, fold final `ς`) on both sides of the comparison, so it matches the trigram indexes. For property location, search the generated `properties.search_address` column. Usernames are unique and matched case-insensitively (`lower(username) = lower($1)`, backed by the `users_username_lower_idx` unique index) but stored as typed.
- Repository/service functions **throw** on failure; only controllers catch and translate errors into HTTP responses. Don't reintroduce swallow-and-return-error patterns in repository/service code.
- Auth middleware lives in `src/BackEnd/utils/`: `isAuthenticated` and `isActiveMember` (`userAuthorization.js`), `isAdmin` (`adminAuthorization.js`). `isActiveMember` is the server-side mirror of the frontend's `PrivateRoute` — it gates on numeric `user.role`, not just session presence.
- **Role scheme** (numeric, same values used on both frontend and backend): `-3` declined, `-2` restricted, `-1` no active plan, `0` pending approval, `>=1` active member, `10` admin, `69` super admin.
- Property visibility/access checks go through the shared `VISIBLE_TO_VIEWER` SQL condition in `property.repository.js` (single properties via `canAccessProperty`, lists by embedding the condition with `viewerParams`) — reuse it rather than re-implementing visibility logic elsewhere. It covers the viewer's plan access zone and all four levels, `Region` included.
- Uploads go through `multerConfig.js` (`uploadPropertyImages`/`uploadProfileImage`, `handleUploadError`) which validates file type/size and is mounted after `isActiveMember` in the route chain; uploaded files are served statically from `/property-images` (`isActiveMember`) and `/profile-images` (`isAuthenticated`), mounted in `server.js` after the session/passport setup; per-property visibility isn't checked on image files yet (a known gap).
- `eslint.config.js` splits the backend out from the frontend lint config so `src/BackEnd/**` gets Node globals (`process`, etc.) instead of browser globals — keep new backend files under that glob.

## Frontend architecture

- Routing (`src/FrontEnd/routes/App/App.jsx`) wraps everything in `AuthProvider` and gates route groups with guard components rather than per-page checks:
  - `PrivateRoute` — active members only, redirects pending/declined/restricted/no-plan roles to their matching status page.
  - `AdminRoute` — role `10`/`69` only.
  - `RoleBasedRoutes.jsx` exports one guard per non-active status (`ApprovalPending`, `NoActivePlan`, `Restricted`, `RegistrationRequestDeclined`) so those status pages are only reachable by users actually in that state.
- Each feature has its own React context under `components/*Context/` (auth, user profile, associates, property form, registration requests, property card grid, property details). Context values are **not memoized** by any provider here — when adding `useEffect` dependencies, include real prop/param deps but deliberately leave context objects out (with a short comment) rather than causing render loops.
- All network calls go through `apiFetch` in `src/FrontEnd/utils/apiClient.js` — a shared wrapper that prefixes `VITE_API_URL`, sends the session cookie (`credentials: "include"`), JSON-encodes `json:` bodies (or passes `body:` through as-is for `FormData` uploads), and auto-logs-out on `{isAuthenticated: false}` responses via a handler `AuthContext` registers with `setUnauthorizedHandler`. New fetch calls should use this instead of calling `fetch` directly.

## Environment

`.env` (git-ignored) holds `VITE_*` frontend vars and backend `DB_*`/`SESSION_SECRET` vars — see `.env.example` for the full list. Session cookies are `httpOnly` always, and `secure`/`sameSite` are driven by `NODE_ENV === 'production'`.
