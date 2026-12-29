import {convertPropertyJSONtoArray} from "../../utils/convertPropertyJSONtoArray.js";
import { ValidationError } from '../../utils/validationError.js';

//what properties.hero_image holds while a property has no images (the column default in db/schema.sql)
const DEFAULT_HERO_IMAGE='/property-default.png';

//who can see a property, as one SQL condition over `properties p JOIN locations l ON l.location_id = p.location_id`:
//the owner always; admins by their admin level ($2: 0 = none, 1 = everything but Private, 2 = everything);
//anyone else only inside their plan's access zone, and then by visibility:
//Public = everyone, Associates = the owner's associates, Region = associates + brokers whose primary region is the
//property's. $1..$5 are always the viewer (viewerParams), so the text never changes; a query's own values start at $6
const VISIBLE_TO_VIEWER=`(
    p.user_id = $1
    OR $2::int >= CASE WHEN p.visibility = 'Private' THEN 2 ELSE 1 END
    OR (($3::boolean OR l.regional_unit_id = ANY($4::varchar[]))
        AND (p.visibility = 'Public'
             OR (p.visibility IN ('Associates','Region')
                 AND EXISTS (SELECT 1 FROM associates assoc WHERE assoc.user_id = p.user_id AND assoc.friend_id = $1))
             OR (p.visibility = 'Region' AND l.region_id = $5::varchar)))
)`;

//viewer is built by the property service: {id, isAdmin, adminLevel, zone} with zone from userService.getAccessZone
const viewerParams= (viewer)=>[viewer.id,viewer.adminLevel,viewer.zone.all,viewer.zone.unitIds,viewer.zone.homeRegionId];

//the one access check for a single property; false for a property that doesn't exist
const canAccessProperty= async (database,propertyId,viewer)=>{
    const sql = `SELECT EXISTS (SELECT 1 FROM properties p JOIN locations l ON l.location_id = p.location_id
                                WHERE p.property_id = $6 AND ${VISIBLE_TO_VIEWER}) AS can_access`;
    const {rows} = await database.query(sql,[...viewerParams(viewer),parseInt(propertyId)]);
    return rows[0].can_access;
}

const propertyExists= async (database,propertyId)=>{
    const {rows} = await database.query('SELECT EXISTS (SELECT 1 FROM properties WHERE property_id=$1) AS property_exists',[parseInt(propertyId)]);
    return rows[0].property_exists;
}

const getPropertyDetails= async (database,propertyId,viewer)=>{
    //the uploader's username and business name feed the details modal's profile link
    //area_lat/area_lon/area_radius: the circle the details map draws when the pin isn't shown, from property_area()
    //(db/schema.sql): near the pin when the broker chose 'approximate', else around the neighbourhood's or settlement's
    //point. It never gives the pin away, so it's sent to every viewer; the offset_* it's made from are not (the service drops them)
    const sql = `SELECT p.*,u.username AS uploader_username,u.business_name AS uploader_business_name,
                        a.lat AS area_lat, a.lon AS area_lon, a.radius AS area_radius
                 FROM properties p JOIN users u ON u.user_id=p.user_id
                 CROSS JOIN LATERAL property_area(p) a
                 WHERE p.property_id= $1`;
    let values=[parseInt(propertyId)];
    const {rows} = await database.query(sql,values);

    if(rows.length===0){
        return {success:false,message:"No property found matching the given id"};
    }

    if(!(await canAccessProperty(database,propertyId,viewer))){
        return {success:false,message:"You do not have access to this property"};
    }
    return {success:true,property:rows[0]};


}
const getPropertyImages= async (database,propertyId,viewer)=>{
    if(!(await propertyExists(database,propertyId))){
        return {success:false,message:"No property found matching the given id"};
    }
    if(!(await canAccessProperty(database,propertyId,viewer))){
        return {success:false,message:"You do not have access to this property's images"};
    }

    const sql = 'SELECT image_id,property_id,image_path,position FROM propertyimages WHERE property_id=$1 ORDER BY position,image_id';
    let values=[parseInt(propertyId)];
    const {rows} = await database.query(sql,values);
    if(rows.length===0){
        return {success:false,message:"No images found matching the given property id"};
    }
    else{
        return {success:true,images:rows};
    }
}
const getUserProperties= async (database,requestorId)=>{
    const values=[requestorId];
    const sql = `SELECT user_id,property_id,beds,baths,square_meters,hero_image,floor,price,rental,property_type,neighborhood,city,municipality,elevator,parking_space,balcony,balcony_square_meters,energy_class,construction_date,property_state,last_update,description,
                        (SELECT count(*)::int FROM propertyimages i WHERE i.property_id=properties.property_id) AS image_count
                 FROM properties WHERE user_id=$1 LIMIT 20`;
    const {rows} = await database.query(sql,values);
    console.log(rows);
    if(rows.length===0){
        return {success:false,message:"No property found"};
    }
    else{
        return {success:true,properties:rows};
    }
        
        

}

