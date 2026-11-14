import {UsePropertyStepForm} from "../../PropertyStepFormContext/PropertyStepFormContext";
import TextInputComponent from "../../TextInputComponent/TextInputComponent"
import LocationPicker from "../../LocationPicker/LocationPicker"
import "../StepsStyles/Step3.css"

const PropertyStepFormStep3 = () => {
    const context=UsePropertyStepForm();
    
    
    const handleCountryChange=(event)=>{
        context.setProperty({...context.property,country:event.target.value});
    }
    //location_id rides along unused until properties gets a locations FK
    const handleLocationSelect=(location)=>{
        context.setProperty({...context.property,
            location_id:location.location_id,
            region:location.region_name,
            regional_unit:location.regional_unit_name,
            municipality:location.municipality_name,
            city:location.settlement_name});
    }
    const handleNeighborhoodChange=(event)=>{
        context.setProperty({...context.property,neighborhood:event.target.value});
    }
        const handleAddressChange=(event)=>{
        context.setProperty({...context.property,property_address:event.target.value});
    }
    const handleOwnerNameChange=(event)=>{
        context.setProperty({...context.property,property_owner_name:event.target.value});
    }
    const handleOwnerPhoneChange=(event)=>{
        context.setProperty({...context.property,property_owner_phone:event.target.value});
    }

    

    //<TextInputComponent mode="text" label="Country" inputId="country" value={context.property.country} handler={()=>handleCountryChange}/>

    //older listings may hold free-text values that aren't in locations, so show whatever is stored
    //the stored short names are genitive ("Κοζάνης"), so they read as "Δ. Κοζάνης", "Π.Ε. Κοζάνης"
    const currentLocation=[
        context.property.city,
        context.property.municipality && `Δ. ${context.property.municipality}`,
        context.property.regional_unit && `Π.Ε. ${context.property.regional_unit}`,
        context.property.region && `Περιφέρεια ${context.property.region}`
    ].filter(Boolean).join(" · ");
    //same "settlement · Δ. municipality" shape as the search labels, rebuilt from the stored columns
    const pickerValue=context.property.city
        ? [context.property.city,context.property.municipality && `Δ. ${context.property.municipality}`].filter(Boolean).join(" · ")
        : "";

    return (
        <div className='PropertyStepFormStep3'>
            <LocationPicker label="Search a place" inputId="settlement" initialValue={pickerValue} onSelect={handleLocationSelect}/>
            <p className="PropertyStepFormStep3-current-location">{currentLocation || "No location selected"}</p>
            <TextInputComponent mode="text" label="Neighborhood" inputId="neighborhood" value={context.property.neighborhood} handler={()=>handleNeighborhoodChange}/>    
            <TextInputComponent mode="text" label="Address" inputId="address" value={context.property.property_address} handler={()=>handleAddressChange}/>    
            <TextInputComponent mode="text" label="Owner Name" inputId="ownerName" value={context.property.property_owner_name} handler={()=>handleOwnerNameChange}/>    
            <TextInputComponent mode="text" label="Owner Phone" inputId="ownerPhone" value={context.property.property_owner_phone} handler={()=>handleOwnerPhoneChange}/>    
        </div>
    )
}


export default PropertyStepFormStep3



