import { UsePropertyStepForm } from "../../PropertyStepFormContext/PropertyStepFormContext"
import PropertyDetailsTable from "../../PropertyDetailsTable/PropertyDetailsTable";
import { parsePrice } from "../../../utils/price";
import '../StepsStyles/Step9.css';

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
    const existingImages=context.existingImages.length;
    const newImages=context.imageNumber;
    const images=[existingImages>0 && `${existingImages} current`, newImages>0 && `${newImages} new`].filter(Boolean).join(" + ") || "None";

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
        {/* the slider can jump here past the required steps, and the server turns an incomplete property away */}
        {missing.map(({step,text})=>
            <p key={step} className="PropertyStepFormStep9-missing">{text} <button type="button" onClick={()=>context.goToStep(step)}>Go to step {step}</button></p>)}
        {type==='upload'?<button disabled={missing.length>0} onClick={()=>{context.uploadProperty()}}>Upload Property</button>
             : <button disabled={missing.length>0} onClick={()=>{context.updateProperty()}}>Update Property</button>}
    </div>
  )
}

export default PropertyStepFormStep9