//the user's listings that the viewer can see (all of them when viewing your own profile)
const getUserProfileProperties= async (database,userId,viewer)=>{
    const sql = `SELECT p.user_id,p.property_id,p.beds,p.baths,p.square_meters,p.hero_image,p.floor,p.price,p.rental,p.property_type,p.neighborhood,p.city,p.municipality,
                        p.elevator,p.parking_space,p.balcony,p.balcony_square_meters,p.energy_class,p.construction_date,p.property_state,p.last_update,p.description,
                        u.username AS uploader_username,u.business_name AS uploader_business_name,
                        (SELECT count(*)::int FROM propertyimages i WHERE i.property_id=p.property_id) AS image_count
                 FROM properties p JOIN locations l ON l.location_id = p.location_id
                 JOIN users u ON u.user_id = p.user_id
                 WHERE p.user_id=$6 AND ${VISIBLE_TO_VIEWER} LIMIT 20`;
    const {rows} = await database.query(sql,[...viewerParams(viewer),parseInt(userId)]);
    if(rows.length===0){
        return {success:false,message:"No property found"};
    }
    else{
        return {success:true,properties:rows};
    }
}

//the viewer's associates' shared listings. Private stays out even for admins: this is the "shared with you" feed
const getAssociatesProperties= async (database,viewer)=>{
    const sql = `SELECT p.property_id,p.square_meters,p.beds,p.baths,p.hero_image,p.floor,p.price,p.rental,p.property_type,p.neighborhood,p.city,p.municipality,u.username AS uploader_username,u.business_name AS uploader_business_name,p.user_id,
                        p.elevator,p.parking_space,p.balcony,p.balcony_square_meters,p.energy_class,p.construction_date,p.property_state,p.last_update,p.description,
                        (SELECT count(*)::int FROM propertyimages i WHERE i.property_id=p.property_id) AS image_count
                 FROM associates a
                 JOIN properties p ON p.user_id = a.friend_id
                 JOIN users u ON u.user_id = p.user_id
                 JOIN locations l ON l.location_id = p.location_id
                 WHERE a.user_id=$1 AND p.visibility<>'Private' AND ${VISIBLE_TO_VIEWER}`;
    const {rows} = await database.query(sql,viewerParams(viewer));

    if(rows.length===0){
        return {success:false,message:"No properties found"};
    }
    else{
        return {success:true,properties:rows};
    }

}

const createProperty=async(database,propertyData,userId)=>{

        console.log(propertyData,userId);
        // take the custom json, convert to array with default values ready for Database and normalize bool to int.
        let values=convertPropertyJSONtoArray("create",propertyData,userId);

        console.log(values);
        console.log("length:",values.length);
        const sql=  'INSERT INTO properties(property_type,rental,construction_date,kaek,country,region,regional_unit,municipality,city,neighborhood,property_address,last_update,upload_date,square_meters,price,floor,elevator,beds,baths,parking_space,property_state,balcony,balcony_square_meters,property_orientation,heating_type,heating_means,energy_class,description,visibility,user_id,property_owner_name,property_owner_phone,location_id,neighbourhood_id,pin_lat,pin_lon,pin_visibility,search_lat,search_lon,offset_radius) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,NOW(),NOW(),$12,$13,$14,$15,$16,$17,$18,$19,$20,$21,$22,$23,$24,$25,$26,$27,$28,$29,$30,$31,$32,$33,$34,$35,'+
            //the search point follows from the place and the pin (see properties.search_lat in db/schema.sql)
            '(SELECT lat FROM property_search_point($31,$32,$33,$34,$35)),(SELECT lon FROM property_search_point($31,$32,$33,$34,$35)),'+
            //the approximate circle's offset is rolled by the column defaults; its size follows the settlement
            'property_area_radius($31)) RETURNING property_id';
        const result=await database.query(sql,values);
        if(result.rowCount){
            return {success:true,propertyId:result.rows[0].property_id,message:"Property data uploaded successfully"};
        }
        else{
            return {success:false,propertyId:-1,message:"Property data uploaded failed uploading"};
        }
    
}

