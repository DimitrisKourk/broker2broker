

import express from 'express';
import * as userController from './user.controller.js';
import passport from "passport";
import {isAuthenticated, isActiveMember} from "../../utils/userAuthorization.js";
import {isAdmin} from "../../utils/adminAuthorization.js";
import { uploadProfilePicture, handleUploadError } from '../../utils/multerConfig.js';

export default function userRouter(data) {
    let router = express.Router();

    router.get("/all",isAdmin, async (req,res)=> {
            res.locals.database = data.db;
            await userController.getAllUsers(req, res)
    });

    router.get("/get-user/:username",isActiveMember, async (req,res)=> {
            res.locals.database = data.db;
            await userController.getUserByUsername(req, res);
    });

    router.get("/get-profile-picture/:userId",isActiveMember, async (req,res)=> {
            res.locals.database = data.db;
            await userController.getProfilePicture(req, res);
    });

    router.post("/profile/upload-profile-picture",isActiveMember,uploadProfilePicture.single("file"),handleUploadError,async (req, res) => {
        res.locals.database = data.db;
        await userController.uploadProfilePicture(req, res);
        }
    );

    router.get("/search-user/business-name/:businessName",isActiveMember, async (req,res)=> {
            res.locals.database = data.db;
            await userController.getUserByBusinessName(req, res);
    });
    router.get("/get-associates/",isActiveMember, async (req,res)=> {
            res.locals.database = data.db;
            console.log("getting associates")
            await userController.getAssociates(req, res);
    });

    router.post("/auth/register/submit-user-info",async (req,res)=> {
        res.locals.database = data.db;
        await userController.createUser(req, res);
    });

    router.post("/auth/login/submit-user-info",
        passport.authenticate('local', {successRedirect: '/api/user/auth/login-success', failureRedirect: '/api/user/auth/login-fail'}));

    router.get('/auth/login-fail', (req, res) => {
        res.status(401).json({message: "Wrong username or password", isAuthenticated: false});
    });

    router.get('/auth/login-success', (req, res) => {
        let user=req.user[0];
        res.status(200).json({user:{user_id:user.id,username:user.username,name:user.name,role:user.role},message: "User is logged in", isAuthenticated: true});
    });

    router.post("/auth/logout",async (req,res)=> {
        res.locals.database = data.db;
        await userController.logoutUser(req, res);
    });

    router.post("/auth/register/check-username",async (req,res)=> {
        res.locals.database = data.db;
        await userController.checkUsernameExists(req, res);
    });

    router.get("/auth/login/check-subscription",isAuthenticated, async (req,res)=> {
        res.locals.database = data.db;
        await userController.checkSubscription(req, res)
    });

    //read-only: the session user's own primary unit and plan coverage; no user id is taken, and nothing here
    //writes home_location_id (admins set it)
    router.get("/my-access-zone",isAuthenticated, async (req,res)=> {
        res.locals.database = data.db;
        await userController.getOwnAccessZone(req, res)
    });

    //isAuthenticated only - pending/declined users need it, and it's scoped to the session user's own request
    router.get("/registration-status",isAuthenticated, async (req,res)=> {
        res.locals.database = data.db;
        await userController.getOwnRegistrationRequest(req, res)
    });

    router.get("/admin/pending-registration-requests",isAdmin,async (req,res)=>{
        res.locals.database=data.db;
        await userController.getPendingRegistrationRequests(req, res)
    });

    router.get("/admin/approved-registration-requests",isAdmin,async (req,res)=>{
        res.locals.database=data.db;
        await userController.getApprovedRegistrationRequests(req, res)
    });

    router.get("/admin/declined-registration-requests",isAdmin,async (req,res)=>{
        res.locals.database=data.db;
        await userController.getDeclinedRegistrationRequests(req, res)
    });

    //also reverses a decline (declined -> approved)

    router.put("/admin/approve-registration",isAdmin,async (req,res)=>{
        res.locals.database=data.db;
        await userController.approveRegistrationRequest(req, res)
    })

    router.put("/admin/decline-registration",isAdmin,async (req,res)=>{
        res.locals.database=data.db;
        await userController.declineRegistrationRequest(req, res)
    })

    //admin-only: no user-facing route may write a broker's primary location (anti-cheat)
    router.put("/admin/home-location/:userId",isAdmin,async (req,res)=>{
        res.locals.database=data.db;
        await userController.setHomeLocation(req, res)
    })

    //a user's role (their plan); which roles an admin may set is decided in the service
    router.put("/admin/role/:userId",isAdmin,async (req,res)=>{
        res.locals.database=data.db;
        await userController.setUserRole(req, res)
    })

    //a user's contact and business details; username, password and area_of_operation aren't editable
    router.put("/admin/details/:userId",isAdmin,async (req,res)=>{
        res.locals.database=data.db;
        await userController.updateUserDetails(req, res)
    })

    //a Standard broker's add-on regions (locationaccess), admin-granted until a payment flow exists
    router.get("/admin/region-access/:userId",isAdmin,async (req,res)=>{
        res.locals.database=data.db;
        await userController.getRegionAccess(req, res)
    })

    router.post("/admin/region-access/:userId",isAdmin,async (req,res)=>{
        res.locals.database=data.db;
        await userController.grantRegionAccess(req, res)
    })

    router.delete("/admin/region-access/:userId/:regionId",isAdmin,async (req,res)=>{
        res.locals.database=data.db;
        await userController.revokeRegionAccess(req, res)
    })

    router.get("/association-status/:userId",isActiveMember,async (req,res)=>{
        res.locals.database=data.db;
        await userController.getAssociationStatus(req, res)
    })

    router.post("/association-request/create/:userId",isActiveMember,async (req,res)=>{
        res.locals.database=data.db;
        await userController.createAssociationRequest(req, res)
    })
    router.put("/association-request/cancel/:requestId",isActiveMember,async (req,res)=>{
        res.locals.database=data.db;
        await userController.cancelAssociationRequest(req, res)
    })

    router.put("/association-request/accept/:requestId",isActiveMember,async (req,res)=>{
        res.locals.database=data.db;
        await userController.acceptAssociationRequest(req, res)
    })
    router.put("/association-request/decline/:requestId",isActiveMember,async (req,res)=>{
        res.locals.database=data.db;
        await userController.declineAssociationRequest(req, res)
    })
    router.delete("/association/delete/:userId",isActiveMember,async (req,res)=>{
        res.locals.database=data.db;
        await userController.deleteAssociation(req, res)
    })

    return router;
}