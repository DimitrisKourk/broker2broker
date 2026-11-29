import * as locationRepository from './location.repository.js';
import { ValidationError } from '../../utils/validationError.js';

const QUERY_MIN_LENGTH=2;
const QUERY_MAX_LENGTH=50;
const RESULT_LIMIT=10;
const SETTLEMENT_ID=/^OTA-SET-\d{5}$/;

//[neighbourhood ·] short name · community (only when a sibling shares the name) · (qualifier) · Δ. municipality
//municipality names are genitive ("Κοζάνης"), so they read as "Δ. Κοζάνης"
const buildLabel=(settlement)=>{
    let parts=settlement.neighbourhood_name ? [settlement.neighbourhood_name] : [];
    parts.push(settlement.short_name);
    if(settlement.ambiguous && settlement.community){
        parts.push(settlement.community);
    }
    if(settlement.qualifier){
        parts.push(`(${settlement.qualifier})`);
    }
    parts.push(`Δ. ${settlement.municipality_name}`);
    return parts.join(" · ");
}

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

    const rows= await locationRepository.searchPlaces(payload.database,query,words,RESULT_LIMIT);
    const locations= rows.map(settlement=>({
        location_id: settlement.location_id,
        //both null for a settlement
        neighbourhood_id: settlement.neighbourhood_id,
        neighbourhood_name: settlement.neighbourhood_name,
        label: buildLabel(settlement),
        //short names, ready for the free-text properties columns until they get a locations FK
        settlement_name: settlement.short_name,
        municipality_id: settlement.municipality_id,
        municipality_name: settlement.municipality_name,
        regional_unit_id: settlement.regional_unit_id,
        regional_unit_name: settlement.regional_unit_name,
        region_id: settlement.region_id,
        region_name: settlement.region_name
    }));
    return {success:true,locations:locations};
}

//all of a settlement's neighbourhoods, for the dropdown shown after a settlement is picked;
//an unknown or neighbourhood-less settlement gets an empty list, which the frontend treats the same
const listNeighbourhoods= async (payload)=>{
    if(typeof payload.locationId !== "string" || !SETTLEMENT_ID.test(payload.locationId)){
        throw new ValidationError("Invalid location", {locationId:"A settlement id (OTA-SET-…) is required"});
    }

    const neighbourhoods= await locationRepository.listNeighbourhoods(payload.database,payload.locationId);
    return {success:true,neighbourhoods:neighbourhoods};
}

const listRegionalUnits= async (payload)=>{
    const regionalUnits= await locationRepository.listRegionalUnits(payload.database);
    return {success:true,regionalUnits:regionalUnits};
}

export {searchLocations,listNeighbourhoods,listRegionalUnits}
