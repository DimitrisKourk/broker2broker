import {UsePropertyStepForm} from "../../PropertyStepFormContext/PropertyStepFormContext";
import '../StepsStyles/Step2.css'

//the stored values; the server only accepts these (PROPERTY_TYPES in property.service.js)
const PROPERTY_TYPES=["Appartment","Monokatoikia","Parking","Storage Unit"];

const PropertyStepFormStep2 = () => {
  const context=UsePropertyStepForm();

  return (
    <div className='PropertyStepFormStep2' role="radiogroup" aria-label="Property type">
        {/* separate names make each radio its own tab stop: the form takes the arrow keys for changing step,
            so a shared group would leave the unpicked options unreachable from the keyboard */}
        {PROPERTY_TYPES.map((propertyType)=>
            <label className='property-type-selection' key={propertyType}>
                <input
                    type="radio"
                    name={`property-type-${propertyType}`}
                    checked={context.property?.property_type===propertyType}
                    onChange={()=>context.setProperty({...context.property,property_type:propertyType})}
                    />
                <div>
                    <h3>{propertyType}</h3>
                </div>
            </label>
        )}
    </div>
  )
}

export default PropertyStepFormStep2
