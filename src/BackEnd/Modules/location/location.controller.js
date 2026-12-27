import { promisify } from 'node:util';
import { gzip } from 'node:zlib';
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

const compress=promisify(gzip);

//up to a few MB of coordinates, so it goes out compressed, and the browser may keep it for an hour
const listOutlines= async (req,res)=>{
    try{
        let payload={ database : res.locals.database,
            level : req.query.level,
            bbox : req.query.bbox
        };
        let result = await locationService.listOutlines(payload);
        res.set({"Cache-Control":"private, max-age=3600","Vary":"Origin, Accept-Encoding"});
        if(!req.acceptsEncodings("gzip")) return res.status(200).json(result);
        const body = await compress(JSON.stringify(result));
        res.status(200).set("Content-Encoding","gzip").type("json").send(body);
    }
    catch (e) {
        res.removeHeader("Cache-Control");
        if (e instanceof ValidationError) {
            return res.status(400).json({success:false,message:e.message,errors:e.errors});
        }
        res.status(500).json({success:false,message:"Error listing the outlines"});
        console.log(e)
    }
};

const getSectorAt= async (req,res)=>{
    try{
        let payload={ database : res.locals.database,
            lat : req.query.lat,
            lon : req.query.lon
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

export {searchLocations,listNeighbourhoods,listRegionalUnits,listRegions,getOutline,getSettlementOutlines,listOutlines,getSectorAt}
