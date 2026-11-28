//what the server takes in one upload: mirrored by ALLOWED_IMAGE_MIMETYPES and the fileSize limit in
//src/BackEnd/utils/multerConfig.js, and the array("files",10) count in property.routes.js
const IMAGE_TYPES=['image/jpeg','image/png','image/webp','image/gif'];
const IMAGE_MAX_MB=50;
const IMAGE_MAX_COUNT=10;
//a property without images has this hero image; the first uploaded image replaces it
const DEFAULT_HERO_IMAGE='/property-default.png';

//names alone repeat across folders (IMG_0001.jpg), so size and modified time are compared too
const sameFile=(a,b)=>a.name===b.name && a.size===b.size && a.lastModified===b.lastModified;

//iPhone photos copied off the phone; some browsers leave their type empty, so the extension is checked too
const isHeic=(file)=>/^image\/hei[cf]/.test(file.type) || /\.hei[cf]$/i.test(file.name);

//the files to add to the ones already picked, and a message for each one left out
const filterNewImages=(picked,files)=>{
    const accepted=[];
    const skipped=[];
    for(const file of files){
        if(isHeic(file)){
            skipped.push(`${file.name}: HEIC photos aren't supported yet — export them as JPEG`);
        }
        else if(!IMAGE_TYPES.includes(file.type)){
            skipped.push(`${file.name}: only JPEG, PNG, WebP and GIF images can be uploaded`);
        }
        else if(file.size>IMAGE_MAX_MB*1024*1024){
            skipped.push(`${file.name}: larger than ${IMAGE_MAX_MB} MB`);
        }
        else if(picked.some(other=>sameFile(other,file)) || accepted.some(other=>sameFile(other,file))){
            //already picked, so nothing is lost and there's no need to say so
        }
        else if(picked.length+accepted.length>=IMAGE_MAX_COUNT){
            skipped.push(`${file.name}: at most ${IMAGE_MAX_COUNT} images can be uploaded at a time`);
        }
        else{
            accepted.push(file);
        }
    }
    return {accepted,skipped};
}

export {IMAGE_TYPES,IMAGE_MAX_MB,IMAGE_MAX_COUNT,DEFAULT_HERO_IMAGE,filterNewImages};
