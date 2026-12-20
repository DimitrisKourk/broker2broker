import * as geocodingService from './geocoding.service.js';
import { ValidationError } from '../../utils/validationError.js';

const reverseGeocode= async (req,res)=>{
    try{
        let payload={ database : res.locals.database,
            lat : req.query.lat,
            lon : req.query.lon
        };
        let result = await geocodingService.reverseGeocode(payload);
        res.status(200).json(result);
    }
    catch (e) {
        if (e instanceof ValidationError) {
            return res.status(400).json({success:false,message:e.message,errors:e.errors});
        }
        res.status(500).json({success:false,message:"Error finding the address"});
        console.log(e)
    }
};

export {reverseGeocode}
