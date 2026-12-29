import * as propertyRepository from './property.repository.js';
import { ValidationError } from '../../utils/validationError.js';
import { ForbiddenError } from '../../utils/forbiddenError.js';
import { deletePropertyImageFiles } from '../../utils/deletePropertyImageFiles.js';
import * as userService from '../user/user.service.js';
import { ADMIN_ROLES, ROLES } from '../../utils/roles.js';

//how far a role's admin bypass goes (VISIBLE_TO_VIEWER's $2): admins see every listing but Private ones,
//the super admin sees everything
const adminLevel= (role)=>role===ROLES.SUPER_ADMIN ? 2 : role===ROLES.ADMIN ? 1 : 0;

//who is asking, for the repository's visibility rule: requestor is the session user (req.user[0])
const buildViewer= async (database,requestor)=>({
    id:requestor.id,
    isAdmin:ADMIN_ROLES.includes(requestor.role),
    adminLevel:adminLevel(requestor.role),
    zone:await userService.getAccessZone({database,user:requestor})
});

const SETTLEMENT_ID=/^OTA-SET-\d{5}$/;
//an OSM place, or the generated "Κέντρο" of a settlement (CTR-<location_id>)
const NEIGHBOURHOOD_ID=/^(OSM-[NWR]-\d+|CTR-OTA-SET-\d{5})$/;

//the settlement is required and the neighbourhood optional, but it has to be one of the settlement's.
//The name columns are a cache of the ids, filled in here from locations/neighbourhoods so that
//whatever names the client sent are ignored
const resolveLocation= async (database,propertyData)=>{
    const locationId=propertyData.location_id || null;
    const neighbourhoodId=propertyData.neighbourhood_id || null;

    if(locationId===null){
        throw new ValidationError("Invalid location", {location_id:"Pick a settlement"});
    }
    if(typeof locationId!=="string" || !SETTLEMENT_ID.test(locationId)){
        throw new ValidationError("Invalid location", {location_id:"A settlement id (OTA-SET-…) is required"});
    }
    if(neighbourhoodId!==null && (typeof neighbourhoodId!=="string" || !NEIGHBOURHOOD_ID.test(neighbourhoodId))){
        throw new ValidationError("Invalid location", {neighbourhood_id:"A neighbourhood id (OSM-… or CTR-…) is required"});
    }

    const names=await propertyRepository.getLocationNames(database,locationId,neighbourhoodId);
    if(!names){
        throw new ValidationError("Invalid location", {location_id:"Unknown settlement"});
    }
    if(neighbourhoodId!==null && names.neighborhood===null){
        throw new ValidationError("Invalid location", {neighbourhood_id:"The neighbourhood is not in the picked settlement"});
    }

    return {...propertyData,
        location_id:locationId,
        neighbourhood_id:neighbourhoodId,
        country:"Greece",
        region:names.region,
        regional_unit:names.regional_unit,
        municipality:names.municipality,
        city:names.city,
        neighborhood:names.neighborhood ?? ""};
}

//rent (1) or sale (0) has to be picked; left out it used to fall back to sale without asking
const validateListingType= (propertyData)=>{
    if(propertyData.rental!==0 && propertyData.rental!==1){
        throw new ValidationError("Invalid listing type", {rental:"Pick rent or sale"});
    }
}

//the stored values and which fields each type has, mirrored by src/FrontEnd/utils/propertyTypes.js
const PROPERTY_TYPES=["Appartment","Monokatoikia","Commercial Space","Parking","Storage Unit","Plot","Agricultural Land"];
//land has no building: no rooms, floor or elevator, and none of Steps 5 and 6 (LAND_BLANKS)
const LAND_TYPES=["Plot","Agricultural Land"];
const TYPES_WITHOUT_BEDROOMS=["Commercial Space","Parking","Storage Unit",...LAND_TYPES];
const TYPES_WITHOUT_BATHROOMS=["Parking","Storage Unit",...LAND_TYPES];
const TYPES_WITHOUT_ELEVATOR=["Parking",...LAND_TYPES];

const validatePropertyType= (propertyData)=>{
    if(!PROPERTY_TYPES.includes(propertyData.property_type)){
        throw new ValidationError("Invalid property type", {property_type:"Pick a property type"});
    }
}

//column widths in db/schema.sql, mirrored by the maxLength on the Step 3 inputs
const ADDRESS_MAX_LENGTH=60;
const OWNER_NAME_MAX_LENGTH=45;
//Greek numbers only: a landline (2…) or a mobile (69…), 10 digits once spacing and the +30/0030 prefix are dropped
const GREEK_PHONE=/^(2\d{9}|69\d{8})$/;

