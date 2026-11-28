import { useState,useEffect,useContext, createContext } from "react";
import { apiFetch } from "../../utils/apiClient";
import { filterNewImages } from "../../utils/propertyImages";
const PropertyStepFormContext = createContext(null);

const PropertyStepFormProvider = ({ children }) => {
    const [step, setStep] = useState(parseInt(localStorage.getItem("FormStep")) || 1);
    const [property, setProperty]=useState(JSON.parse(localStorage.getItem("PropertyData")) || {});
    //file object cannot be stored in local storage cause it not stringifiable
    const [imageFiles,setImageFiles]=useState([]);
    const imageNumber=imageFiles.length;
    //an edit's current images, shown on Step 7 next to the new picks
    const [existingImages,setExistingImages]=useState([]);
    const formpages=10;

    const [modalOpen, setModalOpen] = useState(false);
    
    const handleModalClose = () => {
        setModalOpen(false);
    };
    const handleModalOpen = () => {
        setModalOpen(true);
    };

    useEffect(() => {
        localStorage.setItem("PropertyData",JSON.stringify(property));
    }, [JSON.stringify(property)]);

    useEffect(()=>{
        localStorage.setItem("FormStep",JSON.stringify(step));
    },[step]);

   
    //adds the files the server will take and returns a message for each one left out
    const cacheImages=(files)=>{
        const {accepted,skipped}=filterNewImages(imageFiles,files);
        if(accepted.length>0) setImageFiles([...imageFiles,...accepted]);
        return skipped;
    };
    const removeImage=(index)=>{
        setImageFiles(imageFiles.filter((_,i)=>i!==index));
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

    const clearStorage=()=>{
        setProperty({});
        setStep(1)
        localStorage.removeItem("FormStep");
        localStorage.removeItem("PropertyData");
    };

    const uploadImages=(propertyId)=>{
        const PropertyFormImages=new FormData();
        PropertyFormImages.append(`propertyId`,propertyId)
        imageFiles.forEach((file)=>{
            PropertyFormImages.append(`files`,file);
        });
        apiFetch('/api/property/upload-property-images', { method: "POST", body: PropertyFormImages })
            .then(res => {
                if(res.heroImageSuccess && res.imagesSuccess) {
                    nextStep();
                }
                else if(res.imagesSuccess===false) alert(res.imagesMessage)
                else if(res.heroImageSuccess===false) alert(res.heroImageMessage);

            })
            .catch(e => {
                console.log(e)
            })

    }

    const uploadData=()=>{
        apiFetch('/api/property/upload-property-data', { method: "POST", json: {propertyData: property} })
            .then(res => {
                if(res.success===true && imageNumber>0){
                    console.log(res.propertyId)
                    uploadImages(res.propertyId);
                }
                else if(res.success===true && imageNumber===0){
                    nextStep();
                }
                else if(res.success==false){
                    console.log(res.message);
                }
            })
            .catch(e => {
                console.log(e)
            })
    }

    const uploadProperty= ()=> {
        uploadData();
    }

    const updateProperty=()=>{
        console.log('Updating...')
        apiFetch('/api/property/update-property-data', { method: "PUT", json: {propertyData: property} })
            .then(res => {
                if(res.success===true && imageNumber>0){
                    //new picks are added to the property's current images
                    uploadImages(property.property_id);
                }
                else if(res.success===true){
                    nextStep();
                }
                else if(res.success==false){
                    console.log(res.message);
                }
            })
            .catch(e => {
                console.log(e)
            })
    }
    //a property without images answers success:false, which leaves the list empty
    const getExistingImages=(propertyId)=>{
        apiFetch('/api/property/get-property-images/'+propertyId)
            .then(res => setExistingImages(res.success===true ? res.images : []))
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
        <PropertyStepFormContext.Provider value={{step,property,setProperty,cacheImages,removeImage,imageFiles,imageNumber,existingImages, nextStep, prevStep,goToStep,clearStorage,uploadProperty,updateProperty,getPropertyDetails,modalOpen,handleModalClose,handleModalOpen}}>
            {children}
        </PropertyStepFormContext.Provider>
    );

};

export default PropertyStepFormProvider;

export const UsePropertyStepForm=()=> {
    return useContext(PropertyStepFormContext);
}