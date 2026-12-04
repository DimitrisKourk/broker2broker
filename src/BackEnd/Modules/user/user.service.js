//const repository=require('./user.repository');
//const bcrypt = require("bcrypt");
import * as userRepository from './user.repository.js';

import bcrypt from 'bcrypt';
import { validateRegistration, isValidField, REGISTRATION_RULES } from '../../../Shared/registrationValidation.js';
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

//the session user's own plan coverage, read-only, for their profile: what getAccessZone gives them, with names.
//scope: country (whole country), region (Standard: primary region + add-ons), unit (Basic), none (empty zone).
//Add-on regions are listed for Standard only (the only plan they apply to), unexpired, without who granted them
const getOwnAccessZone= async (payload)=>{
    const {database,user}=payload;
    const zone= await getAccessZone({database,user});
    const home= await userRepository.getHomeLocationNames(database,user.id);
    const scope= zone.all ? 'country'
        : !zone.unitIds.length ? 'none'
        : user.role===ROLES.STANDARD ? 'region' : 'unit';
    const addOnRegions= scope==='region'
        ? (await userRepository.getRegionAccess(database,user.id))
            .filter(grant=>!grant.expired)
            .map(grant=>({id:grant.region_id, name:grant.region_name, expires_at:grant.expires_at}))
        : [];
    return {success:true, role:user.role, scope,
            primaryUnit: home.unit_id ? {id:home.unit_id, name:home.unit_name} : null,
            primaryRegion: home.region_id ? {id:home.region_id, name:home.region_name} : null,
            addOnRegions};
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
const REGION_ID=/^OTA-REG-\d{5}$/;

const parseUserId= (value)=>{
    const userId= Number(value);
    if(!Number.isInteger(userId) || userId<1 || userId>2147483647){ //the integer column's range
        throw new ValidationError("Invalid user", {userId:"A user id is required"});
    }
    return userId;
}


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
    const userId= parseUserId(payload.userId);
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

//roles an admin may set from the users page. Pending (0) and declined (-3) belong to the registration
//approve/decline flow, and Enterprise (4/5) is parked until its employee access controls exist.
//Only a super admin may make a user an admin or remove one
const ADMIN_ASSIGNABLE_ROLES=[ROLES.RESTRICTED,ROLES.NO_PLAN,ROLES.BASIC,ROLES.STANDARD,ROLES.UNLIMITED];
const SUPER_ADMIN_ASSIGNABLE_ROLES=[...ADMIN_ASSIGNABLE_ROLES,ROLES.ADMIN];

//an admin's change of a user's role (their plan). admin is the session user ({id, role}).
//Refused: the admin's own role, a super admin's, an admin's unless by a super admin, and users whose request is
//pending or declined (approve or decline it first). Add-on region grants are kept, inert outside Standard
const setUserRole= async (payload)=>{
    const userId= parseUserId(payload.userId);
    const {admin}=payload;
    const assignable= admin.role===ROLES.SUPER_ADMIN ? SUPER_ADMIN_ASSIGNABLE_ROLES : ADMIN_ASSIGNABLE_ROLES;
    if(!Number.isInteger(payload.role) || !assignable.includes(payload.role)){
        throw new ValidationError("This role can't be set here", {role:"Not an assignable role"});
    }
    if(userId===admin.id){
        throw new ValidationError("You can't change your own role");
    }
    const user= await userRepository.getUserForRoleChange(payload.database,userId);
    if(!user){
        throw new NotFoundError("User not found");
    }
    if(user.role===ROLES.SUPER_ADMIN){
        throw new ValidationError("A super admin's role can't be changed here");
    }
    if(user.role===ROLES.ADMIN && admin.role!==ROLES.SUPER_ADMIN){
        throw new ValidationError("Only a super admin can change an admin's role");
    }
    if(user.request_status===0 || user.request_status===2 || user.role===ROLES.PENDING || user.role===ROLES.DECLINED){
        throw new ValidationError("The registration isn't approved; approve or decline the request first");
    }
    const result= await userRepository.setUserRole(payload.database,userId,payload.role);
    return {success:true,updated:result.updated,
            message: result.updated ? "Role changed" : "The user already has this role"};
}

//the details an admin may edit, checked with the registration rules. Username (the login), password and
//area_of_operation (written from the primary unit) aren't editable
const EDITABLE_DETAILS=['name','surname','business_name','afm','email','phone_mobile','phone_landline'];

const updateUserDetails= async (payload)=>{
    const userId= parseUserId(payload.userId);
    const details={};
    const errors={};
    for(const field of EDITABLE_DETAILS){
        const value= typeof payload.details?.[field]==="string" ? payload.details[field].trim() : payload.details?.[field];
        if(!isValidField(field,value)){
            errors[field]=REGISTRATION_RULES[field].message;
        }
        details[field]=value;
    }
    if(Object.keys(errors).length){
        throw new ValidationError("Invalid user details", errors);
    }
    //phones may be typed with +30; stored as their 10 digits, like at registration
    details.phone_mobile=details.phone_mobile.replace(/^\+30/,"");
    details.phone_landline=details.phone_landline.replace(/^\+30/,"");

    const result= await userRepository.updateUserDetails(payload.database,userId,details);
    if(!result.found){
        throw new NotFoundError("User not found");
    }
    return {success:true,message:"User details saved"};
}

//a Standard broker's add-on regions (locationaccess), granted by admins until a payment flow exists.
//Lists every grant, expired ones included, so the admin sees what lapsed
const getRegionAccess= async (payload)=>{
    const userId= parseUserId(payload.userId);
    const user= await userRepository.getUserForRegionAccess(payload.database,userId);
    if(!user){
        throw new NotFoundError("User not found");
    }
    const regions= await userRepository.getRegionAccess(payload.database,userId);
    return {success:true,role:user.role,homeRegionId:user.home_region_id,regions:regions};
}

//only Standard reads locationaccess (getAccessZone), so grants for other roles would do nothing and are refused.
//The primary region is refused too: it's already in the zone, and a grant row would silently become a real
//add-on if the primary unit later moved to another region. Granting an existing region re-grants it
//(new expiry, granter and time). expiresAt: an ISO date/time in the future, or null/absent for no expiry
const grantRegionAccess= async (payload)=>{
    const userId= parseUserId(payload.userId);
    if(typeof payload.regionId!=="string" || !REGION_ID.test(payload.regionId)){
        throw new ValidationError("Invalid region", {region_id:"A region id (OTA-REG-…) is required"});
    }
    let expiresAt=null;
    if(payload.expiresAt!==undefined && payload.expiresAt!==null && payload.expiresAt!==""){
        const date= typeof payload.expiresAt==="string" ? new Date(payload.expiresAt) : null;
        if(!date || Number.isNaN(date.getTime())){
            throw new ValidationError("Invalid expiry date", {expires_at:"A valid date is required"});
        }
        if(date<=new Date()){
            throw new ValidationError("Invalid expiry date", {expires_at:"The expiry date must be in the future"});
        }
        expiresAt=date;
    }

    const user= await userRepository.getUserForRegionAccess(payload.database,userId);
    if(!user){
        throw new NotFoundError("User not found");
    }
    if(user.role!==ROLES.STANDARD){
        throw new ValidationError("Add-on regions only apply to Standard plan brokers");
    }
    const region= await userRepository.getRegion(payload.database,payload.regionId);
    if(!region){
        throw new ValidationError("Invalid region", {region_id:"Unknown region"});
    }
    if(region.location_id===user.home_region_id){
        throw new ValidationError("This is the broker's primary region, which their plan already includes", {region_id:"Primary region"});
    }

    const result= await userRepository.grantRegionAccess(payload.database,userId,region.location_id,expiresAt,payload.admin);
    return {success:true,created:result.created,
            message: result.created ? "Region access granted" : "Region access updated"};
}

//revoking works for any role, so stale grants can always be cleaned up
const revokeRegionAccess= async (payload)=>{
    const userId= parseUserId(payload.userId);
    if(typeof payload.regionId!=="string" || !REGION_ID.test(payload.regionId)){
        throw new ValidationError("Invalid region", {region_id:"A region id (OTA-REG-…) is required"});
    }
    const result= await userRepository.revokeRegionAccess(payload.database,userId,payload.regionId);
    if(!result.deleted){
        throw new NotFoundError("The user has no access grant for this region");
    }
    return {success:true,message:"Region access revoked"};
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


export {getAccessZone,getOwnAccessZone,getProfilePicture,getUserByBusinessName,getUserByUsername,
                getAllUsers, validateRegistrationData, createUser,getUserCredentials,getUserPassport,checkUsernameExists,checkSubscription,getPendingRegistrationRequests,getApprovedRegistrationRequests,getDeclinedRegistrationRequests,getOwnRegistrationRequest,approveRegistrationRequest,setHomeLocation,setUserRole,updateUserDetails,getRegionAccess,grantRegionAccess,revokeRegionAccess,declineRegistrationRequest,createAssociationRequest,acceptAssociationRequest,declineAssociationRequest,getAssociationStatus,cancelAssociationRequest,deleteAssociation,getAssociates,uploadProfilePicture};