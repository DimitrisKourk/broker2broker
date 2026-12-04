import * as userService from './user.service.js';
import { trimImagePaths } from '../../utils/trimImagePaths.js';
import { ValidationError } from '../../utils/validationError.js';
import { NotFoundError } from '../../utils/notFoundError.js';

const getAllUsers =  async (req, res) => {
    try{
        let payload={ database : res.locals.database
        };
        let users = await userService.getAllUsers(payload);
        res.status(200).json({success:true,users:users});
    }
    catch (e) {
        res.status(500).json({success:false,message:"Error listing users"});
        console.log(e)
    }
};

const getUserByUsername = async (req, res) => {
    try{
        let payload={ database : res.locals.database,
                  username : req.params.username
        };

        let user = await userService.getUserByUsername(payload);

        res.status(200).json(user);
    }
    catch (e) {
        res.status(500).json({success:false,message:e.message});
    }
};
const getProfilePicture = async (req, res) => {
    try{
        let payload={ database : res.locals.database,
                  userId : req.params.userId
        };

        let result = await userService.getProfilePicture(payload);

        res.status(200).json(result);
    }
    catch (e) {
        res.status(500).json({success:false,message:e.message});
    }
};

const getUserByBusinessName = async (req, res) => {
    try{
        let payload={ database : res.locals.database,
                  businessName : req.params.businessName
        };

        let users = await userService.getUserByBusinessName(payload);

        res.status(200).json(users);
    }
    catch (e) {
        res.status(500).json({success:false,message:e.message});
    }
};

const checkUsernameExists = async (req, res) => {
    try{
        let payload={ database : res.locals.database,
            username : req.body.username
        };

        let data = await userService.checkUsernameExists(payload);
        console.log(data);
        res.status(200).json(data);
    }
    catch (e) {
        res.status(500).json({success:false,message:e.message});
    }
};

const createUser = async (req, res) => {
    try{
        //validate before the username lookup so malformed input never reaches the database
        userService.validateRegistrationData(req.body);

        let payload1={ database : res.locals.database,
            username : req.body.username
        };
        let user =await userService.checkUsernameExists(payload1)

        let payload2={ database : res.locals.database,
            userData : req.body
        };
        if(!user.usernameExists){
            let resData = await userService.createUser(payload2);
            console.log(resData);
            let data = {registerUser: resData.registerUserSuccess, createRequest: resData.createRequestSuccess}
            res.status(200).json(data);
        }
        else res.status(500).json({registerUser: false, createRequest: false, message:user.message});
    }
    catch (e) {
        if (e instanceof ValidationError) {
            return res.status(400).json({registerUser: false, createRequest: false, message: e.message, errors: e.errors});
        }
        //someone took the same username (any casing) between the check above and the insert
        if (e.code === '23505' && e.constraint === 'users_username_lower_idx') {
            return res.status(500).json({registerUser: false, createRequest: false, message: "username unavailable"});
        }
        res.status(500).json({success:false,message:e.message});
    }
};

const logoutUser = async (req, res) => {
    try{
        req.logout((err) => {
            if (err) {
                return res.status(500).json({success:false,message:err.message});
            }
            req.session.destroy();
            res.clearCookie('connect.sid');
            res.status(200).json({loggedOut:true});
        });
    }
    catch (err) {
        res.status(500).json({success:false,message:err.message});
    }
}



const checkSubscription = async (req, res) => {
    try{

        let payload={ database : res.locals.database,
            id : req.user[0].id
        };
        let subPlan = await userService.checkSubscription(payload);

        res.status(200).json(subPlan);
    }
    catch (e) {
        res.status(500).json({success:false,message:e.message});
    }
};

const getPendingRegistrationRequests =  async (req, res) => {
    try{
        let payload={ database : res.locals.database
        };
        let requests = await userService.getPendingRegistrationRequests(payload);
        res.status(200).json({requests});
    }
    catch (e) {
        res.status(500).json({success:false,message:e.message});
    }
};

const getApprovedRegistrationRequests =  async (req, res) => {
    try{
        let payload={ database : res.locals.database
        };
        let requests = await userService.getApprovedRegistrationRequests(payload);
        res.status(200).json({requests});
    }
    catch (e) {
        res.status(500).json({success:false,message:e.message});
    }
};

const getDeclinedRegistrationRequests =  async (req, res) => {
    try{
        let payload={ database : res.locals.database
        };
        let requests = await userService.getDeclinedRegistrationRequests(payload);
        res.status(200).json({requests});
    }
    catch (e) {
        res.status(500).json({success:false,message:e.message});
    }
};

