import express from 'express';
import * as geocodingController from './geocoding.controller.js';
import {rateLimit} from 'express-rate-limit';
import {isActiveMember} from "../../utils/userAuthorization.js";


export default function geocodingRouter(data) {
    let router = express.Router();

    //the property form asks once per pin placed or dragged; a paid provider would bill each lookup, so it's capped
    //per IP (in memory, per process; behind a reverse proxy it needs app.set('trust proxy', …))
    const reverseLimiter=rateLimit({
        windowMs: 60*1000,
        limit: 30,
        standardHeaders: 'draft-8',
        legacyHeaders: false,
        message: {success:false,message:"Too many address lookups, try again in a minute"}
    });

    //the address nearest a point: ?lat=&lon=
    router.get("/reverse",isActiveMember,reverseLimiter,async (req, res) => {
        res.locals.database = data.db;
        await geocodingController.reverseGeocode(req, res);
        }
    );

    return router;
}