//new images go after the property's current ones, in upload order. Returns them in that order with their ids,
//so the form can place them in the order the broker picked
const createPropertyImageReferences=async(database,propertyImageData,propertyId)=>{
    const sql=`INSERT INTO propertyimages(property_id,image_path,position)
               SELECT $1, t.image_path, base.next_position + t.ord - 1
               FROM unnest($2::varchar[]) WITH ORDINALITY AS t(image_path, ord),
                    (SELECT COALESCE(MAX(position)+1,0) AS next_position FROM propertyimages WHERE property_id=$1) AS base
               RETURNING image_id,image_path,position`;
    const {rows}=await database.query(sql,[propertyId,propertyImageData]);
    rows.sort((a,b)=>a.position-b.position);
    return {imagesSuccess:true,imagesMessage:"Property image references uploaded successfully",images:rows};
}

//the cover is the first image; a property without images goes back to the default one
const syncHeroImage=async(database,propertyId)=>{
    const sql=`UPDATE properties
               SET hero_image=COALESCE((SELECT image_path FROM propertyimages WHERE property_id=$1 ORDER BY position,image_id LIMIT 1),$2)
               WHERE property_id=$1`;
    await database.query(sql,[propertyId,DEFAULT_HERO_IMAGE]);
    return {heroImageSuccess:true,heroImageMessage:"Property hero image updated"};
}

//order is the image ids the property keeps, cover first; its other images are deleted. Returns the removed
//paths no remaining row uses (the old duplicate-filename bug left rows sharing a file), so their files can go
const setPropertyImageOrder=async(database,propertyId,userId,order)=>{
    const client=await database.connect();
    try{
        await client.query('BEGIN');
        //locks the property, so two saves of its images run one after the other
        const {rows:owner}=await client.query('SELECT user_id FROM properties WHERE property_id=$1 FOR UPDATE',[propertyId]);
        if(owner.length===0 || owner[0].user_id!=userId){
            await client.query('ROLLBACK');
            return {success:false,message:"You do not own this property"};
        }
        const {rowCount:kept}=await client.query('SELECT 1 FROM propertyimages WHERE property_id=$1 AND image_id=ANY($2::int[])',[propertyId,order]);
        if(kept!==order.length){
            //rolled back by the catch below
            throw new ValidationError("Unknown images",{files:"Some of these images aren't this property's. Reload the property and try again."});
        }
        const {rows:removed}=await client.query('DELETE FROM propertyimages WHERE property_id=$1 AND NOT (image_id=ANY($2::int[])) RETURNING image_path',[propertyId,order]);
        await client.query(`UPDATE propertyimages AS p SET position=t.ord-1
                            FROM unnest($2::int[]) WITH ORDINALITY AS t(image_id, ord)
                            WHERE p.property_id=$1 AND p.image_id=t.image_id`,[propertyId,order]);
        await syncHeroImage(client,propertyId);
        const removedPaths=[...new Set(removed.map(row=>row.image_path))];
        const {rows:stillUsed}=await client.query('SELECT DISTINCT image_path FROM propertyimages WHERE image_path=ANY($1::varchar[])',[removedPaths]);
        await client.query('COMMIT');
        const used=new Set(stillUsed.map(row=>row.image_path));
        return {success:true,message:"Property images saved",unusedPaths:removedPaths.filter(p=>!used.has(p))};
    }
    catch(e){
        await client.query('ROLLBACK');
        throw e;
    }
    finally{
        client.release();
    }
}

