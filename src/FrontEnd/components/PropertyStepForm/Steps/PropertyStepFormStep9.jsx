import { UsePropertyStepForm } from "../../PropertyStepFormContext/PropertyStepFormContext"
import PropertyDetailsTable from "../../PropertyDetailsTable/PropertyDetailsTable";
import { parsePrice } from "../../../utils/price";
import LostImagesNotice from "../../LostImagesNotice/LostImagesNotice";
import '../StepsStyles/Step9.css';

//where each field the server checks (property.service.js) is entered, so a 400's field errors can link to it
const FIELDS={
    rental:[1,"Rent or sale"],
    property_type:[2,"Property type"],
    location_id:[3,"Settlement"], neighbourhood_id:[3,"Neighbourhood"], property_address:[3,"Address"],
    property_owner_name:[3,"Owner's name"], property_owner_phone:[3,"Owner's phone"],
    square_meters:[4,"Square meters"], beds:[4,"Bedrooms"], baths:[4,"Bathrooms"], floor:[4,"Floor"], elevator:[4,"Elevator"],
    heating_type:[5,"Heating type"], heating_means:[5,"Heating means"], energy_class:[5,"Energy class"],
    construction_date:[6,"Construction year"], property_state:[6,"Property state"], parking_space:[6,"Parking spaces"],
    balcony:[6,"Balcony"], balcony_square_meters:[6,"Balcony square meters"], property_orientation:[6,"Orientation"],
    files:[7,"Images"],
    price:[8,"Price"], visibility:[8,"Visibility"], description:[8,"Description"],
};

const PropertyStepFormStep9 = ({type}) => {
    const context=UsePropertyStepForm();
    const property=context.property;
    const missing=[
        property.rental!==0 && property.rental!==1 && {step:1,text:"Pick whether the property is for rent or for sale."},
        !property.property_type && {step:2,text:"Pick a property type."},
        !property.location_id && {step:3,text:"A settlement is required."},
        !(Number(property.square_meters)>0) && {step:4,text:"Square meters are required."},
        parsePrice(property.price)===null && {step:8,text:"A price in whole euros is required."},
    ].filter(Boolean);

    //what the specs table doesn't cover, so the whole submission can be checked here
    const place=[property.neighborhood,property.city].filter(Boolean).join(", ");
    const visibility=property.visibility || "Private";
    const newImages=context.imageNumber;
    const currentImages=context.images.length-newImages;
    const removedImages=context.removedImageCount;
    const images=[
        [currentImages>0 && `${currentImages} current`, newImages>0 && `${newImages} new`].filter(Boolean).join(" + ") || "None",
        removedImages>0 && `${removedImages} to delete`,
    ].filter(Boolean).join(", ");

  return (
    <div className="PropertyStepFormStep9">
        <h2>Step 9: Review and Submit</h2>
        {property.rental===1 && <h3>Property for Rent</h3>}
        {property.rental===0 && <h3>Property for Sale</h3>}
        <dl className="listing-summary">
            <dt>Type</dt><dd>{property.property_type || "Not Defined"}</dd>
            <dt>Location</dt><dd>{place ? `${place}${property.region ? ` (${property.region})` : ""}` : "Not Defined"}</dd>
            <dt>Address</dt><dd>{property.property_address?.trim() || "Not Defined"}</dd>
            <dt>Visibility</dt>
            <dd>{visibility}{visibility==="Region" && <span className="listing-summary-note"> · Region sharing isn't live yet, so only you can see it</span>}</dd>
            <dt>Images</dt><dd>{images}</dd>
            <dt>Description</dt><dd className="listing-summary-description">{property.description?.trim() || "None"}</dd>
        </dl>
        <PropertyDetailsTable parent="stepForm"/>
        <LostImagesNotice/>
        {context.submitError &&
            <div className="PropertyStepFormStep9-error" role="alert">
                <p>{context.submitError.message}</p>
                {Object.entries(context.submitError.errors).map(([field,message])=>
                    <p key={field}>
                        {FIELDS[field]?.[1] ?? field}: {message}
                        {FIELDS[field] && <button type="button" onClick={()=>context.goToStep(FIELDS[field][0])}>Go to step {FIELDS[field][0]}</button>}
                    </p>)}
            </div>}
        {/* the slider can jump here past the required steps, and the server turns an incomplete property away */}
        {missing.map(({step,text})=>
            <p key={step} className="PropertyStepFormStep9-missing">{text} <button type="button" onClick={()=>context.goToStep(step)}>Go to step {step}</button></p>)}
        {/* a new property already saved by a failed attempt is updated on retry, not created again */}
        {type==='upload'?<button disabled={missing.length>0 || context.submitting} onClick={()=>{context.uploadProperty()}}>
                {context.submitting ? "Uploading…" : context.createdPropertyId!==null ? "Retry Upload" : "Upload Property"}</button>
             : <button disabled={missing.length>0 || context.submitting} onClick={()=>{context.updateProperty()}}>
                {context.submitting ? "Updating…" : "Update Property"}</button>}
    </div>
  )
}

export default PropertyStepFormStep9
