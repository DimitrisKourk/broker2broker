import express from 'express';
import * as propertyController from './property.controller.js';
import {isActiveMember} from "../../utils/userAuthorization.js";
import {uploadPropertyImages, handleUploadError} from '../../utils/multerConfig.js';



export default function propertyRouter(data) {
    let router = express.Router();

    router.post("/upload-property-data",isActiveMember,async (req, res) => {
        res.locals.database = data.db;
        await propertyController.uploadPropertyData(req, res);
        }
    );

    //10 files per upload: mirrored by IMAGE_MAX_COUNT in src/FrontEnd/utils/propertyImages.js
    router.post("/upload-property-images",isActiveMember,uploadPropertyImages.array("files",10),handleUploadError,async (req, res) => {
        res.locals.database = data.db;
        await propertyController.uploadPropertyImages(req, res);
        }
    );

    //body {order:[image_id,...]}: the images to keep, cover first
    router.put("/update-property-images/:propertyId",isActiveMember,async (req, res) => {
        res.locals.database = data.db;
        await propertyController.setPropertyImageOrder(req, res);
        }
    );

    router.get("/get-user-properties",isActiveMember,async (req, res) => {
        res.locals.database = data.db;
        await propertyController.getUserProperties(req, res);
        }
    );

    router.get("/get-user-profile-properties/:userId",isActiveMember,async (req, res) => {
        res.locals.database = data.db;
        await propertyController.getUserProfileProperties(req, res);
        }
    );
    router.get("/get-property-details/:propertyId",isActiveMember,async (req, res) => {
        res.locals.database = data.db;
        await propertyController.getPropertyDetails(req, res);
        }
    );
    router.get("/get-property-images/:propertyId",isActiveMember,async (req, res) => {
        res.locals.database = data.db;
        await propertyController.getPropertyImages(req, res);
        }
    );
    router.put("/update-property-data",isActiveMember,async (req, res) => {
        res.locals.database = data.db;
        await propertyController.updatePropertyData(req, res);
        }
    );
    router.get("/get-associates-properties",isActiveMember,async (req, res) => {
        res.locals.database = data.db;
        await propertyController.getAssociatesProperties(req, res);
        }
    );
    router.get("/favourite-status/:propertyId",isActiveMember,async (req, res) => {
        res.locals.database = data.db;
        await propertyController.getFavouriteStatus(req, res);
        }
    );
    router.post("/add-favourite/:propertyId",isActiveMember,async (req, res) => {
        res.locals.database = data.db;
        await propertyController.addFavourite(req, res);
        }
    );
    router.delete("/remove-favourite/:propertyId",isActiveMember,async (req, res) => {
        res.locals.database = data.db;
        await propertyController.removeFavourite(req, res);
        }
    );
    router.get("/get-favourite-properties",isActiveMember,async (req, res) => {
        res.locals.database = data.db;
        await propertyController.getFavouriteProperties(req, res);
        }
    );

    router.get("/get-properties-count/:userId",isActiveMember,async (req, res) => {
        res.locals.database = data.db;
        await propertyController.getPropertiesCount(req, res);
        }
    );

    router.get("/search",isActiveMember,async (req, res) => {
        res.locals.database = data.db;
        await propertyController.searchProperties(req, res);
        }
    );

    router.get("/search/areas",isActiveMember,async (req, res) => {
        res.locals.database = data.db;
        await propertyController.searchAreas(req, res);
        }
    );

    router.get("/search/points",isActiveMember,async (req, res) => {
        res.locals.database = data.db;
        await propertyController.searchPoints(req, res);
        }
    );

    router.get("/search/in-view",isActiveMember,async (req, res) => {
        res.locals.database = data.db;
        await propertyController.searchInView(req, res);
        }
    );

    return router;
}