const getOwnRegistrationRequest =  async (req, res) => {
    try{
        let payload={ database : res.locals.database,
            id : req.user[0].id
        };
        let request = await userService.getOwnRegistrationRequest(payload);
        res.status(200).json({request});
    }
    catch (e) {
        res.status(500).json({success:false,message:e.message});
    }
};

const approveRegistrationRequest =  async (req, res) => {
    try{
        let payload={ database : res.locals.database,
            approver:req.user[0].id,
            request:req.body.request_id,
            homeLocationId:req.body.home_location_id
        };
        let requests = await userService.approveRegistrationRequest(payload);
        res.status(200).json(requests);
    }
    catch (e) {
        if (e instanceof ValidationError) {
            return res.status(400).json({success:false,message:e.message,errors:e.errors});
        }
        res.status(500).json({success:false,message:e.message});
    }
};
const declineRegistrationRequest =  async (req, res) => {
    try{
        let payload={ database : res.locals.database,
            approver:req.user[0].id,
            request:req.body.request_id,
            reason:req.body.reason
        };
        let requests = await userService.declineRegistrationRequest(payload);
        res.status(200).json(requests);
    }
    catch (e) {
        if (e instanceof ValidationError) {
            return res.status(400).json({success:false,message:e.message,errors:e.errors});
        }
        res.status(500).json({success:false,message:e.message});
    }
};

const setHomeLocation =  async (req, res) => {
    try{
        let payload={ database : res.locals.database,
            admin:req.user[0].id,
            userId:req.params.userId,
            homeLocationId:req.body.home_location_id
        };
        let result = await userService.setHomeLocation(payload);
        res.status(200).json(result);
    }
    catch (e) {
        if (e instanceof ValidationError) {
            return res.status(400).json({success:false,message:e.message,errors:e.errors});
        }
        if (e instanceof NotFoundError) {
            return res.status(404).json({success:false,message:e.message});
        }
        res.status(500).json({success:false,message:"Error changing the primary location"});
        console.log(e)
    }
};

const setUserRole =  async (req, res) => {
    try{
        let payload={ database : res.locals.database,
            admin:{id:req.user[0].id, role:req.user[0].role},
            userId:req.params.userId,
            role:req.body.role
        };
        let result = await userService.setUserRole(payload);
        res.status(200).json(result);
    }
    catch (e) {
        if (e instanceof ValidationError) {
            return res.status(400).json({success:false,message:e.message,errors:e.errors});
        }
        if (e instanceof NotFoundError) {
            return res.status(404).json({success:false,message:e.message});
        }
        res.status(500).json({success:false,message:"Error changing the role"});
        console.log(e)
    }
};

const updateUserDetails =  async (req, res) => {
    try{
        let payload={ database : res.locals.database,
            userId:req.params.userId,
            details:req.body
        };
        let result = await userService.updateUserDetails(payload);
        res.status(200).json(result);
    }
    catch (e) {
        if (e instanceof ValidationError) {
            return res.status(400).json({success:false,message:e.message,errors:e.errors});
        }
        if (e instanceof NotFoundError) {
            return res.status(404).json({success:false,message:e.message});
        }
        res.status(500).json({success:false,message:"Error saving the user details"});
        console.log(e)
    }
};

//the session user's own plan coverage; takes no user id, so it can only ever read the caller's
const getOwnAccessZone =  async (req, res) => {
    try{
        let result = await userService.getOwnAccessZone({database:res.locals.database,
            user:{id:req.user[0].id, role:req.user[0].role}});
        res.status(200).json(result);
    }
    catch (e) {
        res.status(500).json({success:false,message:"Error loading your access zone"});
        console.log(e)
    }
};

const getRegionAccess =  async (req, res) => {
    try{
        let payload={ database : res.locals.database,
            userId:req.params.userId
        };
        let result = await userService.getRegionAccess(payload);
        res.status(200).json(result);
    }
    catch (e) {
        if (e instanceof ValidationError) {
            return res.status(400).json({success:false,message:e.message,errors:e.errors});
        }
        if (e instanceof NotFoundError) {
            return res.status(404).json({success:false,message:e.message});
        }
        res.status(500).json({success:false,message:"Error loading the region access"});
        console.log(e)
    }
};

const grantRegionAccess =  async (req, res) => {
    try{
        let payload={ database : res.locals.database,
            admin:req.user[0].id,
            userId:req.params.userId,
            regionId:req.body.region_id,
            expiresAt:req.body.expires_at
        };
        let result = await userService.grantRegionAccess(payload);
        res.status(200).json(result);
    }
    catch (e) {
        if (e instanceof ValidationError) {
            return res.status(400).json({success:false,message:e.message,errors:e.errors});
        }
        if (e instanceof NotFoundError) {
            return res.status(404).json({success:false,message:e.message});
        }
        res.status(500).json({success:false,message:"Error granting the region access"});
        console.log(e)
    }
};