//all three are optional; trimmed, with the phone stored as bare digits. Missing or null is stored as ""
const validateAddressAndOwner= (propertyData)=>{
    const fields={};
    for(const key of ["property_address","property_owner_name","property_owner_phone"]){
        const value=propertyData[key] ?? "";
        if(typeof value!=="string"){
            throw new ValidationError("Invalid property details", {[key]:"Must be text"});
        }
        fields[key]=value.trim();
    }
    if(fields.property_address.length>ADDRESS_MAX_LENGTH){
        throw new ValidationError("Invalid address", {property_address:`At most ${ADDRESS_MAX_LENGTH} characters`});
    }
    if(fields.property_owner_name.length>OWNER_NAME_MAX_LENGTH){
        throw new ValidationError("Invalid owner name", {property_owner_name:`At most ${OWNER_NAME_MAX_LENGTH} characters`});
    }
    if(fields.property_owner_phone!==""){
        const phone=fields.property_owner_phone.replace(/[\s.-]/g,"").replace(/^(\+30|0030)/,"");
        if(!GREEK_PHONE.test(phone)){
            throw new ValidationError("Invalid owner phone", {property_owner_phone:"Enter a 10-digit Greek phone number"});
        }
        fields.property_owner_phone=phone;
    }
    return {...propertyData,...fields};
}

//mirrored by the Step 4 inputs and FLOOR_OPTIONS in src/FrontEnd/utils/floors.js
const SQM_MAX=100000;
const LAND_SQM_MAX=10000000;    //10.000 stremmata; land is typed in stremmata but stored in m² like the rest
const ROOMS_MAX=10;         //10 stands for "10 and up"
const FLOOR_MIN=-2;         //-2 basement, -1 semi-basement, 0 ground floor
const FLOOR_MAX=10;         //10 stands for "10 and up"

//square meters are required, in whole meters (sent as a number or as the digits typed);
//beds, baths, floor and elevator are optional and stored as 0 when left out.
//Types without bedrooms, bathrooms or an elevator get 0 for them whatever was sent
const validateSizeAndRooms= (propertyData)=>{
    const sqmValue=propertyData.square_meters;
    const sqm=typeof sqmValue==="string" && /^\s*\d+\s*$/.test(sqmValue) ? Number(sqmValue) : sqmValue;
    if(sqm===undefined || sqm===null || sqm==="" || sqm===0){
        throw new ValidationError("Invalid size", {square_meters:"Square meters are required"});
    }
    const sqmMax=LAND_TYPES.includes(propertyData.property_type) ? LAND_SQM_MAX : SQM_MAX;
    if(!Number.isInteger(sqm) || sqm<1 || sqm>sqmMax){
        throw new ValidationError("Invalid size", {square_meters:`Whole square meters, 1 to ${sqmMax}`});
    }

    const wholeNumber=(key,min,max)=>{
        const value=propertyData[key] ?? 0;
        if(!Number.isInteger(value) || value<min || value>max){
            throw new ValidationError(`Invalid ${key}`, {[key]:`A whole number from ${min} to ${max}`});
        }
        return value;
    }
    const fields={
        square_meters:sqm,
        beds:wholeNumber("beds",0,ROOMS_MAX),
        baths:wholeNumber("baths",0,ROOMS_MAX),
        floor:wholeNumber("floor",FLOOR_MIN,FLOOR_MAX),
    };

    const elevator=propertyData.elevator ?? 0;
    if(![true,false,0,1].includes(elevator)){
        throw new ValidationError("Invalid elevator", {elevator:"Must be true or false"});
    }
    fields.elevator=elevator===true || elevator===1 ? 1 : 0;

    if(TYPES_WITHOUT_BEDROOMS.includes(propertyData.property_type)) fields.beds=0;
    if(TYPES_WITHOUT_BATHROOMS.includes(propertyData.property_type)) fields.baths=0;
    if(TYPES_WITHOUT_ELEVATOR.includes(propertyData.property_type)) fields.elevator=0;
    return {...propertyData,...fields};
}

//the stored values, mirrored by the Step 5 option lists; energy classes are the Greek ΠΕΑ scale in Greek letters
const HEATING_TYPES=["Central Heating","Independant Heating","No Heating"];
const HEATING_MEANS=["Air Condition","Heating diesel","Gas","Wood","Pellets","Underfloor Heating","No Heating Means"];
const ENERGY_CLASSES=["Α+","Α","Β+","Β","Γ","Δ","Ε","Ζ","Η"];

//all three are optional: left out, null or "" is stored as "", anything else has to be one of the listed values
const validateHeatingAndEnergy= (propertyData)=>{
    const fields={};
    for(const [key,allowed,message] of [
        ["heating_type",HEATING_TYPES,"Pick a listed heating type"],
        ["heating_means",HEATING_MEANS,"Pick a listed heating means"],
        ["energy_class",ENERGY_CLASSES,"Pick a listed energy class"]]){
        const value=propertyData[key] ?? "";
        if(value!=="" && !allowed.includes(value)){
            throw new ValidationError(`Invalid ${key}`, {[key]:message});
        }
        fields[key]=value;
    }
    return {...propertyData,...fields};
}

