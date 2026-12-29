import * as locationRepository from './location.repository.js';
import { ValidationError } from '../../utils/validationError.js';
import { buildLabel, buildAreaLabel } from '../../utils/locationLabel.js';
import { pointInPolygons } from '../../utils/pointInPolygon.js';
import { parsePoint } from '../../utils/coordinates.js';

const QUERY_MIN_LENGTH=2;
const QUERY_MAX_LENGTH=50;
const RESULT_LIMIT=10;
const AREA_SLOTS=3;     //of RESULT_LIMIT, at most this many municipalities/regional units (scope=search)
const SETTLEMENT_ID=/^OTA-SET-\d{5}$/;
//an OSM place, or the generated "Κέντρο" of a settlement (see property.service.js)
const NEIGHBOURHOOD_ID=/^(OSM-[NWR]-\d+|CTR-OTA-SET-\d{5})$/;
const PLACES_LIMIT=10;  //as many as a search takes
const AREA_ID=/^OTA-(MUN|RU|REG)-\d{5}$/;
const MUNICIPALITY_ID=/^OTA-MUN-\d{5}$/;
//metres: how far a pin may be from a neighbourhood's point for placeAt to suggest it
const NEIGHBOURHOOD_RADIUS=1000;

//a settlement or neighbourhood as the property form's place picker takes it, from a searchPlaces-like row
const describePlace=(settlement,label)=>({
    level: settlement.neighbourhood_id ? "neighbourhood" : "settlement",
    location_id: settlement.location_id,
    //both null for a settlement
    neighbourhood_id: settlement.neighbourhood_id ?? null,
    neighbourhood_name: settlement.neighbourhood_name ?? null,
    label: label,
    //short names, ready for the free-text properties columns until they get a locations FK
    settlement_name: settlement.short_name,
    municipality_id: settlement.municipality_id,
    municipality_name: settlement.municipality_name,
    regional_unit_id: settlement.regional_unit_id,
    regional_unit_name: settlement.regional_unit_name,
    region_id: settlement.region_id,
    region_name: settlement.region_name
});

const searchLocations= async (payload)=>{
    const query= typeof payload.query === "string" ? payload.query.trim() : "";
    if(query.length<QUERY_MIN_LENGTH || query.length>QUERY_MAX_LENGTH){
        throw new ValidationError("Invalid search query", {q:`A query of ${QUERY_MIN_LENGTH}-${QUERY_MAX_LENGTH} characters is required`});
    }

    //punctuation splits words too, so "Αγ. Νικόλαος" and "Αμπελοκήπων - Μενεμένης" don't need it typed
    const words= query.split(/[\s,.·-]+/).filter(Boolean);
    if(!words.length){
        throw new ValidationError("Invalid search query", {q:"The query needs at least one word"});
    }

    if(payload.scope!==undefined && payload.scope!=="search"){
        throw new ValidationError("Invalid scope", {scope:"Leave it out, or search"});
    }

    const forSearch= payload.scope==="search";
    const rows= await locationRepository.searchPlaces(payload.database,query,words,RESULT_LIMIT,forSearch);
    //the search bar names only a place's immediate parent; a neighbourhood whose short label another one in the
    //list shares (a generated "Κέντρο" of two same-named settlements) keeps its municipality to tell them apart
    const shortLabels= forSearch ? rows.map(settlement=>buildLabel(settlement,true)) : [];
    const locations= rows.map((settlement,index)=>({
        ...describePlace(settlement,
            forSearch && shortLabels.indexOf(shortLabels[index])===shortLabels.lastIndexOf(shortLabels[index])
                ? shortLabels[index]
                : buildLabel(settlement)),
        score: settlement.score,
        population: settlement.population_2021
    }));

    //property search can also pick a whole municipality or regional unit. Up to AREA_SLOTS of the RESULT_LIMIT go
    //to them, as a short query ("Λαμ") scores every small village above "Δ. Λαμιέων"; the rest stay places,
    //and the two then merge by score (then population)
    if(forSearch){
        const areas= await locationRepository.searchAreas(payload.database,query,words,AREA_SLOTS);
        locations.length=Math.min(locations.length,RESULT_LIMIT-areas.length);
        locations.push(...areas.map(area=>({
            level: area.level,
            location_id: area.location_id,
            neighbourhood_id: null,
            label: buildAreaLabel(area),
            regional_unit_id: area.regional_unit_id ?? area.location_id,
            regional_unit_name: area.regional_unit_name ?? area.short_name,
            region_id: area.region_id,
            region_name: area.region_name,
            score: area.score,
            population: area.population_2021
        })));
        locations.sort((a,b)=>(b.score-a.score) || ((b.population ?? -1)-(a.population ?? -1)));
    }

    //score and population only rank the list
    return {success:true,locations:locations.map(location=>{
        delete location.score;
        delete location.population;
        return location;
    })};
}

//all of a settlement's neighbourhoods, for the dropdown shown after a settlement is picked;
//an unknown or neighbourhood-less settlement gets an empty list, which the frontend treats the same
const listNeighbourhoods= async (payload)=>{
    if(typeof payload.locationId !== "string" || !SETTLEMENT_ID.test(payload.locationId)){
        throw new ValidationError("Invalid location", {locationId:"A settlement id (OTA-SET-…) is required"});
    }

    //the points are public place data (not anyone's pin): the property form's map centres on them
    const [neighbourhoods,point]= await Promise.all([
        locationRepository.listNeighbourhoods(payload.database,payload.locationId),
        locationRepository.getSettlementPoint(payload.database,payload.locationId)
    ]);
    return {success:true,neighbourhoods:neighbourhoods,point:point};
}