const updateProperty=async(database,propertyData,userId)=>{

    
        console.log(propertyData,userId,propertyData.property_id);
        // take the custom json, convert to array with default values ready for Database and normalize bool to int.
        let values=convertPropertyJSONtoArray("update",propertyData,userId);
        console.log(values);
        if('property_id' in propertyData)(values.push(propertyData.property_id));
        values.push(userId)
        const sql=  'UPDATE properties SET property_type=$1,rental=$2,construction_date=$3,kaek=$4,country=$5,region=$6,regional_unit=$7,municipality=$8,city=$9,neighborhood=$10,property_address=$11,last_update=NOW(),square_meters=$12,price=$13,floor=$14,elevator=$15,beds=$16,baths=$17,parking_space=$18,property_state=$19,balcony=$20,balcony_square_meters=$21,property_orientation=$22,heating_type=$23,heating_means=$24,energy_class=$25,description=$26,visibility=$27,property_owner_name=$28,property_owner_phone=$29,location_id=$30,neighbourhood_id=$31,pin_lat=$32,pin_lon=$33,pin_visibility=$34,'+
            '(search_lat,search_lon)=(SELECT lat,lon FROM property_search_point($30,$31,$32,$33,$34)),'+
            //the approximate circle keeps its offset, also when the pin moves; only a new size (another settlement)
            //rolls a new direction, as the same one at two sizes would point at the pin (see properties.offset_* in
            //db/schema.sql). On the right of SET, the offset_* columns are still the stored values
            'offset_radius=property_area_radius($30),'+
            'offset_bearing=CASE WHEN offset_radius=property_area_radius($30) THEN offset_bearing ELSE random()*360 END,'+
            'offset_shift=CASE WHEN offset_radius=property_area_radius($30) THEN offset_shift ELSE 0.3+random()*0.5 END '+
            'WHERE property_id=$35 AND user_id=$36';
        console.log(values);

        const result=await database.query(sql,values);
        console.log(result.rowCount)
        if(result.rowCount){
            return {success:true,message:"Property data updated successfully"};
        }
        else{
            return {success:false,message:"Property data update failed"};
        }
}

//the place names for a property's settlement and neighbourhood, checked before the write so a bad pair is a 400
//rather than a foreign key error (the composite FK on properties still backs this up). No row for an unknown
//settlement; neighborhood is null when the neighbourhood isn't one of the settlement's
const getLocationNames= async (database,locationId,neighbourhoodId)=>{
    const sql = `SELECT l.short_name AS city,
                        m.short_name AS municipality,
                        ru.short_name AS regional_unit,
                        r.short_name AS region,
                        (SELECT name FROM neighbourhoods WHERE neighbourhood_id = $2 AND location_id = $1) AS neighborhood
                 FROM locations l
                 JOIN locations m ON m.location_id = l.municipality_id
                 JOIN locations ru ON ru.location_id = l.regional_unit_id
                 JOIN locations r ON r.location_id = l.region_id
                 WHERE l.location_id = $1 AND l.level = 'settlement'`;
    const {rows} = await database.query(sql,[locationId,neighbourhoodId]);
    return rows[0];
}

const getFavouriteStatus= async (database,propertyId,userId)=>{

    let values=[propertyId,userId];
    const sql = 'SELECT EXISTS (SELECT * FROM favourites WHERE property_id= $1 and user_id=$2) as favourite_status';
    const {rows} = await database.query(sql,values);
    console.log("favourite status:" +rows[0].favourite_status )
    if(rows[0].favourite_status){
        return {success:true,favourite:true};
    }
    return {success:true,favourite:false};
        

}

//idempotent, so a double click or a second tab doesn't fail: an already-favourited property stays one row
const addFavourite= async (database,propertyId,userId)=>{
    const sql = 'INSERT INTO favourites (property_id,user_id,date) VALUES ($1,$2,NOW()) ON CONFLICT (user_id,property_id) DO NOTHING';
    await database.query(sql,[propertyId,userId]);
    return {success:true};
}

//idempotent too: removing a favourite that's already gone still succeeds
const removeFavourite= async (database,propertyId,userId)=>{
    const sql = 'DELETE FROM favourites WHERE property_id= $1 and user_id=$2';
    await database.query(sql,[propertyId,userId]);
    return {success:true};
}

