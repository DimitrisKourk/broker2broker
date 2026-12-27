//settlements and neighbourhoods in one ranked list: the user picks a place and types the street address by hand.
//Every word has to match the place or anything it sits in (neighbourhood, settlement, municipality, regional unit),
//so "Αμπελόκηποι Αθ" narrows to the Athens neighbourhood and "Νεοχώρι Άρτα" to the Arta village. A place also
//needs a word of its own, or typing "Τρίπολη" would list every village and neighbourhood in Δ. Τρίπολης.
//The generated "Κέντρο" (CTR-…) rows are left to the property form's neighbourhood dropdown, so they only come
//back with includeCentres (property search, which has no such dropdown).
//Matching the parents' names means scanning every settlement (~25 ms), as an OR across joined tables can't use
//the trigram index; similarity() orders by how close the place's own name is
const searchPlaces= async (database,query,words,limit,includeCentres=false)=>{
    //one placeholder per word, from $3 on
    const wordParams=words.map((word,index)=>`'%' || normalize_text($${index+3}) || '%'`);
    const anyMatch=(word,columns)=>'('+columns.map(column=>`${column} LIKE ${word}`).join(' OR ')+')';
    const settlementOwnMatch=wordParams.map(word=>`l.search_name LIKE ${word}`).join(' OR ');
    const settlementMatch=wordParams.map(word=>anyMatch(word,['l.search_name','m.search_name','ru.search_name'])).join(' AND ');
    const neighbourhoodOwnMatch=wordParams.map(word=>`n.search_name LIKE ${word}`).join(' OR ');
    const neighbourhoodMatch=wordParams.map(word=>anyMatch(word,['n.search_name','l.search_name','m.search_name','ru.search_name'])).join(' AND ');
    const sql = `WITH matches AS (
                     SELECT l.location_id, NULL::varchar AS neighbourhood_id, NULL::varchar AS neighbourhood_name,
                            similarity(l.search_name, normalize_text($1)) AS score
                     FROM locations l
                     JOIN locations m ON m.location_id = l.municipality_id
                     JOIN locations ru ON ru.location_id = l.regional_unit_id
                     WHERE l.level = 'settlement'
                       AND (${settlementOwnMatch}) AND ${settlementMatch}
                     UNION ALL
                     SELECT n.location_id, n.neighbourhood_id, n.name,
                            similarity(n.search_name, normalize_text($1))
                     FROM neighbourhoods n
                     JOIN locations l ON l.location_id = n.location_id
                     JOIN locations m ON m.location_id = l.municipality_id
                     JOIN locations ru ON ru.location_id = l.regional_unit_id
                     WHERE ${includeCentres ? '' : `n.neighbourhood_id NOT LIKE 'CTR-%' AND`}
                       (${neighbourhoodOwnMatch}) AND ${neighbourhoodMatch}
                 )
                 SELECT l.location_id, matches.neighbourhood_id, matches.neighbourhood_name,
                        l.short_name, l.qualifier, l.community,
                        l.municipality_id, l.regional_unit_id, l.region_id,
                        m.short_name AS municipality_name,
                        ru.short_name AS regional_unit_name,
                        r.short_name AS region_name,
                        matches.score, l.population_2021,
                        EXISTS (SELECT 1 FROM locations d
                                WHERE d.parent_id = l.parent_id AND d.short_name = l.short_name
                                  AND d.location_id <> l.location_id) AS ambiguous
                 FROM matches
                 JOIN locations l ON l.location_id = matches.location_id
                 JOIN locations m ON m.location_id = l.municipality_id
                 JOIN locations ru ON ru.location_id = l.regional_unit_id
                 JOIN locations r ON r.location_id = l.region_id
                 ORDER BY matches.score DESC,
                          l.population_2021 DESC NULLS LAST
                 LIMIT $2`;
    const {rows} = await database.query(sql,[query,limit,...words]);
    return rows;
}

//normalize_text() ordering: the database's C.UTF-8 collation sorts accented capitals ("Άγιος") before
//every unaccented letter, while an ICU collation like "el-x-icu" would tie the schema to an ICU build.
//The generated "Κέντρο" (CTR-…) goes first, as the most common pick
const listNeighbourhoods= async (database,locationId)=>{
    const sql = `SELECT neighbourhood_id, name, lat, lon
                 FROM neighbourhoods
                 WHERE location_id = $1
                 ORDER BY neighbourhood_id LIKE 'CTR-%' DESC, normalize_text(name), name`;
    const {rows} = await database.query(sql,[locationId]);
    return rows;
}

