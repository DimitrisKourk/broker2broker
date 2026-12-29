import express from 'express';
import * as locationController from './location.controller.js';
import {rateLimit} from 'express-rate-limit';
import {isActiveMember} from "../../utils/userAuthorization.js";
import {isAdmin} from "../../utils/adminAuthorization.js";


export default function locationRouter(data) {
    let router = express.Router();

    //public, as registration picks the registered office before the broker can log in; it's open ELSTAT/OSM
    //data, but every query scans the settlements, so it's limited per IP. The store is in memory (per process),
    //and behind a reverse proxy the IP needs app.set('trust proxy', …) or every request shares one limit
    const searchLimiter=rateLimit({
        windowMs: 60*1000,
        limit: 60,
        standardHeaders: 'draft-8',
        legacyHeaders: false,
        message: {success:false,message:"Too many location searches, try again in a minute"}
    });

    router.get("/search",searchLimiter,async (req, res) => {
        res.locals.database = data.db;
        await locationController.searchLocations(req, res);
        }
    );

    router.get("/:locationId/neighbourhoods",isActiveMember,async (req, res) => {
        res.locals.database = data.db;
        await locationController.listNeighbourhoods(req, res);
        }
    );

    //the search map's outlines, asked for as a circle is hovered (see scripts/outlines/README.md)
    router.get("/:locationId/outline",isActiveMember,async (req, res) => {
        res.locals.database = data.db;
        await locationController.getOutline(req, res);
        }
    );

    //a municipality's settlements, drawn while its circle is hovered
    router.get("/:locationId/settlement-outlines",isActiveMember,async (req, res) => {
        res.locals.database = data.db;
        await locationController.getSettlementOutlines(req, res);
        }
    );

    router.get("/sector",isActiveMember,async (req, res) => {
        res.locals.database = data.db;
        await locationController.getSectorAt(req, res);
        }
    );

    //the municipality in the middle of the search map, for its breadcrumbs
    router.get("/municipality",isActiveMember,async (req, res) => {
        res.locals.database = data.db;
        await locationController.getMunicipalityAt(req, res);
        }
    );

    //where the settlements and neighbourhoods picked in the search bar are, for the search map to go to
    router.get("/places",isActiveMember,async (req, res) => {
        res.locals.database = data.db;
        await locationController.getPlaces(req, res);
        }
    );

    //every regional unit with its region, for the admin's primary-location dropdown
    router.get("/regional-units",isAdmin,async (req, res) => {
        res.locals.database = data.db;
        await locationController.listRegionalUnits(req, res);
        }
    );

    //the 13 regions, for the admin's add-on region picker
    router.get("/regions",isAdmin,async (req, res) => {
        res.locals.database = data.db;
        await locationController.listRegions(req, res);
        }
    );

    return router;
}
