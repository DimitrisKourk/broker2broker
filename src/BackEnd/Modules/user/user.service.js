//const repository=require('./user.repository');
//const bcrypt = require("bcrypt");
import * as userRepository from './user.repository.js';

import bcrypt from 'bcrypt';
import { validateRegistration } from '../../../Shared/registrationValidation.js';
import { ValidationError } from '../../utils/validationError.js';
import { NotFoundError } from '../../utils/notFoundError.js';
import { buildLabel } from '../../utils/locationLabel.js';
import { ROLES, COUNTRYWIDE_ROLES } from '../../utils/roles.js';

const getAllUsers= async (payload)=>{
    return await userRepository.getAllUsers(payload.database);
}

const getUserByUsername= async (payload)=>{
    return await userRepository.getUserByUsername(payload.database,payload.username);
}
const getProfilePicture= async (payload)=>{
    return await userRepository.getProfilePicture(payload.database,payload.userId);
}
const getUserByBusinessName= async (payload)=>{
        
    return await userRepository.getUserByBusinessName(payload.database,payload.businessName);
}

const getAssociates= async (payload)=>{
    return await userRepository.getAssociates(payload.database,payload.userId);
}

//returning user to passport.deserializeUser
const getUserPassport= async (payload)=>{
    return await userRepository.getUserPassport(payload.database,payload.id);
}

const validateRegistrationData= (userData)=>{
    const errors = validateRegistration(userData);
    if (Object.keys(errors).length) {
        throw new ValidationError("Invalid registration data", errors);
    }
}

const createUser= async (payload)=>{

    validateRegistrationData(payload.userData);

    //the proposed office must be a real settlement; its label becomes the display-only area_of_operation,
    //so whatever a client sends in area_of_operation is overwritten
    const settlement= await userRepository.getSettlementForLabel(payload.database,payload.userData.proposed_location_id);
    if(!settlement){
        throw new ValidationError("Invalid registration data", {proposed_location_id:"Unknown settlement"});
    }
    payload.userData.area_of_operation=buildLabel(settlement);

    //phones may be typed with +30; store every number the same way, as its 10 digits
    payload.userData.phone_mobile=payload.userData.phone_mobile.replace(/^\+30/,"");
    payload.userData.phone_landline=payload.userData.phone_landline.replace(/^\+30/,"");

    const password  = payload.userData.password;

    //generate hash salt for password
    const salt = await bcrypt.genSalt(12);

    //generate the hashed version of the user's Password

    payload.userData.password=await bcrypt.hash(password, salt);
        
    return await userRepository.createUser(payload.database,payload.userData);
}

const getUserCredentials= async (payload)=>{
    return await userRepository.getUserCredentials(payload.database,payload.username);
}

const checkUsernameExists= async (payload)=>{
    return await userRepository.checkUsernameExists(payload.database,payload.username);
}

const checkSubscription= async (payload)=>{
    return await userRepository.checkSubscription(payload.database,payload.id);
}



//the regional units the user's plan lets them see, for property queries to filter on:
//{all} = the whole country, otherwise unitIds; homeRegionId is for Region visibility (null without a primary location).
//Basic = the primary regional unit, Standard = the primary region + unlocked regions. Any other role, or a
//Basic/Standard user without a primary location, gets an empty zone, so access fails closed.
//user is the session user (req.user[0]): its role is re-read from the database on every request
const getAccessZone= async (payload)=>{
    const {database,user}=payload;
    const home=await userRepository.getHomeLocation(database,user.id);
    const zone={all:false,unitIds:[],homeRegionId:home.home_region_id};

    if(COUNTRYWIDE_ROLES.includes(user.role)){
        zone.all=true;
    }
    else if(user.role===ROLES.BASIC && home.home_location_id){
        zone.unitIds=[home.home_location_id];
    }
    else if(user.role===ROLES.STANDARD && home.home_region_id){
        zone.unitIds=await userRepository.getRegionalUnitsInRegions(database,user.id,home.home_region_id);
    }
    return zone;
}

const getPendingRegistrationRequests= async (payload)=>{
    return await userRepository.getPendingRegistrationRequests(payload.database);
}
const getApprovedRegistrationRequests= async (payload)=>{
    return await userRepository.getApprovedRegistrationRequests(payload.database);
}
const getDeclinedRegistrationRequests= async (payload)=>{
    return await userRepository.getDeclinedRegistrationRequests(payload.database);
}

const getOwnRegistrationRequest= async (payload)=>{
    return await userRepository.getOwnRegistrationRequest(payload.database,payload.id);
}

const REGIONAL_UNIT_ID=/^OTA-RU-\d{5}$/;

//the admin-verified primary regional unit: it must be a real one. area_of_operation becomes the broker's proposed
//settlement label when the unit is the proposal's, otherwise (corrected, or no proposal) the unit's name, so the
//label never names a place outside the verified unit. Used by approval and by later admin changes.
//Returns {id, areaLabel} for the repository
const resolveHomeLocation= async (database,unitId,proposedLocationId)=>{
    if(typeof unitId!=="string" || !REGIONAL_UNIT_ID.test(unitId)){
        throw new ValidationError("Invalid primary location", {home_location_id:"A regional unit id (OTA-RU-…) is required"});
    }
    const unit= await userRepository.getRegionalUnit(database,unitId);
    if(!unit){
        throw new ValidationError("Invalid primary location", {home_location_id:"Unknown regional unit"});
    }
    const proposal= proposedLocationId ? await userRepository.getSettlementForLabel(database,proposedLocationId) : null;
    const areaLabel= proposal?.regional_unit_id===unit.location_id ? buildLabel(proposal) : `Π.Ε. ${unit.short_name}`;
    return {id:unit.location_id, areaLabel:areaLabel};
}

