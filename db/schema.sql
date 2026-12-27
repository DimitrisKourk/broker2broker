-- Broker2Broker PostgreSQL schema (converted from the MySQL dump of 2026-11-05)
-- Apply to an empty database, as the app role so it owns everything:
--   psql -d broker2broker -c 'SET ROLE broker2broker' -f db/schema.sql

BEGIN;

-- unaccent + pg_trgm are trusted extensions, so the (non-superuser) database owner can create them
CREATE EXTENSION IF NOT EXISTS unaccent;
CREATE EXTENSION IF NOT EXISTS pg_trgm;

-- lowercase, strip accents (tonos/dialytika), and fold final sigma so 'Καφές' and 'καφεσ' match
-- the two-argument unaccent with an explicit dictionary is what lets this be declared IMMUTABLE (needed for indexes/generated columns)
CREATE FUNCTION normalize_text(input text) RETURNS text
    LANGUAGE sql IMMUTABLE STRICT PARALLEL SAFE
    RETURN replace(lower(public.unaccent('public.unaccent'::regdictionary, input)), 'ς', 'σ');

-- ---------------------------------------------------------------- locations

-- Greece's regions, regional units, municipalities and settlements from db/data/greek-locations.csv
-- (loaded by db/load-locations.psql; see db/data/README.md). Keyed by the stable greek-ota ids so reloads never move them.
CREATE TABLE locations (
    location_id      varchar(16) PRIMARY KEY,
    level            varchar(16) NOT NULL CONSTRAINT locations_level_check
                         CHECK (level IN ('region', 'regional_unit', 'municipality', 'settlement')),
    name             varchar(100) NOT NULL,  -- official name
    short_name       varchar(100) NOT NULL,  -- display name
    -- regions, regional units and municipalities only: the name in the nominative ("Αττική", "Χαλάνδρι"), where
    -- short_name is the official genitive ("Αττικής", "Χαλανδρίου"). For map labels; from db/data/greek-area-names.csv
    nominative_name  varchar(100),
    name_latin       varchar(100),
    qualifier        varchar(100),           -- settlements only, e.g. 'νησίς' for an islet sharing a village's name
    community        varchar(100),           -- settlements only: tells apart same-name settlements in one municipality
    -- closest ancestor in this table, then every ancestor by level (null at and above the row's own level),
    -- so "everything in region X" is a plain WHERE instead of a recursive query
    parent_id        varchar(16) CONSTRAINT locations_parent_id_fk REFERENCES locations (location_id),
    municipality_id  varchar(16) CONSTRAINT locations_municipality_id_fk REFERENCES locations (location_id),
    regional_unit_id varchar(16) CONSTRAINT locations_regional_unit_id_fk REFERENCES locations (location_id),
    region_id        varchar(16) CONSTRAINT locations_region_id_fk REFERENCES locations (location_id),
    population_2021  integer,
    -- settlements only: the OSM place point from db/data/greek-settlement-points.csv (loaded by
    -- db/load-neighbourhoods.psql), null where OSM has no point that can be told apart by name
    lat              numeric(8,6),
    lon              numeric(9,6),
    -- settlements only: ELSTAT's 10-digit code, from the same file as the point. Its first 8 digits are the
    -- community, which ties a settlement to its boundary in community_areas
    elstat_code      varchar(10),
    -- both the official and the modern name, so "Νεοχώριον" and "Νεοχώρι" both match
    search_name      text GENERATED ALWAYS AS (
        normalize_text(name || ' ' || short_name || ' ' || coalesce(name_latin, ''))
    ) STORED,
    -- redundant with the primary key, but lets a foreign key also pin the level it points at
    -- (users.home_location_id must be a regional unit, locationaccess.region_id a region,
    -- registrationrequests.proposed_location_id a settlement)
    CONSTRAINT locations_id_level_key UNIQUE (location_id, level),
    CONSTRAINT locations_nominative_name_check CHECK (nominative_name IS NULL OR level <> 'settlement'),
    CONSTRAINT locations_point_check CHECK ((lat IS NULL) = (lon IS NULL) AND (lat IS NULL OR level = 'settlement')),
    CONSTRAINT locations_elstat_code_check CHECK (elstat_code IS NULL OR (level = 'settlement' AND elstat_code ~ '^[0-9]{10}$'))
);
CREATE INDEX locations_parent_id_idx ON locations (parent_id);
CREATE INDEX locations_municipality_id_idx ON locations (municipality_id);
CREATE INDEX locations_regional_unit_id_idx ON locations (regional_unit_id);
CREATE INDEX locations_region_id_idx ON locations (region_id);
CREATE INDEX locations_search_name_trgm_idx ON locations USING gin (search_name gin_trgm_ops);
-- a community's settlements: elstat_code LIKE '<community code>%'
CREATE INDEX locations_elstat_code_idx ON locations (elstat_code varchar_pattern_ops);

-- OpenStreetMap neighbourhoods from db/data/greek-neighbourhoods.csv (loaded by db/load-neighbourhoods.psql),
-- each tied to the settlement it belongs to. Keyed by the OSM object id (OSM-N/W/R-…)
CREATE TABLE neighbourhoods (
    neighbourhood_id varchar(24) PRIMARY KEY,
    location_id      varchar(16) NOT NULL CONSTRAINT neighbourhoods_location_id_fk REFERENCES locations (location_id),
    name             varchar(100) NOT NULL,
    name_latin       varchar(100),
    place            varchar(16) NOT NULL CONSTRAINT neighbourhoods_place_check
                         CHECK (place IN ('suburb', 'quarter', 'neighbourhood')),
    lat              numeric(8,6) NOT NULL,
    lon              numeric(9,6) NOT NULL,
    -- no trigram index: the place search matches it OR'd with its settlement's, municipality's and regional unit's
    -- names, which an index can't serve, and the table is small enough to scan
    search_name      text GENERATED ALWAYS AS (normalize_text(name || ' ' || coalesce(name_latin, ''))) STORED,
    -- redundant with the primary key, but lets properties check its neighbourhood belongs to its settlement
    CONSTRAINT neighbourhoods_id_location_key UNIQUE (neighbourhood_id, location_id)
);
CREATE INDEX neighbourhoods_location_id_idx ON neighbourhoods (location_id);

-- ---------------------------------------------------------------- addresses (reverse geocoding)

-- OpenStreetMap streets and house numbers (and ELSTAT's community boundaries, below), for suggesting a property's address from its pin (the osm-local
-- provider in src/BackEnd/Modules/geocoding/). Built by scripts/build-addresses.js and replaced whole by
-- db/load-addresses.psql; nothing references them. Points are real (~0.4 m at Greek latitudes) to keep the
-- ~3M segments small, and plain columns rather than PostGIS geometry, which production doesn't have yet

-- a named street way, keyed by its OSM way id
CREATE TABLE streets (
    street_id bigint PRIMARY KEY,
    name      varchar(150) NOT NULL
);

-- a street cut into straight pieces of at most 100 m, found by their middle
CREATE TABLE street_segments (
    street_id bigint NOT NULL CONSTRAINT street_segments_street_id_fk REFERENCES streets (street_id) ON DELETE CASCADE,
    lat1      real NOT NULL,
    lon1      real NOT NULL,
    lat2      real NOT NULL,
    lon2      real NOT NULL,
    mid_lat   real GENERATED ALWAYS AS ((lat1 + lat2) / 2) STORED,
    mid_lon   real GENERATED ALWAYS AS ((lon1 + lon2) / 2) STORED
);
CREATE INDEX street_segments_mid_idx ON street_segments (mid_lat, mid_lon);

-- a house number: an OSM address node, or an addressed building at its middle. street is addr:street, or
-- addr:place for a village address with no street
CREATE TABLE address_points (
    address_point_id integer GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    street           varchar(150) NOT NULL,
    housenumber      varchar(20) NOT NULL,
    lat              real NOT NULL,
    lon              real NOT NULL
);
CREATE INDEX address_points_point_idx ON address_points (lat, lon);

-- ELSTAT's 2021 community boundaries, for finding the settlement a pin is in (location.service.js placeAt). The
-- box narrows the ~6k rows down to the few a point can be in; the service then tests the polygons
-- ([polygon][ring][[lon, lat]], simplified to 5 m) itself. Built by scripts/build-community-areas.js
CREATE TABLE community_areas (
    community_code varchar(8) PRIMARY KEY,
    min_lat        real NOT NULL,
    min_lon        real NOT NULL,
    max_lat        real NOT NULL,
    max_lon        real NOT NULL,
    polygons       jsonb NOT NULL
);

-- Outlines the search map draws around a hovered place, built from the Hellenic Cadastre's parcels and Microsoft's
-- building footprints by scripts/outlines. Estimates, never to be shown as legal limits. Only the areas built so far
-- have rows; a place without one just gets no outline. polygons: [polygon][ring][[lon, lat]], like community_areas;
-- overview: the same simplified to 25 m, for the zoomed-out map, which draws every one in its view (hence the box)
CREATE TABLE settlement_outlines (
    location_id varchar(16) PRIMARY KEY
                    CONSTRAINT settlement_outlines_location_id_fk REFERENCES locations (location_id) ON DELETE CASCADE,
    min_lat     double precision NOT NULL,
    min_lon     double precision NOT NULL,
    max_lat     double precision NOT NULL,
    max_lon     double precision NOT NULL,
    polygons    jsonb NOT NULL,
    overview    jsonb NOT NULL
);

-- The borders of every municipality, regional unit and region, for the same map below zoom 11: ELSTAT's 2021
-- communities merged and simplified by scripts/outlines/area_borders.py. Same polygons format
CREATE TABLE area_outlines (
    location_id varchar(16) PRIMARY KEY
                    CONSTRAINT area_outlines_location_id_fk REFERENCES locations (location_id) ON DELETE CASCADE,
    polygons    jsonb NOT NULL
);

-- the cadastre's own sectors, by the first 7 characters of their parcels' KAEK (text: it can start with 0).
-- Survey divisions, not neighbourhoods. The box narrows them down for a point, like community_areas'
CREATE TABLE cadastre_sectors (
    kaek7    varchar(7) PRIMARY KEY,
    min_lat  double precision NOT NULL,
    min_lon  double precision NOT NULL,
    max_lat  double precision NOT NULL,
    max_lon  double precision NOT NULL,
    polygons jsonb NOT NULL
);

-- the parts of the cadastre's sectors inside each settlement's outline, cut at its edge: what the map draws in a town.
-- A sector shared by two settlements has a row for each
CREATE TABLE settlement_sectors (
    location_id varchar(16) NOT NULL
                    CONSTRAINT settlement_sectors_location_id_fk REFERENCES locations (location_id) ON DELETE CASCADE,
    kaek7       varchar(7) NOT NULL,
    min_lat     double precision NOT NULL,
    min_lon     double precision NOT NULL,
    max_lat     double precision NOT NULL,
    max_lon     double precision NOT NULL,
    polygons    jsonb NOT NULL,
    PRIMARY KEY (location_id, kaek7)
);

-- ---------------------------------------------------------------- users & roles

CREATE TABLE roles (
    role_id   integer PRIMARY KEY,
    role_name varchar(45)
);

CREATE TABLE users (
    user_id           integer GENERATED BY DEFAULT AS IDENTITY PRIMARY KEY,
    name              varchar(50),   -- lengths match REGISTRATION_RULES
    surname           varchar(50),
    business_name     varchar(100),
    afm               varchar(9),
    -- display label only, written by the server from the registration pick (never typed by the broker);
    -- 150 fits the longest place label (~120)
    area_of_operation varchar(150),
    email             varchar(254),  -- the longest valid address
    phone_landline    varchar(10),   -- 10 digits, stored without +30
    phone_mobile      varchar(10),
    role              integer CONSTRAINT user_role_fk REFERENCES roles (role_id),
    username          varchar(45),
    password          varchar(255),
    profile_image     varchar(50) DEFAULT 'profile-default.png',
    -- the broker's primary regional unit, verified by an admin and never writable by the user; the plan's access
    -- zone (getAccessZone in user.service.js) and Region visibility derive from it. Null until set, which leaves the zone empty
    home_location_id    varchar(16),
    home_location_level varchar(16) GENERATED ALWAYS AS ('regional_unit') STORED,
    CONSTRAINT users_home_location_fk FOREIGN KEY (home_location_id, home_location_level)
        REFERENCES locations (location_id, level),
    -- the admin who last set home_location_id, and when (latest change only)
    home_location_set_by integer CONSTRAINT users_home_location_set_by_fk REFERENCES users (user_id),
    home_location_set_at timestamptz
);
-- usernames are unique ignoring case; the app looks them up with lower(username) = lower($1)
CREATE UNIQUE INDEX users_username_lower_idx ON users (lower(username));
CREATE INDEX users_role_idx ON users (role);
CREATE INDEX users_business_name_trgm_idx ON users USING gin (normalize_text(business_name) gin_trgm_ops);

CREATE TABLE registrationrequests (
    request_id     integer GENERATED BY DEFAULT AS IDENTITY PRIMARY KEY,
    request_date   timestamptz,
    status         smallint,
    approver_id    integer CONSTRAINT admin_user_id_fk REFERENCES users (user_id),
    decision_date  timestamptz,
    decline_reason varchar(500),
    user_id        integer NOT NULL CONSTRAINT registration_requestor_user_id_fk REFERENCES users (user_id),
    -- the settlement of the registered office as the broker picked it; an admin checks it against AFM/ΓΕΜΗ and
    -- sets users.home_location_id (its regional unit, or a corrected one) on approval. Kept as a record of the proposal
    proposed_location_id    varchar(16),
    proposed_location_level varchar(16) GENERATED ALWAYS AS ('settlement') STORED,
    CONSTRAINT registrationrequests_user_id_key UNIQUE (user_id),
    CONSTRAINT registrationrequests_proposed_location_fk FOREIGN KEY (proposed_location_id, proposed_location_level)
        REFERENCES locations (location_id, level)
);
CREATE INDEX registrationrequests_approver_id_idx ON registrationrequests (approver_id);

CREATE TABLE subscriptions (
    sub_id    integer GENERATED BY DEFAULT AS IDENTITY PRIMARY KEY,
    user_id   integer NOT NULL CONSTRAINT user_id_fk REFERENCES users (user_id),
    sub_plan  varchar(25),
    sub_start timestamptz NOT NULL,
    sub_end   timestamptz NOT NULL,
    CONSTRAINT subscriptions_user_id_key UNIQUE (user_id)
);

CREATE TABLE notifications (
    notification_id integer GENERATED BY DEFAULT AS IDENTITY PRIMARY KEY,
    user_id         integer CONSTRAINT notification_user_id_fk REFERENCES users (user_id),
    title           varchar(60),
    type            varchar(45),
    description     varchar(255),
    sent_date       timestamptz,
    received_date   timestamptz
);
CREATE INDEX notifications_user_id_idx ON notifications (user_id);

-- regions a Standard broker has unlocked on top of their primary one. Only extra grants live here: the primary
-- regional unit/region comes from users.home_location_id, and Unlimited and above cover the whole country
CREATE TABLE locationaccess (
    user_id      integer NOT NULL CONSTRAINT locationaccess_user_id_fk REFERENCES users (user_id),
    region_id    varchar(16) NOT NULL,
    region_level varchar(16) GENERATED ALWAYS AS ('region') STORED,
    granted_by   integer CONSTRAINT locationaccess_granted_by_fk REFERENCES users (user_id),
    granted_at   timestamptz NOT NULL DEFAULT now(),
    expires_at   timestamptz,  -- null = no expiry (admin grants; a payment flow may set it from the subscription end)
    PRIMARY KEY (user_id, region_id),
    CONSTRAINT locationaccess_region_fk FOREIGN KEY (region_id, region_level)
        REFERENCES locations (location_id, level)
);

CREATE TABLE savedsearches (
    id         integer GENERATED BY DEFAULT AS IDENTITY PRIMARY KEY,
    user_id    integer NOT NULL CONSTRAINT saved_search_user_id_fk REFERENCES users (user_id),
    search     jsonb,
    priority   integer,
    end_date   date,
    start_date date
);
CREATE INDEX savedsearches_user_id_idx ON savedsearches (user_id);

-- ---------------------------------------------------------------- associates

CREATE TABLE associates (
    id               integer GENERATED BY DEFAULT AS IDENTITY PRIMARY KEY,
    user_id          integer CONSTRAINT associates_user_id_fk REFERENCES users (user_id),
    friend_id        integer CONSTRAINT associates_friend_id_fk REFERENCES users (user_id),
    association_date timestamptz,
    -- one row per direction (createAssociation inserts both A->B and B->A); this also serves as the user_id index
    CONSTRAINT associates_user_id_friend_id_key UNIQUE (user_id, friend_id)
);
CREATE INDEX associates_friend_id_idx ON associates (friend_id);

CREATE TABLE associationrequests (
    id             integer GENERATED BY DEFAULT AS IDENTITY PRIMARY KEY,
    requestor_id   integer CONSTRAINT requestor_id_fk REFERENCES users (user_id),
    requestee_id   integer CONSTRAINT requestee_id_fk REFERENCES users (user_id),
    date_sent      timestamptz,
    date_answered  timestamptz,
    request_status smallint DEFAULT 0
);
CREATE INDEX associationrequests_requestor_id_idx ON associationrequests (requestor_id);
CREATE INDEX associationrequests_requestee_id_idx ON associationrequests (requestee_id);

CREATE TABLE enterpriseassociates (
    associate_id  integer NOT NULL,
    enterprise_id integer NOT NULL,
    PRIMARY KEY (associate_id, enterprise_id)
);

-- ---------------------------------------------------------------- properties

CREATE TABLE properties (
    property_id           integer GENERATED BY DEFAULT AS IDENTITY PRIMARY KEY,
    property_type         varchar(45),
    construction_date     integer,
    rental                smallint,
    kaek                  varchar(12),
    property_address      varchar(60),
    country               varchar(45),
    region                varchar(45),
    regional_unit         varchar(45),
    municipality          varchar(45),
    last_update           timestamptz NOT NULL,
    upload_date           timestamptz NOT NULL,
    square_meters         integer,
    price                 integer,
    floor                 smallint,
    elevator              smallint,
    beds                  smallint,
    baths                 smallint,
    parking_space         smallint,
    property_state        varchar(45),
    balcony               smallint,
    balcony_square_meters integer,
    property_orientation  varchar(60),
    heating_type          varchar(45),
    heating_means         varchar(45),
    energy_class          varchar(45),
    description           varchar(500),
    visibility            varchar(45) CONSTRAINT properties_visibility_check
                              CHECK (visibility IN ('Private', 'Associates', 'Region', 'Public')),
    user_id               integer CONSTRAINT properties_user_id_fk REFERENCES users (user_id),
    property_owner_name   varchar(45),
    property_owner_phone  varchar(10),
    city                  varchar(100),
    hero_image            varchar(255) DEFAULT '/property-default.png',
    neighborhood          varchar(100),
    -- the picked settlement (required) and neighbourhood. region/regional_unit/municipality/city/neighborhood
    -- above are a cache of their names: the API fills them from these ids on every write, and the location
    -- loaders refresh them when a place is renamed. The composite FK keeps neighbourhood_id inside location_id;
    -- it skips the check when either is null, so the CHECK still guards a neighbourhood without a settlement
    location_id           varchar(16) NOT NULL CONSTRAINT properties_location_id_fk REFERENCES locations (location_id),
    neighbourhood_id      varchar(24),
    CONSTRAINT properties_neighbourhood_needs_location_check CHECK (neighbourhood_id IS NULL OR location_id IS NOT NULL),
    CONSTRAINT properties_neighbourhood_fk FOREIGN KEY (neighbourhood_id, location_id)
        REFERENCES neighbourhoods (neighbourhood_id, location_id),
    -- the broker's optional pin, and what brokers who can see the listing get of it: the pin ('exact'), a circle
    -- around a point near it ('approximate', see offset_* below), or nothing ('hidden'; then the details map
    -- circles the neighbourhood's or settlement's point). The API strips the pin from everyone but its owner and
    -- admins unless it's 'exact'. Inside Greece's bounding box, as the API checks
    pin_lat               numeric(8,6),
    pin_lon               numeric(9,6),
    pin_visibility        varchar(11) NOT NULL DEFAULT 'hidden' CONSTRAINT properties_pin_visibility_check
                              CHECK (pin_visibility IN ('hidden', 'approximate', 'exact')),
    CONSTRAINT properties_pin_check CHECK ((pin_lat IS NULL) = (pin_lon IS NULL)
        AND (pin_lat IS NULL OR (pin_lat BETWEEN 34 AND 42 AND pin_lon BETWEEN 19 AND 30))),
    -- the 'approximate' circle: centred offset_shift × offset_radius metres from the pin towards offset_bearing
    -- (degrees from north), offset_radius metres wide, so the pin is always inside it. Rolled once per property by
    -- the defaults and never again, not when the pin moves either (the circle then moves with it): every new roll
    -- would be one more sample a viewer could average back to the pin. offset_radius is set on every write from the
    -- settlement (property_area_radius()) and the direction is rolled again only when it changes, since one offset
    -- at two radii would give the pin away. Internal: the API sends only the circle (property_area() in the details
    -- query), never these
    offset_bearing        real NOT NULL DEFAULT random() * 360,
    offset_shift          real NOT NULL DEFAULT 0.3 + random() * 0.5
                              CONSTRAINT properties_offset_shift_check CHECK (offset_shift BETWEEN 0.3 AND 0.8),
    offset_radius         smallint NOT NULL DEFAULT 500
                              CONSTRAINT properties_offset_radius_check CHECK (offset_radius IN (500, 1500)),
    -- where searches by distance place it: the pin when it's shown, else its neighbourhood's point, else its
    -- settlement's (null for the few settlements without one), so a hidden pin never shows through.
    -- property_search_point() computes it; the API sets it on every write and db/load-neighbourhoods.psql when
    -- the place points change
    search_lat            numeric(8,6),
    search_lon            numeric(9,6),
    -- normalized place names (neighbourhood up to regional unit) for fuzzy, accent-insensitive location search.
    -- property_address stays out: it's hidden from other brokers, and matching on it would let a search reveal it
    search_address        text GENERATED ALWAYS AS (
        normalize_text(
            coalesce(neighborhood, '')     || ' ' ||
            coalesce(city, '')             || ' ' ||
            coalesce(municipality, '')     || ' ' ||
            coalesce(regional_unit, '')
        )
    ) STORED
);
CREATE INDEX properties_user_id_idx ON properties (user_id);
CREATE INDEX properties_location_id_idx ON properties (location_id);
CREATE INDEX properties_neighbourhood_id_idx ON properties (neighbourhood_id);
CREATE INDEX properties_search_address_trgm_idx ON properties USING gin (search_address gin_trgm_ops);
-- for the bounding-box prefilter of a search by distance
CREATE INDEX properties_search_point_idx ON properties (search_lat, search_lon);

-- a property's search point (see properties.search_lat): its pin when shown, else its neighbourhood's point,
-- else its settlement's. Takes the values rather than a property id, so a write can compute it in the same statement;
-- varchar like the columns, so a query parameter passed to both gets one type
CREATE FUNCTION property_search_point(p_location_id varchar, p_neighbourhood_id varchar,
                                      p_pin_lat numeric, p_pin_lon numeric, p_pin_visibility varchar,
                                      OUT lat numeric, OUT lon numeric)
    LANGUAGE sql STABLE PARALLEL SAFE
AS $$
    SELECT CASE WHEN p_pin_visibility = 'exact' AND p_pin_lat IS NOT NULL THEN p_pin_lat ELSE coalesce(n.lat, l.lat) END,
           CASE WHEN p_pin_visibility = 'exact' AND p_pin_lat IS NOT NULL THEN p_pin_lon ELSE coalesce(n.lon, l.lon) END
    FROM (SELECT 1) one
    LEFT JOIN locations l ON l.location_id = p_location_id
    LEFT JOIN neighbourhoods n ON n.neighbourhood_id = p_neighbourhood_id AND n.location_id = p_location_id
$$;

-- how wide a property's 'approximate' circle is (properties.offset_radius): 500 m in a settlement of 2,000 people
-- or more (ELSTAT's urban threshold), 1.5 km in a smaller one or one without a population, where 500 m around a
-- pin may hold only that property
CREATE FUNCTION property_area_radius(p_location_id varchar)
    RETURNS smallint
    LANGUAGE sql STABLE PARALLEL SAFE
AS $$
    SELECT CASE WHEN (SELECT population_2021 FROM locations WHERE location_id = p_location_id) >= 2000
                THEN 500 ELSE 1500 END::smallint
$$;

-- the circle the details map draws for brokers who don't see the pin: around a point near the pin when the broker
-- chose 'approximate' (see properties.offset_*), else 500 m around the neighbourhood's point, else the settlement's
-- (null for the few settlements without one). 111,320 m is a degree of latitude; Greece is small enough for the
-- flat approximation the map draws with too
CREATE FUNCTION property_area(p properties, OUT lat numeric, OUT lon numeric, OUT radius smallint)
    LANGUAGE sql STABLE PARALLEL SAFE
AS $$
    SELECT CASE WHEN fuzzed THEN round((p.pin_lat + north / 111320.0)::numeric, 6) ELSE coalesce(n.lat, l.lat) END,
           CASE WHEN fuzzed THEN round((p.pin_lon + east / (111320.0 * cos(radians(p.pin_lat::float8))))::numeric, 6)
                ELSE coalesce(n.lon, l.lon) END,
           CASE WHEN fuzzed THEN p.offset_radius ELSE 500::smallint END
    FROM (SELECT p.pin_visibility = 'approximate' AND p.pin_lat IS NOT NULL AS fuzzed,
                 p.offset_shift * p.offset_radius * cos(radians(p.offset_bearing)) AS north,
                 p.offset_shift * p.offset_radius * sin(radians(p.offset_bearing)) AS east) o
    LEFT JOIN locations l ON l.location_id = p.location_id
    LEFT JOIN neighbourhoods n ON n.neighbourhood_id = p.neighbourhood_id AND n.location_id = p.location_id
$$;

CREATE TABLE propertyimages (
    image_id    integer GENERATED BY DEFAULT AS IDENTITY PRIMARY KEY,
    property_id integer CONSTRAINT propertyimages_property_id_fk REFERENCES properties (property_id),
    image_path  varchar(255),
    -- display order, 0 first; the first image is the cover, mirrored into properties.hero_image
    position    smallint NOT NULL
);
CREATE INDEX propertyimages_property_id_idx ON propertyimages (property_id, position);

CREATE TABLE favourites (
    id          integer GENERATED BY DEFAULT AS IDENTITY PRIMARY KEY,
    user_id     integer CONSTRAINT favourite_user_id_fk REFERENCES users (user_id),
    property_id integer CONSTRAINT favourite_property_id_fk REFERENCES properties (property_id),
    date        timestamptz,
    -- a property is favourited once per user (addFavourite relies on it for ON CONFLICT); also serves the user_id index
    CONSTRAINT favourites_user_id_property_id_key UNIQUE (user_id, property_id)
);
CREATE INDEX favourites_property_id_idx ON favourites (property_id);

CREATE TABLE boostedproperties (
    id          integer GENERATED BY DEFAULT AS IDENTITY PRIMARY KEY,
    property_id integer NOT NULL CONSTRAINT boosted_property_id_fk REFERENCES properties (property_id),
    start_date  timestamptz,
    end_date    timestamptz
);
CREATE INDEX boostedproperties_property_id_idx ON boostedproperties (property_id);

CREATE TABLE selectivevisibility (
    id           integer GENERATED BY DEFAULT AS IDENTITY PRIMARY KEY,
    user_id      integer CONSTRAINT visibility_user_id_fk REFERENCES users (user_id),
    property_id  integer CONSTRAINT visibility_property_id_fk REFERENCES properties (property_id),
    associate_id integer CONSTRAINT visibility_associate_id_fk REFERENCES users (user_id)
);
CREATE INDEX selectivevisibility_user_id_idx ON selectivevisibility (user_id);
CREATE INDEX selectivevisibility_property_id_idx ON selectivevisibility (property_id);
CREATE INDEX selectivevisibility_associate_id_idx ON selectivevisibility (associate_id);

-- ---------------------------------------------------------------- placeholder tables (no columns yet in MySQL either)

CREATE TABLE deletedproperties    (id integer GENERATED BY DEFAULT AS IDENTITY PRIMARY KEY);
CREATE TABLE profilestatistics    (id integer GENERATED BY DEFAULT AS IDENTITY PRIMARY KEY);
CREATE TABLE propertiesstatistics (id integer GENERATED BY DEFAULT AS IDENTITY PRIMARY KEY);
CREATE TABLE topproperties        (id integer GENERATED BY DEFAULT AS IDENTITY PRIMARY KEY);
CREATE TABLE topusers             (id integer GENERATED BY DEFAULT AS IDENTITY PRIMARY KEY);

COMMIT;
