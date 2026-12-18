-- osm2pgsql flex style: loads the parts of a Geofabrik Greece extract that the location build needs into the
-- `osm` schema, a staging area the app never queries.
--   osm.boundaries: administrative boundaries, admin_level 2-10 (country, regions, regional units,
--                   municipalities, municipal units, communities)
--   osm.places:     place nodes and areas (cities down to localities, plus suburbs/quarters/neighbourhoods)
-- Run from the project root with `npm run db:osm` (see db/data/README.md).

local PLACES = {
    city = true, town = true, village = true, hamlet = true, isolated_dwelling = true, locality = true,
    suburb = true, quarter = true, neighbourhood = true,
}

local boundaries = osm2pgsql.define_table({
    name = 'boundaries',
    schema = 'osm',
    ids = { type = 'relation', id_column = 'osm_id' },
    columns = {
        { column = 'admin_level', type = 'int', not_null = true },
        { column = 'name', type = 'text' },
        { column = 'tags', type = 'jsonb', not_null = true },
        { column = 'geom', type = 'multipolygon', projection = 4326, not_null = true },
    },
    indexes = {
        { column = 'geom', method = 'gist' },
        { column = 'admin_level', method = 'btree' },
    },
})

-- a place mapped as an area keeps its shape in `area`; `geom` is then a point inside it
local places = osm2pgsql.define_table({
    name = 'places',
    schema = 'osm',
    ids = { type = 'any', id_column = 'osm_id', type_column = 'osm_type' },
    columns = {
        { column = 'place', type = 'text', not_null = true },
        { column = 'name', type = 'text' },
        { column = 'tags', type = 'jsonb', not_null = true },
        { column = 'geom', type = 'point', projection = 4326, not_null = true },
        { column = 'area', type = 'multipolygon', projection = 4326 },
    },
    indexes = {
        { column = 'geom', method = 'gist' },
        { column = 'place', method = 'btree' },
    },
})

function osm2pgsql.process_node(object)
    if not PLACES[object.tags.place] then return end
    places:insert({
        place = object.tags.place,
        name = object.tags.name,
        tags = object.tags,
        geom = object:as_point(),
    })
end

local function insert_area_place(object, area)
    if area:is_null() then return end
    places:insert({
        place = object.tags.place,
        name = object.tags.name,
        tags = object.tags,
        geom = area:pole_of_inaccessibility(),
        area = area,
    })
end

function osm2pgsql.process_way(object)
    if not PLACES[object.tags.place] or not object.is_closed then return end
    insert_area_place(object, object:as_polygon())
end

function osm2pgsql.process_relation(object)
    local t = object.tags
    if PLACES[t.place] and t.type == 'multipolygon' then
        insert_area_place(object, object:as_multipolygon())
    end
    if t.type == 'boundary' and t.boundary == 'administrative' then
        local level = tonumber(t.admin_level)
        if not level or level < 2 or level > 10 then return end
        local geom = object:as_multipolygon()
        if geom:is_null() then return end
        boundaries:insert({ admin_level = level, name = t.name, tags = t, geom = geom })
    end
end
