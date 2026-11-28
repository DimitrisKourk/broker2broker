import fs from 'fs/promises';
import path from 'path';

//where multerConfig.js stores property images and server.js serves them from
const PROPERTY_IMAGES_DIR=path.join(import.meta.dirname,'../imageUploads/properties');

//removes the files for image paths no row uses any more (/<user>_PropertyImages/<property>_Property/<file>).
//Runs after the rows are gone, so a file that won't delete is only logged: the images are already saved
const deletePropertyImageFiles=async(imagePaths)=>{
    for(const imagePath of imagePaths){
        const file=path.resolve(PROPERTY_IMAGES_DIR,'.'+imagePath);
        //paths come from the database, but a file outside the images folder is never touched
        if(!file.startsWith(PROPERTY_IMAGES_DIR+path.sep)){
            console.log('Not deleting a property image outside the images folder:',imagePath);
            continue;
        }
        try{
            await fs.unlink(file);
        }
        catch(e){
            if(e.code!=='ENOENT') console.log('Could not delete property image',imagePath,e);
        }
    }
}

export {deletePropertyImageFiles};
