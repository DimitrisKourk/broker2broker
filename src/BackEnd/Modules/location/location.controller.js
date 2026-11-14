import * as locationService from './location.service.js';
import { ValidationError } from '../../utils/validationError.js';

const searchLocations= async (req,res)=>{
    try{
        let payload={ database : res.locals.database,
            query : req.query.q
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

export {searchLocations}