//the stored values, mirrored by the Step 6 option lists
const PROPERTY_STATES=["Renovated","Partially Renovated","Needs Renovation"];
const ORIENTATIONS=["North","South","East","West","Northeast","Northwest","Southeast","Southwest"];
const PARKING_MAX=10;           //10 stands for "10 and up"
const CONSTRUCTION_YEAR_MIN=1800;
const CONSTRUCTION_YEARS_AHEAD=5;   //listings still being built
const BALCONY_SQM_MAX=10000;

//a whole number sent as a number or as the digits typed; left out, null or "" is 0, which is stored as "not set"
const optionalWholeNumber= (value)=>{
    if(value===undefined || value===null || value==="") return 0;
    if(typeof value==="string" && /^\s*\d+\s*$/.test(value)) return Number(value);
    return value;
}

//everything on Step 6 is optional. Without a balcony its square meters are stored as 0 whatever was sent
const validateCondition= (propertyData)=>{
    const fields={};

    const year=optionalWholeNumber(propertyData.construction_date);
    const maxYear=new Date().getFullYear()+CONSTRUCTION_YEARS_AHEAD;
    if(!Number.isInteger(year) || (year!==0 && (year<CONSTRUCTION_YEAR_MIN || year>maxYear))){
        throw new ValidationError("Invalid construction year", {construction_date:`A year from ${CONSTRUCTION_YEAR_MIN} to ${maxYear}`});
    }
    fields.construction_date=year;

    for(const [key,allowed,message] of [
        ["property_state",PROPERTY_STATES,"Pick a listed property state"],
        ["property_orientation",ORIENTATIONS,"Pick a listed orientation"]]){
        const value=propertyData[key] ?? "";
        if(value!=="" && !allowed.includes(value)){
            throw new ValidationError(`Invalid ${key}`, {[key]:message});
        }
        fields[key]=value;
    }

    const parking=propertyData.parking_space ?? 0;
    if(!Number.isInteger(parking) || parking<0 || parking>PARKING_MAX){
        throw new ValidationError("Invalid parking spaces", {parking_space:`A whole number from 0 to ${PARKING_MAX}`});
    }
    fields.parking_space=parking;

    const balcony=propertyData.balcony ?? 0;
    if(![true,false,0,1].includes(balcony)){
        throw new ValidationError("Invalid balcony", {balcony:"Must be true or false"});
    }
    fields.balcony=balcony===true || balcony===1 ? 1 : 0;

    const balconySqm=optionalWholeNumber(propertyData.balcony_square_meters);
    if(fields.balcony===1 && (!Number.isInteger(balconySqm) || balconySqm<0 || balconySqm>BALCONY_SQM_MAX)){
        throw new ValidationError("Invalid balcony size", {balcony_square_meters:`Whole square meters, 0 to ${BALCONY_SQM_MAX}`});
    }
    fields.balcony_square_meters=fields.balcony===1 ? balconySqm : 0;

    return {...propertyData,...fields};
}

//mirrored by src/FrontEnd/utils/price.js and the Step 8 visibility options; the visibility CHECK in db/schema.sql
//allows the same four, and VISIBLE_TO_VIEWER in property.repository.js says who each one reaches
const PRICE_MAX=1000000000;
//whole euros, as a number or as typed: plain digits, or groups of three split by "." "," or a space (150.000)
const PRICE_TEXT=/^(\d+|\d{1,3}([., ]\d{3})+)$/;
const VISIBILITIES=["Private","Associates","Region","Public"];
const DESCRIPTION_MAX_LENGTH=500;

//price is required; visibility defaults to Private and the description is optional, trimmed and stored as "" when left out
const validatePriceAndListing= (propertyData)=>{
    const priceValue=propertyData.price;
    const price=typeof priceValue==="string" && PRICE_TEXT.test(priceValue.trim()) ? Number(priceValue.trim().replace(/[., ]/g,"")) : priceValue;
    if(price===undefined || price===null || price==="" || price===0){
        throw new ValidationError("Invalid price", {price:"A price is required"});
    }
    if(!Number.isInteger(price) || price<1 || price>PRICE_MAX){
        throw new ValidationError("Invalid price", {price:`Whole euros, 1 to ${PRICE_MAX}`});
    }

    const visibility=propertyData.visibility ?? "Private";
    if(!VISIBILITIES.includes(visibility)){
        throw new ValidationError("Invalid visibility", {visibility:"Pick a listed visibility"});
    }

    const descriptionValue=propertyData.description ?? "";
    if(typeof descriptionValue!=="string"){
        throw new ValidationError("Invalid description", {description:"Must be text"});
    }
    const description=descriptionValue.trim();
    //counted in characters, as varchar counts them, not in UTF-16 units
    if([...description].length>DESCRIPTION_MAX_LENGTH){
        throw new ValidationError("Invalid description", {description:`At most ${DESCRIPTION_MAX_LENGTH} characters`});
    }

    return {...propertyData,price,visibility,description};
}

