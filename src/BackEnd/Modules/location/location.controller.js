import * as locationService from './location.service.js';
import { ValidationError } from '../../utils/validationError.js';

const searchLocations= async (req,res)=>{
    try{
        let payload={ database : res.locals.database,
            query : req.query.q,
            scope : req.query.scope
        };
        let result = await locationService.searchLocations(payload);
        res.status(200).json(result);
    }
    catch (e) {
        if (e instanceof ValidationError) {
            return res.status(400).json({success:false,message:e.message,errors:e.errors});
        }
        res.status(500).json({success:false,message:"Error searching locations"});
        console.log(e)
    }
};

const listNeighbourhoods= async (req,res)=>{
    try{
        let payload={ database : res.locals.database,
            locationId : req.params.locationId
        };
        let result = await locationService.listNeighbourhoods(payload);
        res.status(200).json(result);
    }
    catch (e) {
        if (e instanceof ValidationError) {
            return res.status(400).json({success:false,message:e.message,errors:e.errors});
        }
        res.status(500).json({success:false,message:"Error listing neighbourhoods"});
        console.log(e)
    }
};

const getOutline= async (req,res)=>{
    try{
        let payload={ database : res.locals.database,
            locationId : req.params.locationId
        };
        let result = await locationService.getOutline(payload);
        res.status(200).json(result);
    }
    catch (e) {
        if (e instanceof ValidationError) {
            return res.status(400).json({success:false,message:e.message,errors:e.errors});
        }
        res.status(500).json({success:false,message:"Error finding the outline"});
        console.log(e)
    }
};

const getSettlementOutlines= async (req,res)=>{
    try{
        let payload={ database : res.locals.database,
            locationId : req.params.locationId
        };
        let result = await locationService.getSettlementOutlines(payload);
        res.status(200).json(result);
    }
    catch (e) {
        if (e instanceof ValidationError) {
            return res.status(400).json({success:false,message:e.message,errors:e.errors});
        }
        res.status(500).json({success:false,message:"Error finding the settlement outlines"});
        console.log(e)
    }
};

const getSectorAt= async (req,res)=>{
    try{
        let payload={ database : res.locals.database,
            lat : req.query.lat,
            lon : req.query.lon,
            settlementId : req.query.settlement
        };
        let result = await locationService.getSectorAt(payload);
        res.status(200).json(result);
    }
    catch (e) {
        if (e instanceof ValidationError) {
            return res.status(400).json({success:false,message:e.message,errors:e.errors});
        }
        res.status(500).json({success:false,message:"Error finding the sector"});
        console.log(e)
    }
};

const getMunicipalityAt= async (req,res)=>{
    try{
        let payload={ database : res.locals.database,
            lat : req.query.lat,
            lon : req.query.lon
        };
        let result = await locationService.getMunicipalityAt(payload);
        res.status(200).json(result);
    }
    catch (e) {
        if (e instanceof ValidationError) {
            return res.status(400).json({success:false,message:e.message,errors:e.errors});
        }
        res.status(500).json({success:false,message:"Error finding the municipality"});
        console.log(e)
    }
};

const getPlaces= async (req,res)=>{
    try{
        let payload={ database : res.locals.database,
            ids : req.query.id
        };
        let result = await locationService.getPlaces(payload);
        res.status(200).json(result);
    }
    catch (e) {
        if (e instanceof ValidationError) {
            return res.status(400).json({success:false,message:e.message,errors:e.errors});
        }
        res.status(500).json({success:false,message:"Error finding the places"});
        console.log(e)
    }
};

const listRegionalUnits= async (req,res)=>{
    try{
        let result = await locationService.listRegionalUnits({database : res.locals.database});
        res.status(200).json(result);
    }
    catch (e) {
        res.status(500).json({success:false,message:"Error listing regional units"});
        console.log(e)
    }
};

const listRegions= async (req,res)=>{
    try{
        let result = await locationService.listRegions({database : res.locals.database});
        res.status(200).json(result);
    }
    catch (e) {
        res.status(500).json({success:false,message:"Error listing regions"});
        console.log(e)
    }
};

export {searchLocations,listNeighbourhoods,listRegionalUnits,listRegions,getOutline,getSettlementOutlines,getSectorAt,getMunicipalityAt,getPlaces}
