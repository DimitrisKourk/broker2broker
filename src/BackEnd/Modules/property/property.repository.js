import {convertPropertyJSONtoArray} from "../../utils/convertPropertyJSONtoArray.js";

//true if requestorId is in the owner's associates list
const isAssociateOf= async (database,ownerId,requestorId)=>{
    const sql = 'SELECT EXISTS (SELECT * FROM associates WHERE user_id=$1 and friend_id=$2) as association_exists';
    const {rows} = await database.query(sql,[ownerId,requestorId]);
    return !!rows[0].association_exists;
}

//owner always has access; otherwise access follows the property's visibility level
const canAccessProperty= async (database,property,requestorId)=>{
    if(requestorId==property.user_id){
        return true;
    }
    if(property.visibility==="Private"){
        return false;
    }
    if(property.visibility==="Associates"){
        return await isAssociateOf(database,property.user_id,requestorId);
    }
    return property.visibility==="Public";
}

const getPropertyDetails= async (database,propertyId,requestorId)=>{
    const sql = 'SELECT * FROM properties where property_id= $1';
    let values=[parseInt(propertyId)];
    const {rows} = await database.query(sql,values);

    if(rows.length===0){
        return {success:false,message:"No property found matching the given id"};
    }

    if(!(await canAccessProperty(database,rows[0],requestorId))){
        return {success:false,message:"You do not have access to this property"};
    }
    return {success:true,property:rows[0]};


}
const getPropertyImages= async (database,propertyId,requestorId)=>{
    const propertySql = 'SELECT user_id,visibility FROM properties where property_id= $1';
    const {rows:propertyRows} = await database.query(propertySql,[parseInt(propertyId)]);
    if(propertyRows.length===0){
        return {success:false,message:"No property found matching the given id"};
    }
    if(!(await canAccessProperty(database,propertyRows[0],requestorId))){
        return {success:false,message:"You do not have access to this property's images"};
    }

    const sql = 'SELECT * FROM propertyimages where property_id= $1';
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
    const sql = 'SELECT user_id,property_id,beds,baths,square_meters,hero_image,floor,price,rental,property_type,neighborhood,city,municipality FROM properties WHERE user_id=$1 LIMIT 20';
    const {rows} = await database.query(sql,values);
    console.log(rows);
    if(rows.length===0){
        return {success:false,message:"No property found"};
    }
    else{
        return {success:true,properties:rows};
    }
        
        

}

const getUserProfileProperties= async (database,userId,association)=>{
    console.log(association,userId)
    const values=[userId];
    let sql = 'SELECT user_id,property_id,beds,baths,square_meters,hero_image,floor,price,rental,property_type,neighborhood,city,municipality FROM properties WHERE user_id=$1';
    if(association==='myself'){
        sql+=' LIMIT 20'
    }
    else if(association==='associates'){
        sql+=" AND visibility!='Private' LIMIT 20"
    }
    else if(association==='not associated'){
        sql+=" AND visibility!='Private' AND visibility!='Associates' LIMIT 20"
    }
        
        
    const {rows} = await database.query(sql,values);
    if(rows.length===0){
        console.log("NOT found user profile properties");
        return {success:false,message:"No property found"};
    }
    else{
        console.log("found user profile properties");
        return {success:true,properties:rows};
    }
}

const getAssociatesProperties= async (database,requestorId)=>{
    const values=[requestorId];
    const sql = "SELECT property_id,square_meters,beds,baths,hero_image,floor,price,rental,property_type,neighborhood,city,municipality,username AS uploader_username,associates.friend_id AS user_id FROM (properties LEFT JOIN associates ON associates.friend_id = properties.user_id)JOIN users on users.user_id=associates.friend_id WHERE associates.user_id=$1 and properties.visibility!='Private'";
    const {rows} = await database.query(sql,values);
    console.log(rows);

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
        const sql=  'INSERT INTO properties(property_type,rental,construction_date,kaek,country,region,regional_unit,municipality,city,neighborhood,property_address,last_update,upload_date,square_meters,price,floor,elevator,beds,baths,parking_space,property_state,balcony,balcony_square_meters,property_orientation,heating_type,heating_means,energy_class,description,visibility,user_id,property_owner_name,property_owner_phone,location_id,neighbourhood_id) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,NOW(),NOW(),$12,$13,$14,$15,$16,$17,$18,$19,$20,$21,$22,$23,$24,$25,$26,$27,$28,$29,$30,$31,$32) RETURNING property_id';
        const result=await database.query(sql,values);
        if(result.rowCount){
            return {success:true,propertyId:result.rows[0].property_id,message:"Property data uploaded successfully"};
        }
        else{
            return {success:false,propertyId:-1,message:"Property data uploaded failed uploading"};
        }
    
}

