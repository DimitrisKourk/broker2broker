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

//the place a point is in, for the property form's map pin: the ELSTAT community whose boundary holds it, that
//community's settlement with the closest point, and the settlement's neighbourhood closest to the pin within
//NEIGHBOURHOOD_RADIUS. Same shape as a searchLocations entry, so the form handles it like a picked place; null
//when the point is in no community (the sea, or a coast ELSTAT draws further in). The caller checks lat/lon
const placeAt= async (payload)=>{
    const {database,lat,lon}=payload;
    const areas= await locationRepository.communityAreasAround(database,lat,lon);
    const area= areas.find(candidate=>pointInPolygons(lon,lat,candidate.polygons));
    if(!area) return null;

    const settlement= await locationRepository.nearestSettlementInCommunity(database,area.community_code,lat,lon);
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
//only asks for a neighbourhood's public point: a sector found from a listing's hidden pin would give the pin away
const getSectorAt= async (payload)=>{
    const {lat,lon,errors}=parsePoint(payload.lat,payload.lon);
    if(errors) throw new ValidationError("Invalid point",errors);
    const sectors= await locationRepository.sectorsAround(payload.database,lat,lon);
    const sector= sectors.find(candidate=>pointInPolygons(lon,lat,candidate.polygons));
    return {success:true,outline:sector ? {id:sector.kaek7,polygons:sector.polygons} : null};
}

//the borders are the same for every viewer and change only with a new `npm run db:borders`, so each level is read once
//per process (an API restart shows new ones). A failed read isn't kept
const areaOutlines=new Map();
const cachedAreaOutlines= (database,level)=>{
    if(!areaOutlines.has(level)){
        areaOutlines.set(level,locationRepository.listAreaOutlines(database,level).catch(e=>{ areaOutlines.delete(level); throw e; }));
    }
    return areaOutlines.get(level);
}

//the widest box sectors are given for, in degrees of longitude and latitude: the view the map shows them at, padded
const SECTOR_BOX_MAX=[1.6,1];
const OUTLINE_BOX_LIMITS=[17,33,32,43];

const parseOutlineBox= (value,[maxWidth,maxHeight])=>{
    const invalid=(reason)=>new ValidationError("Invalid bbox",{bbox:reason});
    const parts= typeof value === "string" ? value.split(",") : [];
    if(parts.length!==4 || parts.some(part=>!/^\d{1,3}(\.\d{1,8})?$/.test(part))) throw invalid("Four numbers: minLon,minLat,maxLon,maxLat");
    const [west,south,east,north]=parts.map(Number);
    const [lonLow,latLow,lonHigh,latHigh]=OUTLINE_BOX_LIMITS;
    if(west>=east || south>=north) throw invalid("Each min below its max");
    if(west<lonLow || east>lonHigh || south<latLow || north>latHigh) throw invalid("Inside Greece");
    if(east-west>maxWidth || north-south>maxHeight) throw invalid("Zoom in");
    return [west,south,east,north];
}

//the lines the search map draws for a whole level, {outlines:[{id, area_id, polygons}]}: every regional unit's or
//municipality's border, or the sectors (cut at the settlement outlines) in a bbox. Where none have been built, the list
//is empty
const listOutlines= async (payload)=>{
    const {database,level,bbox}=payload;
    if(level==="regional_unit" || level==="municipality") return {success:true,outlines:await cachedAreaOutlines(database,level)};
    if(level!=="sector") throw new ValidationError("Invalid level",{level:"One of: regional_unit, municipality, sector"});
    const outlines= await locationRepository.settlementSectorsIn(database,parseOutlineBox(bbox,SECTOR_BOX_MAX));
    return {success:true,outlines:outlines};
}

const listRegionalUnits= async (payload)=>{
    const regionalUnits= await locationRepository.listRegionalUnits(payload.database);
    return {success:true,regionalUnits:regionalUnits};
}

const listRegions= async (payload)=>{
    const regions= await locationRepository.listRegions(payload.database);
    return {success:true,regions:regions};
}

export {searchLocations,listNeighbourhoods,listRegionalUnits,listRegions,placeAt,getOutline,getSettlementOutlines,listOutlines,getSectorAt}
