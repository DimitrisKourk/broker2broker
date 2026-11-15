import express from 'express';
import * as locationController from './location.controller.js';
import {isActiveMember} from "../../utils/userAuthorization.js";


export default function locationRouter(data) {
    let router = express.Router();

    router.get("/search",isActiveMember,async (req, res) => {
        res.locals.database = data.db;
        await locationController.searchLocations(req, res);
        }
    );

    router.get("/:locationId/neighbourhoods",isActiveMember,async (req, res) => {
        res.locals.database = data.db;
        await locationController.listNeighbourhoods(req, res);
        }
    );

    return router;
}