//favourites the viewer can still see: one that has since left their zone or visibility stays saved but hidden
const getFavouriteProperties= async (database,viewer)=>{
    const sql = `SELECT p.property_id,p.square_meters,p.beds,p.baths,p.hero_image,p.floor,p.price,p.rental,p.property_type,p.neighborhood,p.city,p.municipality,u.username AS uploader_username,u.business_name AS uploader_business_name,p.user_id,
                        p.elevator,p.parking_space,p.balcony,p.balcony_square_meters,p.energy_class,p.construction_date,p.property_state,p.last_update,p.description,
                        (SELECT count(*)::int FROM propertyimages i WHERE i.property_id=p.property_id) AS image_count
                 FROM favourites f
                 JOIN properties p ON p.property_id = f.property_id
                 JOIN users u ON u.user_id = p.user_id
                 JOIN locations l ON l.location_id = p.location_id
                 WHERE f.user_id=$1 AND ${VISIBLE_TO_VIEWER}`;
    const {rows} = await database.query(sql,viewerParams(viewer));
    if(rows.length===0){
        return {success:false,message:"No properties found"};
    }
    else{
        return {success:true,properties:rows};
    }
}

//counts only the user's listings the viewer can see, so a profile doesn't reveal how many are hidden
const getPropertiesCount= async (database,userId,viewer)=>{
    //pg returns count() (bigint) as a string, so cast to int to keep these numbers in JSON
    const sql = `SELECT count(*)::int total_properties, (count(*) filter (where p.rental=0))::int sale_properties, (count(*) filter (where p.rental=1))::int rental_properties
                 FROM properties p JOIN locations l ON l.location_id = p.location_id
                 WHERE p.user_id=$6 AND ${VISIBLE_TO_VIEWER}`;
    const {rows} = await database.query(sql,[...viewerParams(viewer),parseInt(userId)]);
    return {success:true,...rows[0]};
}


//search sorts, by name: never built from client input. property_id last keeps paging stable ("Load more"
//never repeats or skips a listing when two share a price or date). A price or area of 0 is "not set" (the form
//stores 0 when left out), so those listings go last instead of reading as the cheapest
const SEARCH_ORDER={
    newest:"p.upload_date DESC",
    price_asc:"NULLIF(p.price,0) ASC NULLS LAST",
    price_desc:"NULLIF(p.price,0) DESC NULLS LAST",
    ppm:"NULLIF(p.price,0)::numeric / NULLIF(p.square_meters,0) ASC NULLS LAST"
};

//the search filters other than the picked places, shared by the list and the map's counts so the two always
//agree. Filters come validated from the property service (validateSearchQuery); each one adds a fixed condition
//with its own placeholder from param(), numbered after the viewer's $1..$5. The viewer's own listings are left out
//(My Properties has them); Private ones only come through VISIBLE_TO_VIEWER's admin level, which the service zeroes
//outside admin mode. A price or area range leaves out listings without one (stored as 0)
const searchConditions= (filters,param)=>{
    const conditions=["p.user_id <> $1",VISIBLE_TO_VIEWER];

    if(filters.listing!==null) conditions.push(`coalesce(p.rental,0) = ${param(filters.listing==="rent" ? 1 : 0)}`);

    for(const word of filters.words){
        conditions.push(`p.search_address LIKE '%' || normalize_text(${param(word)}) || '%'`);
    }

    if(filters.types.length) conditions.push(`p.property_type = ANY(${param(filters.types)}::varchar[])`);
    if(filters.priceMin!==null) conditions.push(`NULLIF(p.price,0) >= ${param(filters.priceMin)}`);
    if(filters.priceMax!==null) conditions.push(`NULLIF(p.price,0) <= ${param(filters.priceMax)}`);
    if(filters.sqmMin!==null) conditions.push(`NULLIF(p.square_meters,0) >= ${param(filters.sqmMin)}`);
    if(filters.sqmMax!==null) conditions.push(`NULLIF(p.square_meters,0) <= ${param(filters.sqmMax)}`);
    if(filters.bedsMin!==null) conditions.push(`p.beds >= ${param(filters.bedsMin)}`);
    if(filters.floorMin!==null) conditions.push(`p.floor >= ${param(filters.floorMin)}`);
    if(filters.builtAfter!==null) conditions.push(`p.construction_date >= ${param(filters.builtAfter)}`);
    if(filters.elevator) conditions.push("p.elevator > 0");
    if(filters.parking) conditions.push("p.parking_space > 0");
    if(filters.balcony) conditions.push("p.balcony > 0");
    if(filters.state!==null) conditions.push(`p.property_state = ${param(filters.state)}`);
    if(filters.energyClasses.length) conditions.push(`p.energy_class = ANY(${param(filters.energyClasses)}::varchar[])`);
    if(filters.associatesOnly) conditions.push("EXISTS (SELECT 1 FROM associates a WHERE a.user_id = $1 AND a.friend_id = p.user_id)");
    return conditions;
}