//the settlement's ELSTAT point, for centring the map; null when it has none (two uninhabited islets)
const getSettlementPoint= async (database,locationId)=>{
    const sql = `SELECT lat, lon FROM locations WHERE location_id = $1 AND lat IS NOT NULL`;
    const {rows} = await database.query(sql,[locationId]);
    return rows[0] ?? null;
}

//all 75 regional units, grouped by region in the same normalize_text() order as listNeighbourhoods
const listRegionalUnits= async (database)=>{
    const sql = `SELECT ru.location_id, ru.short_name, r.location_id AS region_id, r.short_name AS region_name
                 FROM locations ru
                 JOIN locations r ON r.location_id = ru.region_id
                 WHERE ru.level = 'regional_unit'
                 ORDER BY normalize_text(r.short_name), r.short_name, normalize_text(ru.short_name), ru.short_name`;
    const {rows} = await database.query(sql);
    return rows;
}

const listRegions= async (database)=>{
    const sql = `SELECT location_id, short_name FROM locations
                 WHERE level = 'region'
                 ORDER BY normalize_text(short_name), short_name`;
    const {rows} = await database.query(sql);
    return rows;
}

//municipalities and regional units, for property search (scope=search), where a broker may want a whole area.
//A municipality needs a word of its own and every word has to match it or its regional unit ("Λαμιέων
//Φθιώτιδας"); a regional unit has to match every word itself. Ranked like searchPlaces so the service can merge
//the two lists by score, but on the short name: search_name adds "Δήμος"/"Περιφερειακή ενότητα" and the Latin
//name, which pull the score down until every settlement outranks the area ("Λαμ" lost "Δ. Λαμιέων")
const searchAreas= async (database,query,words,limit)=>{
    const wordParams=words.map((word,index)=>`'%' || normalize_text($${index+3}) || '%'`);
    const municipalityOwnMatch=wordParams.map(word=>`a.search_name LIKE ${word}`).join(' OR ');
    const municipalityMatch=wordParams.map(word=>`(a.search_name LIKE ${word} OR ru.search_name LIKE ${word})`).join(' AND ');
    const unitMatch=wordParams.map(word=>`a.search_name LIKE ${word}`).join(' AND ');
    const sql = `SELECT a.location_id, a.level, a.short_name,
                        a.regional_unit_id, ru.short_name AS regional_unit_name,
                        a.region_id, r.short_name AS region_name,
                        similarity(normalize_text(a.short_name), normalize_text($1)) AS score, a.population_2021
                 FROM locations a
                 LEFT JOIN locations ru ON ru.location_id = a.regional_unit_id
                 JOIN locations r ON r.location_id = a.region_id
                 WHERE (a.level = 'municipality' AND (${municipalityOwnMatch}) AND ${municipalityMatch})
                    OR (a.level = 'regional_unit' AND ${unitMatch})
                 ORDER BY score DESC, a.population_2021 DESC NULLS LAST
                 LIMIT $2`;
    const {rows} = await database.query(sql,[query,limit,...words]);
    return rows;
}

//metres per degree of latitude; a degree of longitude is this times cos(latitude)
const METRES_PER_DEGREE=111195;

//the communities whose box holds the point, with their polygons for the service to test; usually one, a few near
//a boundary. A point in the sea or off ELSTAT's coastline is in none
const communityAreasAround= async (database,lat,lon)=>{
    const sql = `SELECT community_code, polygons
                 FROM community_areas
                 WHERE $1 BETWEEN min_lat AND max_lat
                   AND $2 BETWEEN min_lon AND max_lon`;
    const {rows} = await database.query(sql,[lat,lon]);
    return rows;
}

const getSettlementOutline= async (database,locationId)=>{
    const {rows} = await database.query(`SELECT polygons FROM settlement_outlines WHERE location_id = $1`,[locationId]);
    return rows[0]?.polygons ?? null;
}

//a municipality's, regional unit's or region's border
const getAreaOutline= async (database,locationId)=>{
    const {rows} = await database.query(`SELECT polygons FROM area_outlines WHERE location_id = $1`,[locationId]);
    return rows[0]?.polygons ?? null;
}

//every border of a level (regional_unit or municipality), for the map's lines. area_id: the area that tells the map
//whether it's outside the viewer's plan, here itself
const listAreaOutlines= async (database,level)=>{
    const sql = `SELECT a.location_id AS id, a.location_id AS area_id, a.polygons
                 FROM area_outlines a
                 JOIN locations l ON l.location_id = a.location_id
                 WHERE l.level = $1
                 ORDER BY a.location_id`;
    const {rows} = await database.query(sql,[level]);
    return rows;
}

