import { useState,useEffect,useRef,useContext, createContext } from "react";
import { apiFetch } from "../../utils/apiClient";
import { filterNewImages } from "../../utils/propertyImages";
const PropertyStepFormContext = createContext(null);

//only the new-property form keeps a draft, so a reload doesn't lose it. An edit always loads from the server
const DRAFT_KEY="PropertyDraft";
const DRAFT_STEP_KEY="PropertyDraftStep";
//the keys from before upload and edit drafts were split; they may hold an edit, which a new property must not pick up
localStorage.removeItem("PropertyData");
localStorage.removeItem("FormStep");

const readDraft=()=>{
    try{
        return JSON.parse(localStorage.getItem(DRAFT_KEY)) ?? null;
    }
    catch{
        return null;
    }
}
const clearDraft=()=>{
    localStorage.removeItem(DRAFT_KEY);
    localStorage.removeItem(DRAFT_STEP_KEY);
}

const NETWORK_ERROR={message:"The request didn't go through. Check your connection and try again.",errors:{}};

//mode is "upload" (the navbar's New Property) or "update" (an owned property's card)
const PropertyStepFormProvider = ({ children, mode="upload" }) => {
    const keepsDraft=mode==="upload";
    const [draft]=useState(()=>keepsDraft ? readDraft() : null);
    const [step, setStep] = useState(()=>keepsDraft ? (parseInt(localStorage.getItem(DRAFT_STEP_KEY)) || 1) : 1);
    const [property, setProperty]=useState(()=>draft?.property ?? {});
    //the property's images in display order, cover first: saved ones {key,image_id,image_path} and new picks
    //{key,file,url}. Files can't be stringified, so new picks aren't kept in the draft
    const [images,setImages]=useState([]);
    const newImages=images.filter(image=>image.file);
    const imageNumber=newImages.length;
    //the images as they are on the server, to tell what a submit has to change
    const [savedImages,setSavedImages]=useState([]);
    const removedImageCount=savedImages.filter(saved=>!images.some(image=>image.image_id===saved.image_id)).length;
    const nextImageKey=useRef(0);
    //preview URLs are freed when a pick is removed or saved, and any left when the form unmounts
    const imagesRef=useRef(images);
    useEffect(()=>{
        imagesRef.current=images;
    },[images]);
    useEffect(()=>()=>imagesRef.current.forEach(image=>image.url && URL.revokeObjectURL(image.url)),[]);
    //images picked before a reload: the draft remembers how many, so Steps 7 and 9 can say they're gone
    const [lostImageCount,setLostImageCount]=useState(()=>draft?.imageCount ?? 0);
    //set once a new property's data is saved; a retry after the images failed updates it instead of creating another
    const [createdPropertyId,setCreatedPropertyId]=useState(()=>draft?.createdPropertyId ?? null);
    const [submitting,setSubmitting]=useState(false);
    const submitInFlight=useRef(false);
    //{message, errors:{field:message}} from the last failed submit, shown on Step 9
    const [submitError,setSubmitError]=useState(null);
    const formpages=10;

    const [modalOpen, setModalOpen] = useState(false);
    
    const handleModalClose = () => {
        setModalOpen(false);
    };
    const handleModalOpen = () => {
        setModalOpen(true);
    };

    //nothing is kept once submitted (step 10), so the next New Property starts empty
    const draftJSON=keepsDraft && step!==formpages
        ? JSON.stringify({property,createdPropertyId,imageCount:imageNumber || lostImageCount})
        : null;
    useEffect(() => {
        if(draftJSON!==null) localStorage.setItem(DRAFT_KEY,draftJSON);
    }, [draftJSON]);

    useEffect(()=>{
        if(keepsDraft && step!==formpages) localStorage.setItem(DRAFT_STEP_KEY,JSON.stringify(step));
    },[keepsDraft,step]);

   
    //adds the files the server will take and returns a message for each one left out
    const cacheImages=(files)=>{
        const {accepted,skipped}=filterNewImages(newImages.map(image=>image.file),files);
        if(accepted.length>0){
            const picks=accepted.map(file=>({key:`new-${nextImageKey.current++}`,file,url:URL.createObjectURL(file)}));
            setImages([...images,...picks]);
            setLostImageCount(0);
        }
        return skipped;
    };
    const removeImage=(key)=>{
        const image=images.find(image=>image.key===key);
        if(image?.url) URL.revokeObjectURL(image.url);
        setImages(images.filter(image=>image.key!==key));
    };
    //moves an image to a new place in the list; place 0 makes it the cover
    const moveImage=(key,toIndex)=>{
        const fromIndex=images.findIndex(image=>image.key===key);
        if(fromIndex===-1 || toIndex<0 || toIndex>=images.length || toIndex===fromIndex) return;
        const reordered=[...images];
        reordered.splice(toIndex,0,...reordered.splice(fromIndex,1));
        setImages(reordered);
    };
    const dismissLostImages=()=>{
        setLostImageCount(0);
    };
    
    const nextStep = () => {
        if(step<formpages) setStep(step + 1);
    };
    const prevStep = () => {
        if(step>1) setStep(step - 1);
    };

    const goToStep = (newStep) => {
        if(step>0 && step <formpages ) setStep(newStep);
    };

    //the modal's × discards everything: the new-property draft, or the edit (reloaded from the server on next open)
    const clearStorage=()=>{
        setProperty({});
        setStep(1);
        images.forEach(image=>image.url && URL.revokeObjectURL(image.url));
        setImages([]);
        setSavedImages([]);
        setLostImageCount(0);
        setCreatedPropertyId(null);
        setSubmitError(null);
        if(keepsDraft) clearDraft();
    };

    const failSubmit=(res,fallback)=>{
        setSubmitError({message:res?.message || fallback, errors:res?.errors ?? {}});
    };

    //uploads the new picks, then saves the order and removals if the server's order differs from the list's.
    //Uploaded picks become saved images straight away, so a retry after the second request fails doesn't upload
    //them again. Resolves to true when the images were saved
    const saveImages=async(propertyId)=>{
        let list=images;
        let saved=savedImages;
        if(imageNumber>0){
            const PropertyFormImages=new FormData();
            //before the files, so multer has it when it checks ownership
            PropertyFormImages.append(`propertyId`,propertyId)
            newImages.forEach((image)=>{
                PropertyFormImages.append(`files`,image.file);
            });
            const res=await apiFetch('/api/property/upload-property-images', { method: "POST", body: PropertyFormImages });
            if(!(res.imagesSuccess && res.heroImageSuccess)){
                failSubmit({message:res.message || res.imagesMessage || res.heroImageMessage, errors:res.errors},"The images couldn't be uploaded.");
                return false;
            }
            //the server answers with the uploads in the order they were sent, which is newImages' order
            const uploaded=new Map(newImages.map((image,index)=>[image.key,res.images[index]]));
            list=images.map(image=>{
                if(!image.file) return image;
                URL.revokeObjectURL(image.url);
                const {image_id,image_path}=uploaded.get(image.key);
                return {key:`saved-${image_id}`,image_id,image_path};
            });
            //uploads go after the images the property already had
            saved=[...saved,...res.images];
            setImages(list);
            setSavedImages(saved);
        }
        const order=list.map(image=>image.image_id);
        if(order.join()===saved.map(image=>image.image_id).join()) return true;
        const res=await apiFetch('/api/property/update-property-images/'+propertyId, { method: "PUT", json: {order} });
        if(res.success!==true){
            failSubmit(res,"The image changes couldn't be saved.");
            return false;
        }
        setSavedImages(list);
        return true;
    };

    const finishSubmit=()=>{
        if(keepsDraft) clearDraft();
        setCreatedPropertyId(null);
        setImages([]);
        setSavedImages([]);
        setLostImageCount(0);
        setStep(formpages);
    };

    //one submit at a time: the ref also catches a second click before the disabled button renders
    const submit=async(send)=>{
        if(submitInFlight.current) return;
        submitInFlight.current=true;
        setSubmitting(true);
        setSubmitError(null);
        try{
            if(await send()) finishSubmit();
        }
        catch(e){
            console.log(e);
            setSubmitError(NETWORK_ERROR);
        }
        finally{
            submitInFlight.current=false;
            setSubmitting(false);
        }
    };

    const uploadProperty=()=>submit(async()=>{
        let propertyId=createdPropertyId;
        const res=propertyId===null
            ? await apiFetch('/api/property/upload-property-data', { method: "POST", json: {propertyData: property} })
            : await apiFetch('/api/property/update-property-data', { method: "PUT", json: {propertyData: {...property,property_id:propertyId}} });
        if(res.success!==true){
            failSubmit(res,"The property couldn't be saved.");
            return false;
        }
        if(propertyId===null){
            propertyId=res.propertyId;
            setCreatedPropertyId(propertyId);
        }
        return await saveImages(propertyId);
    });

    const updateProperty=()=>submit(async()=>{
        const res=await apiFetch('/api/property/update-property-data', { method: "PUT", json: {propertyData: property} });
        if(res.success!==true){
            failSubmit(res,"The property couldn't be updated.");
            return false;
        }
        return await saveImages(property.property_id);
    });

    //a property without images answers success:false, which leaves the list empty
    const getExistingImages=(propertyId)=>{
        apiFetch('/api/property/get-property-images/'+propertyId)
            .then(res => {
                const saved=(res.success===true ? res.images : []).map(({image_id,image_path})=>({key:`saved-${image_id}`,image_id,image_path}));
                setImages(saved);
                setSavedImages(saved);
            })
            .catch(e => {
                console.log(e)
            })
    }
    const getPropertyDetails=(propertyId)=>{
        apiFetch('/api/property/get-property-details/'+propertyId)
            .then(res => {
                if(res.success===true){
                    setProperty(res.property);
                    getExistingImages(propertyId);
                }
                else if(res.success==false){
                    console.log(res.message);
                }
            })
            .catch(e => {
                console.log(e)
            })
    }

    return (
        <PropertyStepFormContext.Provider value={{step,property,setProperty,images,cacheImages,removeImage,moveImage,imageNumber,removedImageCount,lostImageCount,dismissLostImages, nextStep, prevStep,goToStep,clearStorage,uploadProperty,updateProperty,submitting,submitError,createdPropertyId,getPropertyDetails,modalOpen,handleModalClose,handleModalOpen}}>
            {children}
        </PropertyStepFormContext.Provider>
    );

};

export default PropertyStepFormProvider;

export const UsePropertyStepForm=()=> {
    return useContext(PropertyStepFormContext);
}