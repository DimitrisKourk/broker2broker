import * as propertyService from './property.service.js';
import { trimImagePaths } from '../../utils/trimImagePaths.js';
import { ValidationError } from '../../utils/validationError.js';
import { ForbiddenError } from '../../utils/forbiddenError.js';

const uploadPropertyData=async (req,res)=>{
    try{
        let payload={ database : res.locals.database,
            propertyData : req.body.propertyData,
            userId: req.user[0].id

        };
        //console.log("Property data received:",payload);
        
        let result = await propertyService.createProperty(payload);
        //let result={success:true,propertyId:2,message:"Property data uploaded successfully"}
        res.status(200).json(result);
        
    }
    catch (e) {
        if (e instanceof ValidationError) {
            return res.status(400).json({success:false,message:e.message,errors:e.errors});
        }
        let result={success:false,message:"Error uploading property data "}
        res.status(500).json(result);
        console.log(e)
    }
};

const uploadPropertyImages= async(req,res)=>{
    try{
        let imagePathsArray= (req.files ?? []).map(file=>{return file.path}); //get paths
        imagePathsArray=  trimImagePaths(imagePathsArray,'properties') ; //trim paths
        
        let payload={ database : res.locals.database,
                propertyImageData : imagePathsArray,
                propertyId:parseInt(req.body.propertyId)
            };

        let result= await propertyService.createPropertyImageReferences(payload);
        console.log(result);

        res.status(200).json(result);}
    catch (e) {
        if (e instanceof ValidationError) {
            return res.status(400).json({success:false,message:e.message,errors:e.errors});
        }
        let result={success:false,message:"Error uploading property data "}
        res.status(500).json(result);
        console.log(e)
    }
}

const setPropertyImageOrder= async(req,res)=>{
    try{
        let payload={ database : res.locals.database,
            propertyId : parseInt(req.params.propertyId),
            userId: req.user[0].id,
            order: req.body?.order
        };
        let result= await propertyService.setPropertyImageOrder(payload);
        res.status(result.success ? 200 : 403).json(result);
    }
    catch (e) {
        if (e instanceof ValidationError) {
            return res.status(400).json({success:false,message:e.message,errors:e.errors});
        }
        res.status(500).json({success:false,message:"Error saving the property images"});
        console.log(e)
    }
}

const getPropertyDetails=async (req,res)=>{
    try{
        let payload={ database : res.locals.database,
            propertyId : req.params.propertyId,
            requestor: req.user[0]
        };
        let result = await propertyService.getPropertyDetails(payload);
        res.status(200).json(result);
    }
    catch (e) {
        let result={success:false,message:"Error uploading property data "}
        res.status(500).json(result);
        console.log(e)
    }
};

const getPropertyImages=async (req,res)=>{
    try{
        let payload={ database : res.locals.database,
            propertyId : req.params.propertyId,
            requestor: req.user[0]
        };
        let result = await propertyService.getPropertyImages(payload);
        res.status(200).json(result);        
    }
    catch (e) {
        let result={success:false,message:"Error uploading property data "}
        res.status(500).json(result);
        console.log(e)
    }
};

const getUserProperties=async (req,res)=>{
    try{
        let payload={ database : res.locals.database,
            requestorId: req.user[0].id
        };
        let result = await propertyService.getUserProperties(payload);
                
        res.status(200).json(result);
        
    }
    catch (e) {
        let result={success:false,message:"Error uploading properties"}
        res.status(500).json(result);
        console.log(e)
    }
};

const getUserProfileProperties=async (req,res)=>{
    try{
        let payload={ database : res.locals.database,
            userId: req.params.userId,
            requestor: req.user[0]
        };
        let result = await propertyService.getUserProfileProperties(payload);
        console.log(result)
        res.status(200).json(result);
    }
    catch (e) {
        let result={success:false,message:e};
        res.status(500).json(result);
    }
};

const getAssociatesProperties=async (req,res)=>{
    try{
        let payload={ database : res.locals.database,
            requestor: req.user[0]
        };
        let result = await propertyService.getAssociatesProperties(payload);
                
        res.status(200).json(result);
        
    }
    catch (e) {
        let result={success:false,message:"Error getting properties"}
        res.status(500).json(result);
        console.log(e)
    }
};

const updatePropertyData=async (req,res)=>{
    try{
        let payload={ database : res.locals.database,
            propertyData : req.body.propertyData,
            userId: req.user[0].id

        };
        console.log("Property data received:",payload.propertyData);
        
        let result = await propertyService.updateProperty(payload);
        //let result={success:true,propertyId:2,message:"Property data uploaded successfully"}
        res.status(200).json(result);

        
    }
    catch (e) {
        if (e instanceof ValidationError) {
            return res.status(400).json({success:false,message:e.message,errors:e.errors});
        }
        let result={success:false,message:"Error updating property data "}
        res.status(500).json(result);
        console.log(e)
    }
};

