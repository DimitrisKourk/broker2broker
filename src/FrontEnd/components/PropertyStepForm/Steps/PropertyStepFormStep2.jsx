import {UsePropertyStepForm} from "../../PropertyStepFormContext/PropertyStepFormContext";
import { useTranslation } from "react-i18next"
import { valueLabel } from "../../../utils/valueLabels";
import { PROPERTY_TYPES } from "../../../utils/propertyTypes";
import PropertyTypeIcon from "../../PropertyTypeIcon/PropertyTypeIcon";
import '../StepsStyles/Step2.css'

const PropertyStepFormStep2 = () => {
  const context=UsePropertyStepForm();
  const { t } = useTranslation();

  return (
    <div className='PropertyStepFormStep2' role="radiogroup" aria-label={t('property.fields.property_type')}>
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
                    <PropertyTypeIcon type={propertyType} size={44}/>
                    <h3>{valueLabel("propertyType",propertyType)}</h3>
                </div>
            </label>
        )}
    </div>
  )
}

export default PropertyStepFormStep2
