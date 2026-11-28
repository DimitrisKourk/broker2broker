import { UsePropertyStepForm } from "../../PropertyStepFormContext/PropertyStepFormContext"
import PropertyDetailsTable from "../../PropertyDetailsTable/PropertyDetailsTable";
import { parsePrice } from "../../../utils/price";
const PropertyStepFormStep9 = ({type}) => {
    const context=UsePropertyStepForm();
    const missing=[
        context.property.rental!==0 && context.property.rental!==1 && {step:1,text:"Pick whether the property is for rent or for sale."},
        !context.property.property_type && {step:2,text:"Pick a property type."},
        !context.property.location_id && {step:3,text:"A settlement is required."},
        !(Number(context.property.square_meters)>0) && {step:4,text:"Square meters are required."},
        parsePrice(context.property.price)===null && {step:8,text:"A price in whole euros is required."},
    ].filter(Boolean);

    const PropertyData=()=> {
        const keys=Object.keys(context.property);
        const data=JSON.parse(JSON.stringify(context.property));
        //convert boolean values to readable text
        if(data.rental===1)data.rental="Rental";
        else if(data.rental===0)data.rental="For Sale";
        if(data.elevator===true)data.elevator="Yes";
        else if(data.elevator===false)data.elevator="No";
        if(data.balcony===true)data.balcony="Yes";
        else if(data.balcony===false)data.balcony="No";
        return keys.map((key,index)=>(
            <li key={index}>
                <strong>{key}:</strong> {data[key].toString()}
            </li>
        ))

    }

  return (
    <div className="PropertyStepFormStep8">
        <h2>Step 8: Review and Submit</h2>
        {context.property.rental===1 && <h3>Property for Rent</h3>}
        {context.property.rental===0 && <h3>Property for Sale</h3>}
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