const SEARCH_POINT_COLUMNS="p.search_lat::float8 AS search_lat,p.search_lon::float8 AS search_lon,p.location_id,l.municipality_id,l.regional_unit_id,l.region_id,";
//the result list: the filters, narrowed to the picked places. Admin mode also returns each listing's visibility.
//area: the map's list instead, narrowed by search point in place of the picked places: {box:[minLon,minLat,maxLon,maxLat]}
//{points:[[lat,lon],…]}, or {municipality:id} for everything in one. Its listings also carry their search point (never the pin itself, see searchPoints) and the
//ids of the places they're in, which is what matches them to the map's circles
const searchProperties= async (database,filters,viewer,area=null)=>{
    const values=viewerParams(viewer);
    const param=(value)=>{ values.push(value); return `$${values.length}`; };
    const conditions=searchConditions(filters,param);

    if(area?.box){
        const [minLon,minLat,maxLon,maxLat]=area.box.map(param);
        conditions.push(`p.search_lat BETWEEN ${minLat} AND ${maxLat} AND p.search_lon BETWEEN ${minLon} AND ${maxLon}`);
    }
    else if(area?.municipality) conditions.push(`l.municipality_id = ${param(area.municipality)}`);
    else if(area){
        const lats=param(area.points.map(([lat])=>lat)), lons=param(area.points.map(([,lon])=>lon));
        conditions.push(`(p.search_lat,p.search_lon) IN (SELECT * FROM unnest(${lats}::numeric[],${lons}::numeric[]))`);
    }
    else{
        const {settlements,neighbourhoods,municipalities,regionalUnits}=filters.locations;
        const places=[];
        if(settlements.length) places.push(`p.location_id = ANY(${param(settlements)}::varchar[])`);
        if(neighbourhoods.length) places.push(`p.neighbourhood_id = ANY(${param(neighbourhoods)}::varchar[])`);
        if(municipalities.length) places.push(`l.municipality_id = ANY(${param(municipalities)}::varchar[])`);
        if(regionalUnits.length) places.push(`l.regional_unit_id = ANY(${param(regionalUnits)}::varchar[])`);
        if(places.length) conditions.push(`(${places.join(" OR ")})`);
    }

    const sql = `SELECT p.property_id,p.square_meters,p.beds,p.baths,p.hero_image,p.floor,p.price,p.rental,p.property_type,
                        p.neighborhood,p.city,p.municipality,u.username AS uploader_username,u.business_name AS uploader_business_name,p.user_id,
                        p.elevator,p.parking_space,p.balcony,p.balcony_square_meters,p.energy_class,p.construction_date,p.property_state,p.last_update,p.description,
                        (SELECT count(*)::int FROM propertyimages i WHERE i.property_id=p.property_id) AS image_count,
                        ${filters.adminMode ? "p.visibility," : ""}${area ? SEARCH_POINT_COLUMNS : ""}count(*) OVER ()::int AS total
                 FROM properties p
                 JOIN users u ON u.user_id = p.user_id
                 JOIN locations l ON l.location_id = p.location_id
                 WHERE ${conditions.join("\n                   AND ")}
                 ORDER BY ${SEARCH_ORDER[filters.sort]}, p.property_id DESC
                 LIMIT ${param(filters.limit)} OFFSET ${param(filters.offset)}`;
    const {rows} = await database.query(sql,values);
    //an offset past the end has no rows to carry the total, so it reads as 0 there
    const total=rows.length ? rows[0].total : 0;
    return {success:true,total,properties:rows.map(row=>{ delete row.total; return row; })};
}

