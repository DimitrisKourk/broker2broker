//SQL for the osm-local provider (providers/osmLocal.js): the streets, street_segments and address_points tables,
//loaded from OpenStreetMap by `npm run db:addresses`. Distances are in metres, on a flat projection centred on the
//pin (exact enough over 50 m), since production has no PostGIS yet

//metres per degree of latitude
const METRES_PER_DEGREE=111195;

//half-widths, in degrees, of the box around the pin that holds everything within `metres` of it
const box=(lat,metres)=>({
    lat: metres/METRES_PER_DEGREE,
    lon: metres/(METRES_PER_DEGREE*Math.cos(lat*Math.PI/180))
});

//the named streets within maxMetres, closest first, one row per name (a street is often several OSM ways). Segments are at most 100 m long (scripts/build-addresses.js),
//so one within maxMetres has its middle within maxMetres + 50 m: the index finds those by their middle, then the
//exact distance to each piece is measured
const nearbyStreets= async (database,lat,lon,maxMetres,limit)=>{
    const half=box(lat,maxMetres+50);
    const sql = `SELECT name, normalize_text(name) AS search_name, round(min(distance)::numeric, 1)::float8 AS distance
                 FROM (
                     SELECT street_id,
                            sqrt((ax + t * (bx - ax)) ^ 2 + (ay + t * (by - ay)) ^ 2) AS distance
                     FROM (
                         SELECT street_id, ax, ay, bx, by,
                                -- where along the piece the pin's closest point falls, 0 (start) to 1 (end)
                                CASE WHEN bx = ax AND by = ay THEN 0
                                     ELSE greatest(0, least(1, -(ax * (bx - ax) + ay * (by - ay))
                                                               / ((bx - ax) ^ 2 + (by - ay) ^ 2)))
                                END AS t
                         FROM (
                             SELECT street_id,
                                    (lon1 - $2) * $3 AS ax, (lat1 - $1) * $4 AS ay,
                                    (lon2 - $2) * $3 AS bx, (lat2 - $1) * $4 AS by
                             FROM street_segments
                             WHERE mid_lat BETWEEN $1 - $5 AND $1 + $5
                               AND mid_lon BETWEEN $2 - $6 AND $2 + $6
                         ) pieces
                     ) placed
                 ) measured
                 JOIN streets USING (street_id)
                 WHERE distance <= $7
                 GROUP BY name
                 ORDER BY min(distance)
                 LIMIT $8`;
    const {rows} = await database.query(sql,[lat,lon,
        METRES_PER_DEGREE*Math.cos(lat*Math.PI/180),METRES_PER_DEGREE,
        half.lat,half.lon,maxMetres,limit]);
    return rows;
}

//the house numbers within maxMetres, closest first
const nearbyAddressPoints= async (database,lat,lon,maxMetres,limit)=>{
    const half=box(lat,maxMetres);
    const sql = `SELECT street, housenumber, normalize_text(street) AS search_name,
                        round(distance::numeric, 1)::float8 AS distance
                 FROM (
                     SELECT street, housenumber,
                            sqrt(((lon - $2) * $3) ^ 2 + ((lat - $1) * $4) ^ 2) AS distance
                     FROM address_points
                     WHERE lat BETWEEN $1 - $5 AND $1 + $5
                       AND lon BETWEEN $2 - $6 AND $2 + $6
                 ) measured
                 WHERE distance <= $7
                 ORDER BY distance
                 LIMIT $8`;
    const {rows} = await database.query(sql,[lat,lon,
        METRES_PER_DEGREE*Math.cos(lat*Math.PI/180),METRES_PER_DEGREE,
        half.lat,half.lon,maxMetres,limit]);
    return rows;
}

export {nearbyStreets,nearbyAddressPoints}