//Greece's bounding box, mirrored by properties_pin_check in db/schema.sql and src/FrontEnd/utils/pin.js
const PIN_LAT_MIN=34, PIN_LAT_MAX=42, PIN_LON_MIN=19, PIN_LON_MAX=30;
const PIN_VISIBILITIES=["hidden","approximate","exact"];

//a coordinate as a number or as the digits stored ("37.975565", which the edit form loads); left out, null or "" is null
const coordinate= (value)=>{
    if(value===undefined || value===null || value==="") return null;
    if(typeof value==="string" && /^\s*-?\d+(\.\d+)?\s*$/.test(value)) return Number(value);
    return typeof value==="number" && Number.isFinite(value) ? value : NaN;
}

//the pin is optional, but both coordinates or neither, inside Greece, kept to the 6 decimals the columns store (~10 cm).
//pin_visibility defaults to hidden: only the owner and admins see the pin until the broker chooses to show it, or a circle near it
const validatePin= (propertyData)=>{
    const lat=coordinate(propertyData.pin_lat);
    const lon=coordinate(propertyData.pin_lon);
    if(Number.isNaN(lat) || Number.isNaN(lon)){
        throw new ValidationError("Invalid pin", {pin_lat:"Coordinates must be numbers"});
    }
    if((lat===null)!==(lon===null)){
        throw new ValidationError("Invalid pin", {pin_lat:"Give both coordinates, or neither"});
    }
    if(lat!==null && (lat<PIN_LAT_MIN || lat>PIN_LAT_MAX || lon<PIN_LON_MIN || lon>PIN_LON_MAX)){
        throw new ValidationError("Invalid pin", {pin_lat:"The pin has to be in Greece"});
    }
    const pin_visibility=propertyData.pin_visibility ?? "hidden";
    if(!PIN_VISIBILITIES.includes(pin_visibility)){
        throw new ValidationError("Invalid pin visibility", {pin_visibility:"Must be hidden, approximate or exact"});
    }
    const round=value=>value===null ? null : Math.round(value*1e6)/1e6;
    return {...propertyData,pin_lat:round(lat),pin_lon:round(lon),pin_visibility};
}

//what land stores for the building fields the form hides from it (Step 4's floor, all of Steps 5 and 6).
//Set before the checks, so a value left over from a type picked earlier can't fail a field the broker can't see
const LAND_BLANKS={floor:0,heating_type:"",heating_means:"",energy_class:"",construction_date:0,property_state:"",
    property_orientation:"",parking_space:0,balcony:0,balcony_square_meters:0};

//the checks that don't need the database; resolveLocation then checks the place ids against it
const validatePropertyData= (propertyData)=>{
    validateListingType(propertyData);
    validatePropertyType(propertyData);
    const data=LAND_TYPES.includes(propertyData.property_type) ? {...propertyData,...LAND_BLANKS} : propertyData;
    return validatePin(validatePriceAndListing(validateCondition(validateHeatingAndEnergy(validateSizeAndRooms(validateAddressAndOwner(data))))));
}

const createProperty= async (payload)=>{
    const propertyData=await resolveLocation(payload.database,validatePropertyData(payload.propertyData));
    return await propertyRepository.createProperty(payload.database,propertyData,payload.userId);
}

//used both for a new property and for images added on edit. New images go last, so the cover only changes
//when the property had none
const createPropertyImageReferences= async (payload)=>{
    if(!Array.isArray(payload.propertyImageData) || payload.propertyImageData.length===0){
        throw new ValidationError("No images", {files:"Pick at least one image"});
    }
    let imageReferences= await propertyRepository.createPropertyImageReferences(payload.database,payload.propertyImageData,payload.propertyId);
    let heroImage = await propertyRepository.syncHeroImage(payload.database,payload.propertyId);
    return {...imageReferences,...heroImage};
}

//order: the ids of the images the property keeps, cover first; any image left out is deleted
const setPropertyImageOrder= async (payload)=>{
    const order=payload.order;
    if(!Number.isInteger(payload.propertyId) || payload.propertyId<=0){
        throw new ValidationError("Invalid property id");
    }
    if(!Array.isArray(order) || !order.every(id=>Number.isInteger(id) && id>0) || new Set(order).size!==order.length){
        throw new ValidationError("Invalid image order",{files:"The image order couldn't be read. Reload the property and try again."});
    }
    const result=await propertyRepository.setPropertyImageOrder(payload.database,payload.propertyId,payload.userId,order);
    if(result.success) await deletePropertyImageFiles(result.unusedPaths);
    return {success:result.success,message:result.message};
}