//the map's areas, without counts: every region, regional unit and municipality, with the point its circle sits on
//(its most populated settlement's, which is always on land, unlike an average of its settlements) and the box
//around its settlements' points (what the map fits to when the circle is clicked). One pass over the settlements:
//each grouping set keeps one of the three ids, so the first one that isn't null is the unit's. A unit without
//any settlement point has null point and box. Named in the nominative for the map ("Αττική", not the official
//genitive "Αττικής"), short_name where the names file has none
const getSearchAreas= async (database)=>{
    const sql = `WITH geo AS (
                     SELECT coalesce(municipality_id,regional_unit_id,region_id) AS id,
                            (array_agg(lat ORDER BY population_2021 DESC NULLS LAST, location_id))[1]::float8 AS lat,
                            (array_agg(lon ORDER BY population_2021 DESC NULLS LAST, location_id))[1]::float8 AS lon,
                            min(lat)::float8 AS min_lat, max(lat)::float8 AS max_lat,
                            min(lon)::float8 AS min_lon, max(lon)::float8 AS max_lon
                     FROM locations
                     WHERE level = 'settlement' AND lat IS NOT NULL
                     GROUP BY GROUPING SETS ((region_id),(regional_unit_id),(municipality_id))
                 )
                 SELECT l.location_id AS id,l.level,coalesce(l.nominative_name,l.short_name) AS name,l.regional_unit_id,l.region_id,
                        g.lat,g.lon,g.min_lat,g.max_lat,g.min_lon,g.max_lon
                 FROM locations l
                 LEFT JOIN geo g ON g.id = l.location_id
                 WHERE l.level IN ('region','regional_unit','municipality')
                 ORDER BY l.location_id`;
    const {rows} = await database.query(sql);
    return rows;
}

//how many listings matching the filters the viewer can see, per region, regional unit and municipality (the map's
//circles). Same conditions as the list, but not narrowed to the picked places, so every circle keeps its count
const countSearchAreas= async (database,filters,viewer)=>{
    const values=viewerParams(viewer);
    const param=(value)=>{ values.push(value); return `$${values.length}`; };
    const conditions=searchConditions(filters,param);
    const sql = `SELECT coalesce(l.municipality_id,l.regional_unit_id,l.region_id) AS id, count(*)::int AS count
                 FROM properties p
                 JOIN locations l ON l.location_id = p.location_id
                 WHERE ${conditions.join("\n                   AND ")}
                 GROUP BY GROUPING SETS ((l.region_id),(l.regional_unit_id),(l.municipality_id))`;
    const {rows} = await database.query(sql,values);
    return rows;
}

//the upgrade nudge on the map: per region, how many matching listings the viewer would see in its regional units
//outside their zone if their plan covered them. It's VISIBLE_TO_VIEWER for the same viewer with the zone gate
//opened ($3 = true), so it promises exactly what unlocking would show (no Region listings of brokers based there,
//only Public ones and their associates'), and never counts Private ones (admin level 0). $4 still holds the
//viewer's own units, which are left out: those are already in the circle's own count
const countLockedSearchAreas= async (database,filters,viewer)=>{
    const values=viewerParams({...viewer,adminLevel:0,zone:{...viewer.zone,all:true}});
    const param=(value)=>{ values.push(value); return `$${values.length}`; };
    const conditions=[...searchConditions(filters,param),"NOT (l.regional_unit_id = ANY($4::varchar[]))"];
    const sql = `SELECT l.region_id AS id, count(*)::int AS count
                 FROM properties p
                 JOIN locations l ON l.location_id = p.location_id
                 WHERE ${conditions.join("\n                   AND ")}
                 GROUP BY l.region_id`;
    const {rows} = await database.query(sql,values);
    return rows;
}

