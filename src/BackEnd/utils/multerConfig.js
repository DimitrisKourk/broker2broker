import multer from "multer";
import fs from 'fs'
import path from 'path'
import { randomUUID } from 'crypto';
import LocalDateTimeNow from "./currentDateTime.js";
import {connection} from "../dbconfig.js";

//mirrored, with the property image size and count limits, by src/FrontEnd/utils/propertyImages.js
const ALLOWED_IMAGE_MIMETYPES=['image/jpeg','image/png','image/webp','image/gif'];
//propertyimages.image_path is varchar(255); with the folders and the timestamp in front, 100 characters of name fit
const ORIGINAL_NAME_MAX_LENGTH=100;

//shared by both upload configs below - rejects anything that isn't an allowlisted image type
const imageFileFilter=(req,file,cb)=>{
    if(!ALLOWED_IMAGE_MIMETYPES.includes(file.mimetype)){
        return cb(new Error('Only image uploads (jpeg, png, webp, gif) are allowed'));
    }
    cb(null, true);
}


const storageProperties = multer.diskStorage({
    destination: async function (req, file, cb) {
        try{
            const propertyId=parseInt(req.body.propertyId);
            if(!Number.isInteger(propertyId) || propertyId<=0){
                return cb(new Error('Invalid propertyId'));
            }

            //only the property's owner may upload images for it
            const {rows}=await connection.query('SELECT user_id FROM properties WHERE property_id=$1',[propertyId]);
            if(rows.length===0 || rows[0].user_id!=req.user[0].id){
                return cb(new Error('You do not own this property'));
            }

            const currentPath=process.cwd();
            const destFolder=path.join(currentPath,'src/BackEnd/imageUploads/properties/',req.user[0].id+'_PropertyImages/',propertyId+'_Property' );
            fs.mkdirSync(destFolder, { recursive: true })
            cb(null, destFolder);
        }
        catch(e){
            cb(e);
        }
    },
    filename: function (req, file, cb) {
        //the timestamp is only to-the-second, so the random part keeps files from one batch (or the same second) from overwriting each other
        const uniqueSuffix = LocalDateTimeNow() + '-' + randomUUID().slice(0,8);
        const extension=path.extname(file.originalname).slice(0,10);
        const name=path.basename(file.originalname,path.extname(file.originalname)).slice(0,ORIGINAL_NAME_MAX_LENGTH);
        cb(null, uniqueSuffix + '-' + name + extension);
    }
});

const storageProfile = multer.diskStorage({
    destination: function (req, file, cb) {
        const currentPath=process.cwd();
        const destFolder=path.join(currentPath,'src/BackEnd/imageUploads/profiles/' );
        fs.mkdirSync(destFolder, { recursive: true })
        cb(null, destFolder);
    },
    filename: function (req, file, cb) {
        const uniqueSuffix = req.user[0].id+"-profile";
        cb(null, uniqueSuffix + '-' + path.basename(file.originalname));
    }
});

const uploadPropertyImages = multer({ storage: storageProperties, limits: { fileSize: 50*1024*1024 }, fileFilter: imageFileFilter });
const uploadProfilePicture = multer({ storage: storageProfile, limits: { fileSize: 10*1024*1024 }, fileFilter: imageFileFilter });

//Express error-handling middleware (4 args) - catches rejections from the upload middlewares above
//(bad file type, over size limit, ownership check failure) and returns a clean 4xx instead of
//falling through to Express's default error handler
const handleUploadError=(err,req,res,next)=>{
    if(err){
        return res.status(400).json({success:false,message:err.message});
    }
    next();
}

export  {uploadPropertyImages,uploadProfilePicture,handleUploadError};