const IN_BOX=`o.max_lon >= $1 AND o.max_lat >= $2 AND o.min_lon <= $3 AND o.min_lat <= $4`;

//the settlement outlines that reach into a box, in their simplified form; area_id is their municipality
const settlementOutlinesIn= async (database,bbox)=>{
    const sql = `SELECT o.location_id AS id, l.municipality_id AS area_id, o.overview AS polygons
                 FROM settlement_outlines o
                 JOIN locations l ON l.location_id = o.location_id
                 WHERE ${IN_BOX}
                 ORDER BY o.location_id`;
    const {rows} = await database.query(sql,bbox);
    return rows;
}

//the cadastre sectors inside those settlements' outlines, cut at the outline; area_id is the settlement's municipality
const settlementSectorsIn= async (database,bbox)=>{
    const sql = `SELECT o.location_id || ':' || o.kaek7 AS id, l.municipality_id AS area_id, o.polygons
                 FROM settlement_sectors o
                 JOIN locations l ON l.location_id = o.location_id
                 WHERE ${IN_BOX}
                 ORDER BY o.location_id, o.kaek7`;
    const {rows} = await database.query(sql,bbox);
    return rows;
}

//the cadastre sectors whose box holds the point, for the service to test like communityAreasAround's
const sectorsAround= async (database,lat,lon)=>{
    const sql = `SELECT kaek7, polygons
                 FROM cadastre_sectors
                 WHERE $1 BETWEEN min_lat AND max_lat
                   AND $2 BETWEEN min_lon AND max_lon
                 ORDER BY kaek7`;
    const {rows} = await database.query(sql,[lat,lon]);
    return rows;
}

//of a community's settlements (ELSTAT code starting with the community's), the one whose point is closest, with
//what buildLabel() and the property form need, like searchPlaces; null if it has none with a point
const nearestSettlementInCommunity= async (database,communityCode,lat,lon)=>{
    const sql = `SELECT l.location_id, l.short_name, l.qualifier, l.community,
                        l.municipality_id, l.regional_unit_id, l.region_id,
                        m.short_name AS municipality_name,
                        ru.short_name AS regional_unit_name,
                        r.short_name AS region_name,
                        EXISTS (SELECT 1 FROM locations d
                                WHERE d.parent_id = l.parent_id AND d.short_name = l.short_name
                                  AND d.location_id <> l.location_id) AS ambiguous
                 FROM locations l
                 JOIN locations m ON m.location_id = l.municipality_id
                 JOIN locations ru ON ru.location_id = l.regional_unit_id
                 JOIN locations r ON r.location_id = l.region_id
                 WHERE l.level = 'settlement'
                   AND l.elstat_code LIKE $1 || '%'
                   AND l.lat IS NOT NULL
                 ORDER BY ((l.lon - $3) * $4) ^ 2 + (l.lat - $2) ^ 2
                 LIMIT 1`;
    const {rows} = await database.query(sql,[communityCode,lat,lon,Math.cos(lat*Math.PI/180)]);
    return rows[0] ?? null;
}

//the settlement's neighbourhood whose point is closest, if within maxMetres; null otherwise. Neighbourhoods are
//points, not areas, so it's a guess the broker confirms
const nearestNeighbourhood= async (database,locationId,lat,lon,maxMetres)=>{
    const sql = `SELECT neighbourhood_id, name
                 FROM (
                     SELECT neighbourhood_id, name,
                            sqrt(((lon - $3) * $4) ^ 2 + ((lat - $2) * $5) ^ 2) AS distance
                     FROM neighbourhoods
                     WHERE location_id = $1
                 ) measured
                 WHERE distance <= $6
                 ORDER BY distance
                 LIMIT 1`;
    const {rows} = await database.query(sql,[locationId,lat,lon,
        METRES_PER_DEGREE*Math.cos(lat*Math.PI/180),METRES_PER_DEGREE,maxMetres]);
    return rows[0] ?? null;
}

export {searchAreas,searchPlaces,listNeighbourhoods,listRegionalUnits,listRegions,getSettlementPoint,
    getSettlementOutline,getAreaOutline,listAreaOutlines,settlementOutlinesIn,settlementSectorsIn,sectorsAround,communityAreasAround,nearestSettlementInCommunity,nearestNeighbourhood}