//the map's view once zoomed in, for the listings in a box: per settlement (its point, a count, and bounds: the box
//[west,south,east,north] around its listings' search points, for the map to fit), and per search
//point (properties.search_lat/search_lon, where the map draws listings). A search point is the pin only when the
//broker shows it ('exact'), else the neighbourhood's or the settlement's point, so this never gives a hidden or
//approximate pin away. Area points are named after their place, so the map can say where the listings are. limit caps
//each list (the map says "zoom in" when it's reached)
const searchPoints= async (database,filters,viewer,bbox,limit)=>{
    const values=viewerParams(viewer);
    const param=(value)=>{ values.push(value); return `$${values.length}`; };
    const conditions=searchConditions(filters,param);
    const [minLon,minLat,maxLon,maxLat]=bbox.map(param);
    const limitParam=param(limit+1);

    const settlementsSql = `SELECT l.location_id AS id,l.short_name AS name,l.lat::float8 AS lat,l.lon::float8 AS lon,count(*)::int AS count,
                        ARRAY[coalesce(min(p.search_lon),l.lon),coalesce(min(p.search_lat),l.lat),
                              coalesce(max(p.search_lon),l.lon),coalesce(max(p.search_lat),l.lat)]::float8[] AS bounds
                 FROM properties p
                 JOIN locations l ON l.location_id = p.location_id
                 WHERE ${conditions.join("\n                   AND ")}
                   AND l.lat BETWEEN ${minLat} AND ${maxLat} AND l.lon BETWEEN ${minLon} AND ${maxLon}
                 GROUP BY l.location_id
                 ORDER BY count(*) DESC, l.location_id
                 LIMIT ${limitParam}`;

    //one marker per point: exact (the listing's own pin) or not. A generated "Κέντρο" shares its settlement's point,
//so one point can hold listings of both: place_id/neighbourhood_name name the neighbourhood when all its listings
//are in it, else the settlement (place_id, settlement_name) when they share one, else nothing. settlement_id
//is that settlement in both cases
    const pointsSql = `WITH listed AS (
                     SELECT p.search_lat,p.search_lon,
                            (p.pin_visibility = 'exact' AND p.pin_lat IS NOT NULL) AS exact,
                            p.location_id,l.short_name AS settlement_name,n.neighbourhood_id,n.name AS neighbourhood_name
                     FROM properties p
                     JOIN locations l ON l.location_id = p.location_id
                     LEFT JOIN neighbourhoods n ON n.neighbourhood_id = p.neighbourhood_id
                     WHERE ${conditions.join("\n                       AND ")}
                       AND p.search_lat BETWEEN ${minLat} AND ${maxLat} AND p.search_lon BETWEEN ${minLon} AND ${maxLon}
                 )
                 SELECT search_lat::float8 AS lat,search_lon::float8 AS lon,exact,
                        CASE WHEN exact THEN NULL
                             WHEN count(DISTINCT coalesce(neighbourhood_id,location_id)) = 1 THEN min(coalesce(neighbourhood_id,location_id))
                             WHEN count(DISTINCT location_id) = 1 THEN min(location_id) END AS place_id,
                        CASE WHEN NOT exact AND count(DISTINCT coalesce(neighbourhood_id,location_id)) = 1 THEN min(neighbourhood_name) END AS neighbourhood_name,
                        CASE WHEN count(DISTINCT location_id) = 1 THEN min(settlement_name) END AS settlement_name,
                        CASE WHEN count(DISTINCT location_id) = 1 THEN min(location_id) END AS settlement_id,
                        count(*)::int AS count
                 FROM listed
                 GROUP BY search_lat,search_lon,exact
                 ORDER BY count(*) DESC, search_lat, search_lon
                 LIMIT ${limitParam}`;

    const [settlements,points]=await Promise.all([database.query(settlementsSql,values),database.query(pointsSql,values)]);
    return {
        settlements:settlements.rows.slice(0,limit),
        points:points.rows.slice(0,limit),
        truncated:settlements.rows.length>limit || points.rows.length>limit
    };
}

export {searchProperties,searchPoints,getSearchAreas,countSearchAreas,countLockedSearchAreas,canAccessProperty,getLocationNames,createProperty,createPropertyImageReferences,syncHeroImage,setPropertyImageOrder,getPropertyDetails,getUserProperties,getPropertyImages,updateProperty,getAssociatesProperties,getFavouriteStatus,addFavourite,removeFavourite,getFavouriteProperties,getPropertiesCount,getUserProfileProperties}