const getPropertyDetails=async(payload)=>{
    const viewer=await buildViewer(payload.database,payload.requestor);
    let result = await propertyRepository.getPropertyDetails(payload.database,payload.propertyId,viewer);
        
    //the original uploader and admins get all data
    if(result.success===false){
        return result;
    }
    //the search point and search text are internal: search reads them in SQL. search_address is normalized
    //place names only, but it's dropped for everyone so a column added to it later can't leak through here
    delete result.property.search_lat;
    delete result.property.search_lon;
    delete result.property.search_address;
    //the approximate circle's offset: with it and the circle (area_lat/area_lon), anyone could work out the pin
    delete result.property.offset_bearing;
    delete result.property.offset_shift;
    delete result.property.offset_radius;
    if(result.property.user_id===viewer.id || viewer.isAdmin){
        return result;
    }

    // if user is not the original property uploader show limited view of the property data
    //Hide Sensitive Data
    delete result.property.visibility;
    delete result.property.property_owner_name;
    delete result.property.property_owner_phone;
    delete result.property.property_address;
    //a pin is shown only when its broker chose to; 'approximate' gets only the circle (area_lat/area_lon/area_radius)
    if(result.property.pin_visibility!=="exact"){
        delete result.property.pin_lat;
        delete result.property.pin_lon;
    }
    delete result.property.pin_visibility;
    return result;
        
}

const getUserProperties=async(payload)=>{
    return await propertyRepository.getUserProperties(payload.database,payload.requestorId);
}
const getUserProfileProperties=async(payload)=>{
    const viewer=await buildViewer(payload.database,payload.requestor);
    return await propertyRepository.getUserProfileProperties(payload.database,payload.userId,viewer);
}

const getFavouriteStatus=async(payload)=>{
    return await propertyRepository.getFavouriteStatus(payload.database,payload.propertyId,payload.userId);
}

const getAssociatesProperties=async(payload)=>{
    const viewer=await buildViewer(payload.database,payload.requestor);
    return await propertyRepository.getAssociatesProperties(payload.database,viewer);
}
const getPropertyImages=async(payload)=>{
    const viewer=await buildViewer(payload.database,payload.requestor);
    return await propertyRepository.getPropertyImages(payload.database,payload.propertyId,viewer);
}

const updateProperty= async (payload)=>{
    const propertyData=await resolveLocation(payload.database,validatePropertyData(payload.propertyData));
    return await propertyRepository.updateProperty(payload.database,propertyData,payload.userId);
}

//only a property the user can see can be favourited
const addFavourite= async (payload)=>{
    const viewer=await buildViewer(payload.database,payload.requestor);
    if(!(await propertyRepository.canAccessProperty(payload.database,payload.propertyId,viewer))){
        return {success:false,message:"You do not have access to this property"};
    }
    return await propertyRepository.addFavourite(payload.database,payload.propertyId,viewer.id);
}
const removeFavourite= async (payload)=>{
    return await propertyRepository.removeFavourite(payload.database,payload.propertyId,payload.userId);
}

const getFavouriteProperties=async(payload)=>{
    const viewer=await buildViewer(payload.database,payload.requestor);
    return await propertyRepository.getFavouriteProperties(payload.database,viewer);
}

const getPropertiesCount=async(payload)=>{
    const viewer=await buildViewer(payload.database,payload.requestor);
    return await propertyRepository.getPropertiesCount(payload.database,payload.userId,viewer);
}
//---- search ----
//GET /api/property/search: every query parameter is checked against a fixed list here, and anything else is a 400,
//so the repository only ever sees clean values. Repeatable parameters (loc, type) arrive as an array
const SEARCH_PAGE_SIZE=24;
const SEARCH_MAX_OFFSET=SEARCH_PAGE_SIZE*400;
const SEARCH_MAX_LOCATIONS=10;
const SEARCH_MAX_LOC_LENGTH=200;  //an id plus its label
const SEARCH_MAX_WORDS=6;
const SEARCH_MAX_TEXT=100;
const INT_MAX=2147483647;   //the integer columns' ceiling
const SEARCH_SORTS=["newest","price_asc","price_desc","ppm"];
const SEARCH_PARAMS=["listing","loc","q","type","priceMin","priceMax","sqmMin","sqmMax","bedsMin","floorMin",
    "builtAfter","elevator","parking","balcony","state","energyMin","by","sort","offset","admin"];