const revokeRegionAccess =  async (req, res) => {
    try{
        let payload={ database : res.locals.database,
            userId:req.params.userId,
            regionId:req.params.regionId
        };
        let result = await userService.revokeRegionAccess(payload);
        res.status(200).json(result);
    }
    catch (e) {
        if (e instanceof ValidationError) {
            return res.status(400).json({success:false,message:e.message,errors:e.errors});
        }
        if (e instanceof NotFoundError) {
            return res.status(404).json({success:false,message:e.message});
        }
        res.status(500).json({success:false,message:"Error revoking the region access"});
        console.log(e)
    }
};

const createAssociationRequest =  async (req, res) => {
    try{
        let payload={ database : res.locals.database,
            requestorId:req.user[0].id,
            requesteeId:req.params.userId
        };
        let request= await userService.createAssociationRequest(payload);
        res.status(200).json(request);
    }
    catch (e) {
        res.status(500).json({success:false,message:e.message});
    }
};

const cancelAssociationRequest =  async (req, res) => {
    try{
        let payload={ database : res.locals.database,
            userId:req.user[0].id,
            requestId:req.params.requestId
        };
        let request = await userService.cancelAssociationRequest(payload);
        res.status(200).json(request);
    }
    catch (e) {
        res.status(500).json({success:false,message:e.message});
    }
};

const acceptAssociationRequest =  async (req, res) => {
    try{
        let payload={ database : res.locals.database,
            userId:req.user[0].id,
            requestId:req.params.requestId
        };
        let request = await userService.acceptAssociationRequest(payload);
        res.status(200).json(request);
    }
    catch (e) {
        res.status(500).json({success:false,message:e.message});
    }
};
const deleteAssociation =  async (req, res) => {
    try{
        let payload={ database : res.locals.database,
            userA:req.user[0].id,
            userB:req.params.userId
        };
        let request = await userService.deleteAssociation(payload);
        res.status(200).json(request);
    }
    catch (e) {
        res.status(500).json({success:false,message:e.message});
    }
};
const declineAssociationRequest =  async (req, res) => {
    try{
        let payload={ database : res.locals.database,
            userId:req.user[0].id,
            requestId:req.params.requestId
        };
        let request = await userService.declineAssociationRequest(payload);
        res.status(200).json(request);
    }
    catch (e) {
        res.status(500).json({success:false,message:e.message});
    }
};

const getAssociationStatus=  async (req, res) => {
    try{
        let payload={ database : res.locals.database,
            userId1:req.user[0].id, // current session user
            userId2:req.params.userId // the user profile being viewed
        };
        let associationStatus = await userService.getAssociationStatus(payload);
       
        res.status(200).json({associationStatus});
    }
    catch (e) {
        console.log(e)
        res.status(500).json({success:false,message:e.message});
    }
};

const getAssociates =  async (req, res) => {
    try{
        let payload={ database : res.locals.database,
            userId:req.user[0].id,
        };
        let users = await userService.getAssociates(payload);
        res.status(200).json(users);
    }
    catch (e) {
        res.status(500).json({success:false,message:e.message});
    }
};
const uploadProfilePicture= async(req,res)=>{
    try{
        let imagePath= req.file.path;//get paths
        let imagePathsArray=  trimImagePaths([imagePath],'profiles') ; //trim paths
        let payload={ database : res.locals.database,
                profilePicture : imagePathsArray[0],
                userId:req.user[0].id
        };
        let result= await userService.uploadProfilePicture(payload);
        console.log(result);

        res.status(200).json(result)
    }
    catch (e) {
        let result={success:false,message:"Error uploading property data.   " +e}
        res.status(500).json(result);
    }
}

export {getProfilePicture,uploadProfilePicture,getUserByBusinessName,getAllUsers,getUserByUsername,createUser,logoutUser,checkUsernameExists,checkSubscription,getPendingRegistrationRequests,getApprovedRegistrationRequests,getDeclinedRegistrationRequests,getOwnRegistrationRequest,approveRegistrationRequest,declineRegistrationRequest,setHomeLocation,getOwnAccessZone,setUserRole,updateUserDetails,getRegionAccess,grantRegionAccess,revokeRegionAccess,createAssociationRequest,acceptAssociationRequest,declineAssociationRequest,getAssociationStatus,cancelAssociationRequest,deleteAssociation,getAssociates};