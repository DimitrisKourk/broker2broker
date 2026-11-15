import * as propertyRepository from './property.repository.js';
import { ValidationError } from '../../utils/validationError.js';

const SETTLEMENT_ID=/^OTA-SET-\d{5}$/;
//an OSM place, or the generated "Κέντρο" of a settlement (CTR-<location_id>)
const NEIGHBOURHOOD_ID=/^(OSM-[NWR]-\d+|CTR-OTA-SET-\d{5})$/;

//both ids are optional, but a neighbourhood needs a settlement and has to be one of its neighbourhoods
const validateLocation= async (database,propertyData)=>{
    const locationId=propertyData.location_id || null;
    const neighbourhoodId=propertyData.neighbourhood_id || null;
    if(locationId===null && neighbourhoodId===null) return;

    if(locationId===null){
        throw new ValidationError("Invalid location", {location_id:"Pick a settlement before a neighbourhood"});
    }
    if(typeof locationId!=="string" || !SETTLEMENT_ID.test(locationId)){
        throw new ValidationError("Invalid location", {location_id:"A settlement id (OTA-SET-…) is required"});
    }
    if(neighbourhoodId!==null && (typeof neighbourhoodId!=="string" || !NEIGHBOURHOOD_ID.test(neighbourhoodId))){
        throw new ValidationError("Invalid location", {neighbourhood_id:"A neighbourhood id (OSM-… or CTR-…) is required"});
    }

    const check=await propertyRepository.getLocationCheck(database,locationId,neighbourhoodId);
    if(!check.settlement_exists){
        throw new ValidationError("Invalid location", {location_id:"Unknown settlement"});
    }
    if(neighbourhoodId!==null && !check.neighbourhood_matches){
        throw new ValidationError("Invalid location", {neighbourhood_id:"The neighbourhood is not in the picked settlement"});
    }
}

const createProperty= async (payload)=>{
    await validateLocation(payload.database,payload.propertyData);
    return await propertyRepository.createProperty(payload.database,payload.propertyData,payload.userId);
}

const createPropertyImageReferences= async (payload)=>{
    let imageReferences= await propertyRepository.createPropertyImageReferences(payload.database,payload.propertyImageData,payload.propertyId);
    let heroImage = await propertyRepository.createPropertyHeroImageReference(payload.database,payload.propertyImageData[0],payload.propertyId);
    let result={...imageReferences,...heroImage};

    return result;
}

const getPropertyDetails=async(payload)=>{
        
    let result = await propertyRepository.getPropertyDetails(payload.database,payload.propertyId,payload.requestorId);
        
    //when the requestor is the original property uploader give all data
    if(result.success===false){
        return result;
    }
    if( result.property.user_id===payload.requestorId){
        return result;
    }

    // if user is not the original property uploader show limited view of the property data
    //Hide Sensitive Data
    delete result.property.visibility;
    delete result.property.property_owner_name;
    delete result.property.property_owner_phone;
    delete result.property.property_address;
    return result;
        
}

const getUserProperties=async(payload)=>{
    return await propertyRepository.getUserProperties(payload.database,payload.requestorId);
}
const getUserProfileProperties=async(payload)=>{
    return await propertyRepository.getUserProfileProperties(payload.database,payload.userId,payload.association);
}

const getFavouriteStatus=async(payload)=>{
    return await propertyRepository.getFavouriteStatus(payload.database,payload.propertyId,payload.userId);
}

const getAssociatesProperties=async(payload)=>{
    return await propertyRepository.getAssociatesProperties(payload.database,payload.requestorId);
}
const getPropertyImages=async(payload)=>{
    return await propertyRepository.getPropertyImages(payload.database,payload.propertyId,payload.requestorId);
}

const updateProperty= async (payload)=>{
    await validateLocation(payload.database,payload.propertyData);
    return await propertyRepository.updateProperty(payload.database,payload.propertyData,payload.userId);
}

const addFavourite= async (payload)=>{
    return await propertyRepository.addFavourite(payload.database,payload.propertyId,payload.userId);
}
const removeFavourite= async (payload)=>{
    return await propertyRepository.removeFavourite(payload.database,payload.propertyId,payload.userId);
}

const getFavouriteProperties=async(payload)=>{
    return await propertyRepository.getFavouriteProperties(payload.database,payload.userId);
}

const getPropertiesCount=async(payload)=>{
    return await propertyRepository.getPropertiesCount(payload.database,payload.userId);
}
export {createProperty,createPropertyImageReferences,getPropertyDetails,getUserProperties,getPropertyImages,updateProperty,getAssociatesProperties,getFavouriteStatus,addFavourite,removeFavourite,getFavouriteProperties,getPropertiesCount,getUserProfileProperties}