const createPropertyImageReferences=async(database,propertyImageData,propertyId)=>{

    let values=[];
    //Boooleans to int for saving in db
    for (let image of propertyImageData ){
        values.push(propertyId,image);        
    }
    let sql=  'INSERT INTO propertyimages(property_id,image_path) VALUES ';
    const imageNumber=propertyImageData.length-1;
    for(let i=0;i<=imageNumber;i++){
        //each image takes two params: ($1,$2),($3,$4),...
        if(i===imageNumber){
            sql+=`($${2*i+1},$${2*i+2})`;
        }
        else{
            sql+=`($${2*i+1},$${2*i+2}),`;
        }
    }
    const result=await database.query(sql,values);
    if(result.rowCount){
        return {imagesSuccess:true,imagesMessage:"Property image references uploaded successfully"};
    }

}
const createPropertyHeroImageReference=async(database,propertyHeroImage,propertyId)=>{

    try{
        //only a property still on the default image gets a new one, so images added on edit keep the current cover
        let values=[propertyHeroImage,propertyId,'/property-default.png'];

        let sql=  'UPDATE properties SET hero_image=$1 WHERE property_id=$2 AND (hero_image IS NULL OR hero_image=$3)';

        const result=await database.query(sql,values);
        return {heroImageSuccess:true,heroImageMessage:result.rowCount ? "Property hero image uploaded successfully" : "Property hero image kept"};

    }
    catch(e){
        console.log(e);
        throw e;
    }
}

const updateProperty=async(database,propertyData,userId)=>{

    
        console.log(propertyData,userId,propertyData.property_id);
        // take the custom json, convert to array with default values ready for Database and normalize bool to int.
        let values=convertPropertyJSONtoArray("update",propertyData,userId);
        console.log(values);
        if('property_id' in propertyData)(values.push(propertyData.property_id));
        values.push(userId)
        const sql=  'UPDATE properties SET property_type=$1,rental=$2,construction_date=$3,kaek=$4,country=$5,region=$6,regional_unit=$7,municipality=$8,city=$9,neighborhood=$10,property_address=$11,last_update=NOW(),square_meters=$12,price=$13,floor=$14,elevator=$15,beds=$16,baths=$17,parking_space=$18,property_state=$19,balcony=$20,balcony_square_meters=$21,property_orientation=$22,heating_type=$23,heating_means=$24,energy_class=$25,description=$26,visibility=$27,property_owner_name=$28,property_owner_phone=$29,location_id=$30,neighbourhood_id=$31 WHERE property_id=$32 AND user_id=$33';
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

const addFavourite= async (database,propertyId,userId)=>{

    let values=[propertyId,userId];
    const sql = 'INSERT INTO favourites  (property_id,user_id,date) VALUES ($1,$2,NOW())';
    const result = await database.query(sql,values);
    if(result.rowCount){
        return {success:true};
    }
        
    return {success:false,message:"Error Adding property to favourites"};
        

}

const removeFavourite= async (database,propertyId,userId)=>{

    let values=[propertyId,userId];
    const sql = 'DELETE FROM favourites WHERE property_id= $1 and user_id=$2';
    const result = await database.query(sql,values);
    if(result.rowCount){
        return {success:true};
    }
        
    return {success:false,message:"Error removing property from favourites"};
        

}

const getFavouriteProperties= async (database,userId)=>{
    const values=[userId];
    const sql = "SELECT properties.property_id,square_meters,beds,baths,hero_image,floor,price,rental,property_type,neighborhood,city,municipality,username AS uploader_username,properties.user_id AS user_id FROM (properties LEFT JOIN favourites ON favourites.property_id = properties.property_id)JOIN users on users.user_id=properties.user_id WHERE favourites.user_id=$1 and properties.visibility!='Private'";
    const {rows} = await database.query(sql,values);
    console.log(rows);
    if(rows.length===0){
        return {success:false,message:"No properties found"};
    }
    else{
        return {success:true,properties:rows};
    }
        
        

}

const getPropertiesCount= async (database,userId)=>{
    const values=[userId];
    //pg returns count() (bigint) as a string, so cast to int to keep these numbers in JSON
    const sql = 'select count(*)::int total_properties, (count(*) filter (where rental=0))::int sale_properties, (count(*) filter (where rental=1))::int rental_properties from properties where user_id=$1';
    const {rows} = await database.query(sql,values);
    console.log(rows);
    if(rows.length===0){
        return {success:false,message:"No properties found"};
    }
    else{
        return {success:true,...rows[0]};
    }
        
}


export {getLocationNames,createProperty,createPropertyImageReferences,createPropertyHeroImageReference,getPropertyDetails,getUserProperties,getPropertyImages,updateProperty,getAssociatesProperties,getFavouriteStatus,addFavourite,removeFavourite,getFavouriteProperties,getPropertiesCount,getUserProfileProperties}