//an admin changing a broker's primary regional unit after approval; the only path besides approval that writes it.
//Pending and declined users get theirs at approval (which would overwrite it), so they're refused here.
//Users created without a request (by hand) are allowed
const setHomeLocation= async (payload)=>{
    const userId= Number(payload.userId);
    if(!Number.isInteger(userId) || userId<1 || userId>2147483647){ //the integer column's range
        throw new ValidationError("Invalid user", {userId:"A user id is required"});
    }
    const registration= await userRepository.getUserRegistration(payload.database,userId);
    if(!registration){
        throw new NotFoundError("User not found");
    }
    if(registration.request_status===0 || registration.request_status===2){
        throw new ValidationError("The registration isn't approved; the primary location is set when it is approved");
    }
    const homeLocation= await resolveHomeLocation(payload.database,payload.homeLocationId,registration.proposed_location_id);
    const result= await userRepository.setHomeLocation(payload.database,userId,homeLocation,payload.admin);
    return {success:true,updated:result.updated,
            message: result.updated ? "Primary location changed" : "Primary location already set to this regional unit"};
}

//request statuses: 0 pending, 1 approved, 2 declined
//approving works from pending, and from declined so a decline can be reversed - approvals are final.
//It needs the verified primary regional unit (home_location_id), set in the same transaction
const approveRegistrationRequest= async (payload)=>{
    const proposedLocationId= payload.request===undefined ? null
        : await userRepository.getRequestProposedLocation(payload.database,payload.request);
    const homeLocation= await resolveHomeLocation(payload.database,payload.homeLocationId,proposedLocationId);
    const result= await userRepository.applyRegistrationDecision(payload.database,{
        requestId:payload.request,
        fromStatuses:[0,2],
        newStatus:1,
        approverId:payload.approver,
        role:-1, //no active plan until the user subscribes
        homeLocation:homeLocation
    });
    if(!result.updated){
        throw new ValidationError("Request not found or already approved");
    }
    return {message:"Request approved successfully",success:true};
}
const DECLINE_REASON_MAX_LENGTH=500; //matches registrationrequests.decline_reason
const declineRegistrationRequest= async (payload)=>{
    const reason= typeof payload.reason==="string" ? payload.reason.trim() : "";
    if(!reason || reason.length>DECLINE_REASON_MAX_LENGTH){
        throw new ValidationError("Invalid decline reason", {reason:`A reason of 1-${DECLINE_REASON_MAX_LENGTH} characters is required`});
    }
    const result= await userRepository.applyRegistrationDecision(payload.database,{
        requestId:payload.request,
        fromStatuses:[0],
        newStatus:2,
        approverId:payload.approver,
        declineReason:reason,
        role:-3 //declined
    });
    if(!result.updated){
        throw new ValidationError("Request not found or no longer pending");
    }
    return {message:"Request declined successfully",success:true};
}

const createAssociationRequest= async (payload)=>{
    return await userRepository.createAssociationRequest(payload.database,payload.requestorId,payload.requesteeId);
}
const cancelAssociationRequest= async (payload)=>{
    return await userRepository.cancelAssociationRequest(payload.database,payload.userId,payload.requestId);
}
const acceptAssociationRequest= async (payload)=>{
    return await userRepository.acceptAssociationRequest(payload.database,payload.userId,payload.requestId);
}
const declineAssociationRequest= async (payload)=>{
    return await userRepository.declineAssociationRequest(payload.database,payload.userId,payload.requestId);
}
const getAssociationStatus= async (payload)=>{
        
    //check if users are already associates
    let status= await userRepository.getAssociationStatus(payload.database,payload.userId1,payload.userId2);
    console.log(status);
    if(status.associates){
        return {associates:true}
    }
        

    //if userts not associates check for association request
    let request= await userRepository.getAssociationRequest(payload.database,payload.userId1,payload.userId2);
    console.log(request);
    if(request.found===false){
        return {associates:false,associationRequest:false};
    } 
        
    if(request.data.requestor_id===payload.userId1){
        //if this session user has send the association request
        return {associates:false,associationRequest:true,userIs:'sender',requestId:request.data.id};
    }
    //if this session user has recieved the association request
    return {associates:false,associationRequest:true,userIs:'receiver',requestId:request.data.id}
    
}

const deleteAssociation= async (payload)=>{
        
    //check if users are already associates
    return await userRepository.deleteAssociation(payload.database,payload.userA,payload.userB);    
}
const uploadProfilePicture= async (payload)=>{
    return await userRepository.uploadProfilePicture(payload.database,payload.profilePicture,payload.userId);
        
}


export {getAccessZone,getProfilePicture,getUserByBusinessName,getUserByUsername,
                getAllUsers, validateRegistrationData, createUser,getUserCredentials,getUserPassport,checkUsernameExists,checkSubscription,getPendingRegistrationRequests,getApprovedRegistrationRequests,getDeclinedRegistrationRequests,getOwnRegistrationRequest,approveRegistrationRequest,setHomeLocation,declineRegistrationRequest,createAssociationRequest,acceptAssociationRequest,declineAssociationRequest,getAssociationStatus,cancelAssociationRequest,deleteAssociation,getAssociates,uploadProfilePicture};