const MUNICIPALITY_ID=/^OTA-MUN-\d{5}$/;
//a picked place, by level: a property matches on its settlement, its neighbourhood, or the municipality or
//regional unit its settlement sits in
const SEARCH_LOCATION_LEVELS=[
    ["settlements",SETTLEMENT_ID],
    ["neighbourhoods",NEIGHBOURHOOD_ID],
    ["municipalities",MUNICIPALITY_ID],
    ["regionalUnits",/^OTA-RU-\d{5}$/]];

const asList= (value)=>value===undefined ? [] : (Array.isArray(value) ? value : [value]);

//one value of a parameter that may appear once; "" counts as left out
const single= (query,key)=>{
    const value=query[key];
    if(Array.isArray(value)) throw new ValidationError(`Invalid ${key}`, {[key]:"Give it once"});
    return value===undefined || value==="" ? null : value;
}

const searchInteger= (query,key,min,max)=>{
    const value=single(query,key);
    if(value===null) return null;
    if(typeof value!=="string" || !/^-?\d{1,10}$/.test(value) || Number(value)<min || Number(value)>max){
        throw new ValidationError(`Invalid ${key}`, {[key]:`A whole number from ${min} to ${max}`});
    }
    return Number(value);
}

const searchChoice= (query,key,allowed)=>{
    const value=single(query,key);
    if(value!==null && !allowed.includes(value)){
        throw new ValidationError(`Invalid ${key}`, {[key]:`One of: ${allowed.join(", ")}`});
    }
    return value;
}

const searchRange= (query,minKey,maxKey)=>{
    const min=searchInteger(query,minKey,0,INT_MAX);
    const max=searchInteger(query,maxKey,0,INT_MAX);
    if(min!==null && max!==null && min>max){
        throw new ValidationError(`Invalid ${minKey}`, {[minKey]:`Can't be more than ${maxKey}`});
    }
    return [min,max];
}

//requirePlace: false for the map's counts, which cover the whole zone (see searchAreas)
const validateSearchQuery= (query,{requirePlace=true}={})=>{
    const unknown=Object.keys(query).filter(key=>!SEARCH_PARAMS.includes(key));
    if(unknown.length){
        throw new ValidationError("Unknown search parameter", Object.fromEntries(unknown.map(key=>[key,"Not a search parameter"])));
    }

    const listing=searchChoice(query,"listing",["sale","rent"]);

    const locations=Object.fromEntries(SEARCH_LOCATION_LEVELS.map(([level])=>[level,[]]));
    const locs=asList(query.loc);
    //a search is always narrowed to picked places, so no query has to look through a whole access zone;
    //free text (q) only narrows further, it doesn't count, since one short word can match nearly every address
    if(requirePlace && locs.length===0){
        throw new ValidationError("Missing loc", {loc:"Pick at least one place"});
    }
    if(locs.length>SEARCH_MAX_LOCATIONS){
        throw new ValidationError("Invalid loc", {loc:`At most ${SEARCH_MAX_LOCATIONS} places`});
    }
    //the search page keeps each place's label in its URL after a "~" (id~label) so it can show the chips again
    //after a reload; only the id counts here, the label is dropped unread
    for(const loc of locs){
        const id=typeof loc==="string" && loc.length<=SEARCH_MAX_LOC_LENGTH ? loc.split("~")[0] : null;
        const level=id && SEARCH_LOCATION_LEVELS.find(([,pattern])=>pattern.test(id));
        if(!level) throw new ValidationError("Invalid loc", {loc:"Pick a listed place"});
        if(!locations[level[0]].includes(id)) locations[level[0]].push(id);
    }

    //free text: every word has to appear in the address; LIKE wildcards are dropped so they match literally nothing
    const text=single(query,"q");
    if(text!==null && (typeof text!=="string" || text.length>SEARCH_MAX_TEXT)){
        throw new ValidationError("Invalid q", {q:`At most ${SEARCH_MAX_TEXT} characters`});
    }
    const words=text===null ? [] : text.replace(/[%_\\]/g," ").split(/\s+/).filter(Boolean);
    if(words.length>SEARCH_MAX_WORDS){
        throw new ValidationError("Invalid q", {q:`At most ${SEARCH_MAX_WORDS} words`});
    }

    const types=[...new Set(asList(query.type))];
    if(types.some(type=>!PROPERTY_TYPES.includes(type))){
        throw new ValidationError("Invalid type", {type:`One of: ${PROPERTY_TYPES.join(", ")}`});
    }

    const [priceMin,priceMax]=searchRange(query,"priceMin","priceMax");
    const [sqmMin,sqmMax]=searchRange(query,"sqmMin","sqmMax");

    //energyMin is the worst class still wanted: ENERGY_CLASSES runs from best to worst
    const energyMin=searchChoice(query,"energyMin",ENERGY_CLASSES);

    return {
        listing,
        locations,
        words,
        types,
        priceMin,priceMax,sqmMin,sqmMax,
        bedsMin:searchInteger(query,"bedsMin",1,4),
        floorMin:searchInteger(query,"floorMin",-2,10),
        builtAfter:searchInteger(query,"builtAfter",CONSTRUCTION_YEAR_MIN,new Date().getFullYear()+CONSTRUCTION_YEARS_AHEAD),
        elevator:searchChoice(query,"elevator",["1"])!==null,
        parking:searchChoice(query,"parking",["1"])!==null,
        balcony:searchChoice(query,"balcony",["1"])!==null,
        state:searchChoice(query,"state",PROPERTY_STATES),
        energyClasses:energyMin===null ? [] : ENERGY_CLASSES.slice(0,ENERGY_CLASSES.indexOf(energyMin)+1),
        associatesOnly:searchChoice(query,"by",["any","associates"])==="associates",
        sort:searchChoice(query,"sort",SEARCH_SORTS) ?? "newest",
        offset:searchInteger(query,"offset",0,SEARCH_MAX_OFFSET) ?? 0,
        limit:SEARCH_PAGE_SIZE,
        adminMode:searchChoice(query,"admin",["1"])!==null
    };
}

