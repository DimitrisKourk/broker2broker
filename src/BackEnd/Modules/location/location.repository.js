//settlements only: the user picks the settlement and types the street address by hand.
//LIKE + similarity() ordering: the GIN trigram index serves the LIKE, while the % operator
//makes the planner seq-scan the whole table (~110 ms vs ~8 ms)
const searchSettlements= async (database,query,limit)=>{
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
                   AND l.search_name LIKE '%' || normalize_text($1) || '%'
                 ORDER BY similarity(l.search_name, normalize_text($1)) DESC,
                          l.population_2021 DESC NULLS LAST
                 LIMIT $2`;
    const {rows} = await database.query(sql,[query,limit]);
    return rows;
}

//normalize_text() ordering: the database's C.UTF-8 collation sorts accented capitals ("Άγιος") before
//every unaccented letter, while an ICU collation like "el-x-icu" would tie the schema to an ICU build.
//The generated "Κέντρο" (CTR-…) goes first, as the most common pick
const listNeighbourhoods= async (database,locationId)=>{
    const sql = `SELECT neighbourhood_id, name
                 FROM neighbourhoods
                 WHERE location_id = $1
                 ORDER BY neighbourhood_id LIKE 'CTR-%' DESC, normalize_text(name), name`;
    const {rows} = await database.query(sql,[locationId]);
    return rows;
}

export {searchSettlements,listNeighbourhoods}