//the closest settlement of the ELSTAT community whose boundary holds the point; null when it's in none
const settlementAt= async (database,lat,lon)=>{
    const areas= await locationRepository.communityAreasAround(database,lat,lon);
    const area= areas.find(candidate=>pointInPolygons(lon,lat,candidate.polygons));
    return area ? locationRepository.nearestSettlementInCommunity(database,area.community_code,lat,lon) : null;
}

//the place a point is in, for the property form's map pin: the ELSTAT community whose boundary holds it, that
//community's settlement with the closest point, and the settlement's neighbourhood closest to the pin within
//NEIGHBOURHOOD_RADIUS. Same shape as a searchLocations entry, so the form handles it like a picked place; null
//when the point is in no community (the sea, or a coast ELSTAT draws further in). The caller checks lat/lon
const placeAt= async (payload)=>{
    const {database,lat,lon}=payload;
    const settlement= await settlementAt(database,lat,lon);
    if(!settlement) return null;
    const neighbourhood= await locationRepository.nearestNeighbourhood(database,settlement.location_id,lat,lon,NEIGHBOURHOOD_RADIUS);
    if(neighbourhood){
        settlement.neighbourhood_id=neighbourhood.neighbourhood_id;
        settlement.neighbourhood_name=neighbourhood.name;
    }
    return describePlace(settlement,buildLabel(settlement));
}

//a place's outline for the search map, {id, polygons}: a settlement's built-up area (null where none has been built),
//or the border of a municipality, regional unit or region
const getOutline= async (payload)=>{
    const {database,locationId}=payload;
    const isSettlement= typeof locationId === "string" && SETTLEMENT_ID.test(locationId);
    if(!isSettlement && !(typeof locationId === "string" && AREA_ID.test(locationId))){
        throw new ValidationError("Invalid location", {locationId:"A location id (OTA-SET-…, OTA-MUN-…, OTA-RU-… or OTA-REG-…) is required"});
    }
    const polygons= isSettlement
        ? await locationRepository.getSettlementOutline(database,locationId)
        : await locationRepository.getAreaOutline(database,locationId);
    return {success:true,outline:polygons && {id:locationId,polygons:polygons}};
}

//all of a municipality's settlement outlines as one, {id (the municipality's), polygons}, or null where none have been built
const getSettlementOutlines= async (payload)=>{
    const {database,locationId}=payload;
    if(typeof locationId !== "string" || !MUNICIPALITY_ID.test(locationId)){
        throw new ValidationError("Invalid location", {locationId:"A municipality id (OTA-MUN-…) is required"});
    }
    const settlements= await locationRepository.listSettlementOutlines(database,locationId);
    return {success:true,outline:settlements.length ? {id:locationId,polygons:settlements.flatMap(row=>row.polygons)} : null};
}

//the cadastre sector a point is in: {id (its 7-character KAEK), polygons}, or null where none has been built. The map
//only asks for a neighbourhood's public point: a sector found from a listing's hidden pin would give the pin away.
//With settlementId, a point in no sector gets that settlement's outline instead, as places without parcels have no sectors
const getSectorAt= async (payload)=>{
    const {lat,lon,errors}=parsePoint(payload.lat,payload.lon);
    if(errors) throw new ValidationError("Invalid point",errors);
    const {settlementId}=payload;
    if(settlementId!==undefined && !(typeof settlementId === "string" && SETTLEMENT_ID.test(settlementId))){
        throw new ValidationError("Invalid location",{settlement:"A settlement id (OTA-SET-…) is required"});
    }
    const sectors= await locationRepository.sectorsAround(payload.database,lat,lon);
    const sector= sectors.find(candidate=>pointInPolygons(lon,lat,candidate.polygons));
    if(!sector && settlementId!==undefined) return getOutline({database:payload.database,locationId:settlementId});
    return {success:true,outline:sector ? {id:sector.kaek7,polygons:sector.polygons} : null};
}

//the municipality a point is in, for the search map's breadcrumbs; null in the sea (see placeAt). The map has the
//names and the areas above it already
const getMunicipalityAt= async (payload)=>{
    const {lat,lon,errors}=parsePoint(payload.lat,payload.lon);
    if(errors) throw new ValidationError("Invalid point",errors);
    const settlement= await settlementAt(payload.database,lat,lon);
    return {success:true,municipality_id:settlement?.municipality_id ?? null};
}

//settlements and neighbourhoods by id, for the search map: {id, settlement_id, municipality_id, lat, lon, bounds}. bounds
//([west,south,east,north]) is a settlement's outline's, or just the point without one and for a neighbourhood.
//Unknown ids are left out
const getPlaces= async (payload)=>{
    const ids= [].concat(payload.ids ?? []);
    const valid= ids.length>0 && ids.length<=PLACES_LIMIT
        && ids.every(id=>typeof id === "string" && (SETTLEMENT_ID.test(id) || NEIGHBOURHOOD_ID.test(id)));
    if(!valid){
        throw new ValidationError("Invalid places", {id:`1-${PLACES_LIMIT} settlement or neighbourhood ids are required`});
    }
    return {success:true,places:await locationRepository.listPlaces(payload.database,ids)};
}

const listRegionalUnits= async (payload)=>{
    const regionalUnits= await locationRepository.listRegionalUnits(payload.database);
    return {success:true,regionalUnits:regionalUnits};
}

const listRegions= async (payload)=>{
    const regions= await locationRepository.listRegions(payload.database);
    return {success:true,regions:regions};
}

export {searchLocations,listNeighbourhoods,listRegionalUnits,listRegions,placeAt,getOutline,getSettlementOutlines,getSectorAt,getMunicipalityAt,getPlaces}