const validateSearchPage= ({offset})=>{
    if(offset%SEARCH_PAGE_SIZE!==0){
        throw new ValidationError("Invalid offset", {offset:`A multiple of ${SEARCH_PAGE_SIZE}`});
    }
}

const searchProperties=async(payload)=>{
    const filters=validateSearchQuery(payload.query);
    validateSearchPage(filters);
    const viewer=await searchViewer(payload,filters);
    return await propertyRepository.searchProperties(payload.database,filters,viewer);
}

//the viewer for a search: admin mode is for admins only; outside it an admin searches like any broker with
//their zone, in it by their admin level
const searchViewer= async (payload,filters)=>{
    const viewer=await buildViewer(payload.database,payload.requestor);
    if(filters.adminMode && !viewer.isAdmin){
        throw new ForbiddenError("Admin mode is for admins only");
    }
    if(!filters.adminMode) viewer.adminLevel=0;
    return viewer;
}

//the areas' names, points and boxes come from the locations data alone, the same for every viewer and filter, so
//they're read once per process: reloading the locations (npm run db:locations / db:neighbourhoods) needs an API
//restart to show here. A failed read isn't kept, so the next request tries again
let searchAreasCache=null;
const cachedSearchAreas= (database)=>{
    if(!searchAreasCache){
        searchAreasCache=propertyRepository.getSearchAreas(database).catch(e=>{ searchAreasCache=null; throw e; });
    }
    return searchAreasCache;
}

const box= (area)=>area.min_lon===null ? null : [area.min_lon,area.min_lat,area.max_lon,area.max_lat];

//GET /api/property/search/areas: the map's circles, for the same query string as the list. Every region, regional
//unit and municipality comes back with its point, its box and how many matching listings the viewer can see there.
//Picked places (loc), sort and offset are accepted but don't count: each circle keeps its own number whatever the
//list shows. A unit outside the viewer's zone is locked, without a count, except a region: it gets lockedCount,
//what an upgrade would add there (the upgrade nudge), also when only some of its regional units are outside the zone
const searchAreas=async(payload)=>{
    const filters=validateSearchQuery(payload.query,{requirePlace:false});
    const viewer=await searchViewer(payload,filters);
    const {zone}=viewer;
    const [areas,counts,lockedCounts]=await Promise.all([
        cachedSearchAreas(payload.database),
        propertyRepository.countSearchAreas(payload.database,filters,viewer),
        zone.all ? [] : propertyRepository.countLockedSearchAreas(payload.database,filters,viewer)
    ]);
    const countOf=new Map(counts.map(row=>[row.id,row.count]));
    const lockedCountOf=new Map(lockedCounts.map(row=>[row.id,row.count]));
    const unitLocked=(unitId)=>!zone.all && !zone.unitIds.includes(unitId);
    //a region is locked only when none of its regional units is in the zone
    const openRegions=new Set(areas.filter(area=>area.level==="regional_unit" && !unitLocked(area.id)).map(area=>area.region_id));

    return {success:true,all:zone.all,areas:areas.map(area=>{
        const locked=area.level==="region" ? !openRegions.has(area.id) : unitLocked(area.regional_unit_id ?? area.id);
        const result={
            id:area.id,
            level:area.level,
            name:area.name,
            parentId:area.level==="municipality" ? area.regional_unit_id : area.level==="regional_unit" ? area.region_id : null,
            point:area.lat===null ? null : {lat:area.lat,lon:area.lon},
            bounds:box(area),
            locked,
            count:locked ? null : (countOf.get(area.id) ?? 0)
        };
        if(area.level==="region" && !zone.all) result.lockedCount=lockedCountOf.get(area.id) ?? 0;
        return result;
    })};
}