const getFavouriteStatus=async (req,res)=>{
    try{
        let payload={ database : res.locals.database,
            propertyId : req.params.propertyId,
            userId: req.user[0].id
        };
        let result = await propertyService.getFavouriteStatus(payload);
        res.status(200).json(result);
        
    }
    catch (e) {
        let result={success:false,message:"Error uploading property data "}
        res.status(500).json(result);
        console.log(e)
    }
};

const addFavourite=async (req,res)=>{
    try{
        let payload={ database : res.locals.database,
            propertyId : req.params.propertyId,
            requestor: req.user[0]
        };
        let result = await propertyService.addFavourite(payload);
        res.status(result.success ? 200 : 403).json(result);
        
    }
    catch (e) {
        let result={success:false,message:"Error adding favourite property"}
        res.status(500).json(result);
        console.log(e)
    }
};

const removeFavourite=async (req,res)=>{
    try{
        let payload={ database : res.locals.database,
            propertyId : req.params.propertyId,
            userId: req.user[0].id
        };
        let result = await propertyService.removeFavourite(payload);
        res.status(200).json(result);
        
    }
    catch (e) {
        let result={success:false,message:"Error removing favourite property"}
        res.status(500).json(result);
        console.log(e)
    }
};

const getFavouriteProperties=async (req,res)=>{
    try{
        let payload={ database : res.locals.database,
            requestor: req.user[0]
        };
        let result = await propertyService.getFavouriteProperties(payload);
                
        res.status(200).json(result);
        
    }
    catch (e) {
        let result={success:false,message:"Error getting favourite properties"}
        res.status(500).json(result);
        console.log(e)
    }
};

const getPropertiesCount=async (req,res)=>{
    try{
        let payload={ database : res.locals.database,
            userId: req.params.userId,
            requestor: req.user[0]
        };
        let result = await propertyService.getPropertiesCount(payload);
                
        res.status(200).json(result);
        
    }
    catch (e) {
        let result={success:false,message:"Error getting properties count"}
        res.status(500).json(result);
        console.log(e)
    }
};

//search filters come from the query string; a bad one is a 400 with the field that failed
const searchProperties=async (req,res)=>{
    try{
        let payload={ database : res.locals.database,
            requestor: req.user[0],
            query: req.query
        };
        let result = await propertyService.searchProperties(payload);
        res.status(200).json(result);
    }
    catch (e) {
        if (e instanceof ValidationError) {
            return res.status(400).json({success:false,message:e.message,errors:e.errors});
        }
        if (e instanceof ForbiddenError) {
            return res.status(403).json({success:false,message:e.message});
        }
        res.status(500).json({success:false,message:"Error searching properties"});
        console.log(e)
    }
};

//the map's circles for the same filters (see propertyService.searchAreas); errors as for the list
const searchAreas=async (req,res)=>{
    try{
        let payload={ database : res.locals.database,
            requestor: req.user[0],
            query: req.query
        };
        let result = await propertyService.searchAreas(payload);
        res.status(200).json(result);
    }
    catch (e) {
        if (e instanceof ValidationError) {
            return res.status(400).json({success:false,message:e.message,errors:e.errors});
        }
        if (e instanceof ForbiddenError) {
            return res.status(403).json({success:false,message:e.message});
        }
        res.status(500).json({success:false,message:"Error counting properties by area"});
        console.log(e)
    }
};

//the map's listings in a box, once zoomed in (see propertyService.searchPoints); errors as for the list
const searchPoints=async (req,res)=>{
    try{
        let payload={ database : res.locals.database,
            requestor: req.user[0],
            query: req.query
        };
        let result = await propertyService.searchPoints(payload);
        res.status(200).json(result);
    }
    catch (e) {
        if (e instanceof ValidationError) {
            return res.status(400).json({success:false,message:e.message,errors:e.errors});
        }
        if (e instanceof ForbiddenError) {
            return res.status(403).json({success:false,message:e.message});
        }
        res.status(500).json({success:false,message:"Error getting properties on the map"});
        console.log(e)
    }
};

//the cards beside the map (see propertyService.searchInView); errors as for the list
const searchInView=async (req,res)=>{
    try{
        let payload={ database : res.locals.database,
            requestor: req.user[0],
            query: req.query
        };
        let result = await propertyService.searchInView(payload);
        res.status(200).json(result);
    }
    catch (e) {
        if (e instanceof ValidationError) {
            return res.status(400).json({success:false,message:e.message,errors:e.errors});
        }
        if (e instanceof ForbiddenError) {
            return res.status(403).json({success:false,message:e.message});
        }
        res.status(500).json({success:false,message:"Error searching properties on the map"});
        console.log(e)
    }
};

export {searchProperties,searchAreas,searchPoints,searchInView,uploadPropertyData,uploadPropertyImages,setPropertyImageOrder,getPropertyDetails,getUserProperties,getPropertyImages,updatePropertyData,getAssociatesProperties,getFavouriteStatus,addFavourite,removeFavourite,getFavouriteProperties,getPropertiesCount,getUserProfileProperties};