//GET /api/property/search/points: the map once zoomed in. bbox=minLon,minLat,maxLon,maxLat is the map's view and
//takes the place of a picked place as what bounds the scan, so it can't be wider than SEARCH_BBOX_MAX_* (a town, or a
//city's middle, on a large screen: about zoom 11). The other parameters are the list's filters (loc, sort and offset
//accepted but not counted, as for the areas)
const SEARCH_BBOX_MAX_LON=1.6;
const SEARCH_BBOX_MAX_LAT=1.0;
//a little beyond Greece's box (19–30, 34–42), as the map's bounds are
const SEARCH_BBOX_LIMITS=[17,33,32,43];
const SEARCH_POINTS_LIMIT=1000;

const validateBbox= (value)=>{
    const invalid=(reason)=>new ValidationError("Invalid bbox", {bbox:reason});
    if(value===undefined || value==="") throw invalid("Give the map's view as minLon,minLat,maxLon,maxLat");
    if(typeof value!=="string") throw invalid("Give it once");
    const parts=value.split(",");
    if(parts.length!==4 || parts.some(part=>!/^-?\d{1,3}(\.\d{1,8})?$/.test(part))){
        throw invalid("Four numbers: minLon,minLat,maxLon,maxLat");
    }
    const [minLon,minLat,maxLon,maxLat]=parts.map(Number);
    const [lonLow,latLow,lonHigh,latHigh]=SEARCH_BBOX_LIMITS;
    if(minLon>=maxLon || minLat>=maxLat) throw invalid("Each min below its max");
    if(minLon<lonLow || maxLon>lonHigh || minLat<latLow || maxLat>latHigh) throw invalid("Inside Greece");
    if(maxLon-minLon>SEARCH_BBOX_MAX_LON || maxLat-minLat>SEARCH_BBOX_MAX_LAT) throw invalid("Zoom in");
    return [minLon,minLat,maxLon,maxLat];
}

const searchPoints=async(payload)=>{
    const {bbox,...query}=payload.query;
    const box=validateBbox(bbox);
    const filters=validateSearchQuery(query,{requirePlace:false});
    const viewer=await searchViewer(payload,filters);
    const result=await propertyRepository.searchPoints(payload.database,filters,viewer,box,SEARCH_POINTS_LIMIT);
    return {success:true,...result};
}

//the search points of a clicked circle: a merged one stands for several. Repeated point=lat,lon
const SEARCH_MAX_POINTS=200;
const validatePoints= (value)=>{
    const invalid=(reason)=>new ValidationError("Invalid point", {point:reason});
    const list=asList(value);
    if(list.length>SEARCH_MAX_POINTS) throw invalid(`At most ${SEARCH_MAX_POINTS} points`);
    const [lonLow,latLow,lonHigh,latHigh]=SEARCH_BBOX_LIMITS;
    return list.map(point=>{
        if(typeof point!=="string" || !/^\d{1,3}(\.\d{1,8})?,\d{1,3}(\.\d{1,8})?$/.test(point)) throw invalid("Two numbers: lat,lon");
        const [lat,lon]=point.split(",").map(Number);
        if(lat<latLow || lat>latHigh || lon<lonLow || lon>lonHigh) throw invalid("Inside Greece");
        return [lat,lon];
    });
}

//GET /api/property/search/in-view: the cards beside the map, a page at a time. Either what the map shows (bbox, as for
//the points), one circle's listings (point) or a whole municipality's; the other parameters are the list's, loc accepted but not counted
const searchInView=async(payload)=>{
    const {bbox,point,municipality,...query}=payload.query;
    if([bbox,point,municipality].filter(value=>value!==undefined).length!==1){
        throw new ValidationError("Invalid area", {bbox:"Give one of bbox, point or municipality"});
    }
    if(municipality!==undefined && !(typeof municipality==="string" && MUNICIPALITY_ID.test(municipality))){
        throw new ValidationError("Invalid municipality", {municipality:"Give one listed municipality"});
    }
    const area=municipality!==undefined ? {municipality} : point!==undefined ? {points:validatePoints(point)} : {box:validateBbox(bbox)};
    const filters=validateSearchQuery(query,{requirePlace:false});
    validateSearchPage(filters);
    const viewer=await searchViewer(payload,filters);
    return await propertyRepository.searchProperties(payload.database,filters,viewer,area);
}

export {searchProperties,searchAreas,searchPoints,searchInView,createProperty,createPropertyImageReferences,setPropertyImageOrder,getPropertyDetails,getUserProperties,getPropertyImages,updateProperty,getAssociatesProperties,getFavouriteStatus,addFavourite,removeFavourite,getFavouriteProperties,getPropertiesCount,getUserProfileProperties}